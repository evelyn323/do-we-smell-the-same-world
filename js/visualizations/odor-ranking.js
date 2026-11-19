const chemicals = [
  { id: 'Rcamph', name: 'Camphor', secondDescriptors: ['Stinging', 'Biting', 'Sharp'] },
  { id: 'Euca', name: 'Eucalyptol', secondDescriptors: ['Ointment', 'Medicinal', 'Sharp'] },
  { id: 'Euge', name: 'Eugenol', secondDescriptors: ['Stinging', 'Tart', 'Medicinal'] },
  { id: 'Maltol', name: 'Maltol', secondDescriptors: ['Artificial', 'Chemical', 'Sour'], swapDescriptors: true },
  { id: 'Benzal', name: 'Benzaldehyde', secondDescriptors: ['Bitter', 'Alcoholic', 'Chemical'], swapDescriptors: true },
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
  const smells = chemicals.map((chemical, i) => {
    const mean = odorsById.get(chemical.id)?.pleasant_mean;
    const descriptors = topOdorDescriptors(descriptionsById.get(chemical.id) ?? []);

    if (!Number.isFinite(mean) || descriptors.length < 3) {
      throw new Error(`Incomplete ranking data for ${chemical.name}`);
    }
    return {
      ...chemical,
      label: `Smell ${i + 1}`,
      mean,
      descriptors: chemical.swapDescriptors ? chemical.secondDescriptors : descriptors,
      secondDescriptors: chemical.swapDescriptors ? descriptors : chemical.secondDescriptors,
    };
  });
  const rankings = [smells.slice(), smells.slice()];
  const studyOrder = d3.sort(smells, d => -d.mean);
  const formatMean = d3.format('.1f');
  let part = 0;

  const container = d3.select(element).classed('odor-ranking', true);
  const heading = container.append('h3').attr('tabindex', -1);
  const instructions = container.append('p');
  // Overlaid panels reserve the tallest panel's space, including on narrow screens.
  const panels = container.append('div').attr('class', 'odor-ranking-panels');
  const rankingPanel = panels.append('div');
  const list = rankingPanel.append('ol');
  const resultsPanel = panels.append('div');
  const table = resultsPanel.append('table').attr('class', 'odor-ranking-comparison');
  table.append('caption').text('Ordered from highest to lowest mean pleasantness among these five odors. Rank 1 is most pleasant.');
  table.append('thead').append('tr').selectAll('th')
    .data(['Study rank', 'Chemical', 'Your set 1 rank', 'Your set 2 rank', 'Mean pleasantness / 100'])
    .join('th').attr('scope', 'col').text(d => d);
  const body = table.append('tbody');
  const navigation = container.append('div').attr('class', 'odor-ranking-navigation');
  const next = navigation.append('button').attr('type', 'button')
    .on('click', () => {
      part += 1;
      update();
      heading.node().focus();
    });
  navigation.append('button').attr('type', 'button').text('Reset')
    .on('click', () => {
      rankings[0] = smells.slice();
      rankings[1] = smells.slice();
      part = 0;
      update();
      heading.node().focus();
    });

  function move(smell, direction, button) {
    const ranking = rankings[part];
    const from = ranking.indexOf(smell);
    const to = from + direction;
    if (to < 0 || to >= ranking.length) return;

    [ranking[from], ranking[to]] = [ranking[to], ranking[from]];
    update();
    button.focus();
  }

  function update() {
    const comparing = part === 2;
    heading.text(comparing ? 'Part 3 of 3 · The reveal' : `Part ${part + 1} of 3 · Rank the odors`);
    instructions.text([
      'Imagine each odor using its descriptions. Use the up and down arrows to rank the odors from most pleasant at the top to least pleasant at the bottom. Select Next when you’re ready.',
      'Now try a new set of odors. Use their descriptions and the up and down arrows to rank them from most pleasant at the top to least pleasant at the bottom. Select Next when you’re ready to see the results.',
      'You just ranked the same set of five odors twice! Did your rankings change? How do they align with the rankings from the dataset? Compare your two rankings below with the study averages.',
    ][part]);
    rankingPanel.classed('odor-ranking-panel-hidden', comparing)
      .attr('inert', comparing ? '' : null);
    resultsPanel.classed('odor-ranking-panel-hidden', !comparing)
      .attr('inert', comparing ? null : '');
    next.classed('odor-ranking-panel-hidden', comparing)
      .attr('inert', comparing ? '' : null)
      .text(part === 0 ? 'Next' : 'Next · Compare rankings');

    body.selectAll('tr').data(studyOrder, d => d.id).join('tr')
      .selectAll('td').data((d, i) => [
        i + 1,
        `${d.name} (${d.label})`,
        rankings[0].indexOf(d) + 1,
        rankings[1].indexOf(d) + 1,
        formatMean(d.mean),
      ]).join('td').text(d => d);
    if (comparing) return;

    list.attr('aria-label', `Your descriptor set ${part + 1} pleasantness ranking`);
    const rows = list.selectAll('li').data(rankings[part], d => d.id).join(enter => {
      const row = enter.append('li');
      const details = row.append('div').attr('class', 'odor-ranking-details');
      details.append('strong').text(d => d.label);
      details.append('span').attr('class', 'odor-ranking-descriptors');

      const controls = row.append('div').attr('class', 'odor-ranking-controls');
      controls.append('button').attr('type', 'button').attr('class', 'odor-ranking-up')
        .attr('aria-label', d => `Move ${d.label} up`).text('↑')
        .on('click', (event, d) => move(d, -1, event.currentTarget));
      controls.append('button').attr('type', 'button').attr('class', 'odor-ranking-down')
        .attr('aria-label', d => `Move ${d.label} down`).text('↓')
        .on('click', (event, d) => move(d, 1, event.currentTarget));
      return row;
    });
    rows.select('.odor-ranking-descriptors')
      .text(d => (part === 0 ? d.descriptors : d.secondDescriptors).join(', '));
    rows.select('.odor-ranking-up').attr('aria-disabled', (_, i) => i === 0);
    rows.select('.odor-ranking-down').attr('aria-disabled', (_, i) => i === smells.length - 1);
  }

  update();
}
