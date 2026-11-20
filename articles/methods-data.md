# Data & Methods

### Data source

This article uses an odor perception dataset containing responses from **1,167 participants across 73 odor chemicals**. Participants rated odors on several dimensions, including pleasantness (0–100), and provided free-text descriptions.

**Data source:** Bierling et al. (2025). *A dataset of laymen olfactory perception for 74 mono-molecular odors*. Scientific Data, 12, 347.

[Original study](https://www.nature.com/articles/s41597-025-04644-2) · [Dataset (Zenodo)](https://zenodo.org/records/14727277)

### Data preparation

We included eligible participants from the main study and used translated free-text descriptions. Descriptions were standardized to lowercase and matched to participant ratings.

For the description profiles, we manually grouped terms into six categories based on their meaning, with an additional category for ambiguous terms. Each term belongs to one category, although some classifications are subjective.

### Analysis

- **Pleasantness:** We examine the distribution of participant ratings and compare descriptions across selected rating ranges.
- **Description profiles:** Category percentages represent the share of descriptor uses, not the percentage of participants.
- **Descriptive similarity:** We use Jaccard similarity, calculated as the number of unique descriptions shared by two participants divided by the total number of unique descriptions used by either participant.

### Limitations

Descriptions and pleasantness ratings are subjective, and our categories involve interpretive choices. Participant pairs are not independent because the same participant can appear in multiple comparisons.

These analyses are exploratory. They reveal associations between descriptions and preferences, but cannot establish causation or whether people experience identical sensations.
