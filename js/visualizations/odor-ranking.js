const chemicals = [
  { id: 'Rcamph', name: 'Camphor' },
  { id: 'Euca', name: 'Eucalyptol' },
  { id: 'Euge', name: 'Eugenol' },
  { id: 'Maltol', name: 'Maltol' },
  { id: 'Benzal', name: 'Benzaldehyde' },
];

export function topOdorDescriptors(descriptions) {
  return d3.sort(
    descriptions.filter(d => !/\b(?:pleasant|unpleasant)\b/i.test(d.description)),
    (a, b) => d3.descending(a.respondent_count, b.respondent_count)
      || d3.ascending(a.description, b.description),
  ).slice(0, 3).map(d => d.description === 'menthole' ? 'menthol' : d.description);
}

export async function renderOdorRanking(element) {
  const [odors, descriptions] = await Promise.all([
    d3.csv('./data/clean/odors.csv', d3.autoType),
    d3.csv('./data/clean/odor_description_counts.csv', d3.autoType),
  ]);
  const odorsById = d3.index(odors, d => d.odor_id);
  const descriptionsById = d3.group(descriptions, d => d.odor_id);
  const ranking = chemicals.map(chemical => {
    const mean = odorsById.get(chemical.id)?.pleasant_mean;
    const descriptors = topOdorDescriptors(descriptionsById.get(chemical.id) ?? []);

    if (!Number.isFinite(mean) || descriptors.length < 3) {
      throw new Error(`Incomplete ranking data for ${chemical.name}`);
    }
    return { ...chemical, mean, descriptors };
  });
  const actualRanks = new Map(
    d3.sort(ranking, d => -d.mean).map((d, i) => [d.id, i + 1]),
  );
  const formatMean = d3.format('.1f');
  let revealed = false;

  const container = d3.select(element).classed('odor-ranking', true);
  const list = container.append('ol').attr('aria-label', 'Your pleasantness ranking');
  const toggle = container.append('button')
    .attr('type', 'button')
    .on('click', () => {
      revealed = !revealed;
      update();
    });

  function move(chemical, direction, button) {
    const from = ranking.indexOf(chemical);
    const to = from + direction;
    if (to < 0 || to >= ranking.length) return;

    [ranking[from], ranking[to]] = [ranking[to], ranking[from]];
    update();
    button.focus();
  }

  function update() {
    const rows = list.selectAll('li').data(ranking, d => d.id).join(enter => {
      const row = enter.append('li');
      const details = row.append('div').attr('class', 'odor-ranking-details');
      details.append('strong').text(d => d.name);
      details.append('span').text(d => d.descriptors.join(', '));
      details.append('span').attr('class', 'odor-ranking-result')
        .text(d => `Actual rank ${actualRanks.get(d.id)} · Mean ${formatMean(d.mean)}/100`);

      const controls = row.append('div').attr('class', 'odor-ranking-controls');
      controls.append('button').attr('type', 'button').attr('class', 'odor-ranking-up')
        .attr('aria-label', d => `Move ${d.name} up`).text('↑')
        .on('click', (event, d) => move(d, -1, event.currentTarget));
      controls.append('button').attr('type', 'button').attr('class', 'odor-ranking-down')
        .attr('aria-label', d => `Move ${d.name} down`).text('↓')
        .on('click', (event, d) => move(d, 1, event.currentTarget));
      return row;
    });

    rows.select('.odor-ranking-up').attr('aria-disabled', (_, i) => i === 0);
    rows.select('.odor-ranking-down').attr('aria-disabled', (_, i) => i === ranking.length - 1);
    rows.select('.odor-ranking-result')
      .classed('odor-ranking-result-hidden', !revealed);
    toggle.attr('aria-expanded', revealed).text(revealed ? 'Hide ratings' : 'Reveal ratings');
  }

  update();
}
