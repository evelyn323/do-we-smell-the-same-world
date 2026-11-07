#!/usr/bin/env python3
"""Prepare the dataset.

Usage (from repository root):
    python scripts/prepare_clean_data.py

Requires: pandas, openpyxl, numpy (pip install pandas openpyxl numpy)

Inputs (data/raw/): data.xlsx, odors.xlsx, free_descriptions_translated.xlsx
Outputs (data/clean/):
    responses.csv                 one eligible participant x odor response
    descriptions.csv              one translated free-text description entry
    odors.csv                     one odor with metadata and pleasantness summary
    odor_description_counts.csv   one odor x normalized description edge
    dataset_manifest.json         data provenance, counts, and column definitions
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import pandas as pd

RATING_COLS = [
    "pleasant", "intensive", "familiar", "warm", "cold", "irritating",
    "edible", "disgusting",
]

DESCRIPTOR_COLS = [
    "sweet", "sour", "fruit", "spices", "bakery", "garlic", "fish",
    "burnt", "decayed", "grass", "wood", "chemical", "flower", "musky",
    "sweaty", "ammonia/urinous",
]

RESPONSE_METADATA_COLS = ["sampling_group", "odor_set", "odor_order"]


def prepare(input_dir: Path, output_dir: Path) -> dict:
    raw = pd.read_excel(input_dir / "data.xlsx")
    chemicals = pd.read_excel(input_dir / "odors.xlsx")
    translated = pd.read_excel(input_dir / "free_descriptions_translated.xlsx")

    # 1. Clean participant responses.
    # One row per eligible participant–odor combination.
    responses = raw.loc[
        (raw["inclusion"] == 1) & (raw["study"] == "main")
    ].copy()

    if responses.duplicated(["code", "molcode"]).any():
        raise ValueError("Duplicate participant–odor responses found.")

    for col in RATING_COLS + DESCRIPTOR_COLS:
        responses[col] = pd.to_numeric(responses[col], errors="coerce")

    responses = responses.rename(columns={
        "code": "participant_id",
        "molcode": "odor_id",
    })

    response_cols = (
        ["participant_id", "odor_id"]
        + [c for c in RESPONSE_METADATA_COLS if c in responses.columns]
        + RATING_COLS
        + DESCRIPTOR_COLS
    )

    responses = (
        responses[response_cols]
        .sort_values(["odor_id", "participant_id"])
        .reset_index(drop=True)
    )

    # 2. Prepare odor metadata and summary statistics.
    # One row per odor, including pleasantness and related rating summaries.
    meta = (
        chemicals[["molcode", "name", "odor_group"]]
        .drop_duplicates("molcode", keep="first")
        .rename(columns={"molcode": "odor_id", "name": "odor_name"})
    )

    odors = (
        responses.groupby("odor_id", as_index=False)
        .agg(
            n_responses=("participant_id", "size"),
            n_pleasant=("pleasant", "count"),
            pleasant_mean=("pleasant", "mean"),
            pleasant_sd=("pleasant", "std"),
            pleasant_median=("pleasant", "median"),
            pleasant_q25=("pleasant", lambda s: s.quantile(0.25)),
            pleasant_q75=("pleasant", lambda s: s.quantile(0.75)),
            familiarity_mean=("familiar", "mean"),
            intensity_mean=("intensive", "mean"),
        )
        .merge(meta, on="odor_id", how="left", validate="one_to_one")
    )

    if odors["odor_name"].isna().any():
        raise ValueError("Some odors are missing metadata.")

    odors = odors[
        [
            "odor_id", "odor_name", "odor_group",
            "n_responses", "n_pleasant",
            "pleasant_mean", "pleasant_sd", "pleasant_median",
            "pleasant_q25", "pleasant_q75",
            "familiarity_mean", "intensity_mean",
        ]
    ].sort_values("odor_name").reset_index(drop=True)

    # 3. Clean and match translated free-text descriptions.
    # One row per description, linked to its participant and odor.
    descriptions = (
        translated[["code", "molcode", "translation"]]
        .dropna(subset=["translation"])
        .copy()
    )

    descriptions["translation"] = (
        descriptions["translation"].astype(str).str.strip().str.lower()
    )
    descriptions = descriptions[descriptions["translation"].ne("")]

    descriptions = descriptions.rename(columns={
        "code": "participant_id",
        "molcode": "odor_id",
        "translation": "description",
    })

    descriptions = descriptions.merge(
        responses[["participant_id", "odor_id"]],
        on=["participant_id", "odor_id"],
        how="inner",
        validate="many_to_one",
    )

    descriptions = (
        descriptions
        .sort_values(["odor_id", "participant_id", "description"])
        .reset_index(drop=True)
    )
    descriptions.insert(0, "description_id", range(1, len(descriptions) + 1))

    # 4. Aggregate odor–description relationships for the network.
    # One row per odor–description edge, with frequency and respondent counts.
    counts = (
        descriptions.groupby(["odor_id", "description"], as_index=False)
        .agg(
            mention_count=("description_id", "size"),
            respondent_count=("participant_id", "nunique"),
        )
    )

    denominators = (
        descriptions.groupby("odor_id")["participant_id"]
        .nunique()
        .rename("n_respondents_with_description")
    )

    counts = counts.join(denominators, on="odor_id")
    counts["respondent_proportion"] = (
        counts["respondent_count"] / counts["n_respondents_with_description"]
    )

    counts = (
        counts.sort_values(
            ["odor_id", "respondent_count", "description"],
            ascending=[True, False, True],
        )
        .reset_index(drop=True)
    )

    # 5. Export cleaned datasets.
    output_dir.mkdir(parents=True, exist_ok=True)

    outputs = {
        "responses.csv": responses,
        "descriptions.csv": descriptions,
        "odors.csv": odors,
        "odor_description_counts.csv": counts,
    }

    for filename, df in outputs.items():
        df.to_csv(output_dir / filename, index=False, float_format="%.8g")
        print(f"{filename}: {len(df):,} rows")

    return {
        "responses": len(responses),
        "participants": responses["participant_id"].nunique(),
        "odors": len(odors),
        "descriptions": len(descriptions),
        "edges": len(counts),
    }

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "raw",
                        help="Folder with original .xlsx files (default: <repo>/data/raw)")
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "clean",
                        help="Where cleaned files are written (default: <repo>/data/clean)")
    args = parser.parse_args()
    prepare(args.input_dir, args.output_dir)


if __name__ == "__main__":
    main()
