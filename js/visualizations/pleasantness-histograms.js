import { odorLabel } from './odor-label.js';

let nextPickerId = 0;

export async function renderPleasantnessHistograms(element) {
  const [odors, descriptionCounts, responses, descriptions] = await Promise.all([
    d3.csv('./data/clean/odors.csv', d3.autoType),
    d3.csv('./data/clean/odor_description_counts.csv', d3.autoType),
    d3.csv('./data/clean/responses.csv', d3.autoType),
    d3.csv('./data/clean/descriptions.csv'),
  ]);

  const descriptionsById = d3.group(
    descriptionCounts.filter(d => !/\b(?:pleasant|unpleasant)\b/i.test(d.description)),
    d => d.odor_id,
  );
  const participantTerms = d3.rollup(
    descriptions,
    rows => new Set(rows.map(d => d.description)),
    d => d.odor_id,
    d => d.participant_id,
  );
  const ratingsById = d3.group(
    responses.filter(d => Number.isFinite(d.pleasant) && d.pleasant >= 0 && d.pleasant <= 100),
    d => d.odor_id,
  );
  // Interior boundaries start a bin. D3 includes 100 in the final bin.
  const binRatings = d3.bin().value(d => d.pleasant)
    .domain([0, 100]).thresholds(d3.range(5, 100, 5));
  const chemicals = d3.sort(odors.filter(d => ratingsById.has(d.odor_id)).map(odor => {
    const ratings = ratingsById.get(odor.odor_id);
    const descriptors = d3.sort(
      descriptionsById.get(odor.odor_id) ?? [],
      (a, b) => d3.descending(a.respondent_count, b.respondent_count)
        || d3.ascending(a.description, b.description),
    ).slice(0, 3).map(d => d.description);
    return {
      id: odor.odor_id,
      name: odor.odor_id === 'Rcamph' ? 'camphor' : odorLabel(odor.odor_name),
      descriptors,
      bins: binRatings(ratings),
      count: ratings.length,
      mean: d3.mean(ratings, d => d.pleasant),
      sd: d3.deviation(ratings, d => d.pleasant),
    };
  }), d => d.name.toLowerCase());
  let selected = chemicals.find(d => d.id === 'Rcamph') ?? chemicals[0];
  if (!selected) throw new Error('No chemicals with pleasantness ratings');
  const pickerName = `pleasantness-chemical-${++nextPickerId}`;

  const root = d3.select(element).classed('pleasantness-histograms', true);
  const dropdown = root.append('details');
  const summary = dropdown.append('summary');
  dropdown.append('p').attr('class', 'pleasantness-picker-help')
    .text('Your current chemical stays in the list, even if it doesn’t match the filter.');
  const filter = dropdown.append('label').text('Filter by any of the top three descriptors ')
    .append('select').on('change', updateOptions);
  filter.append('option').attr('value', '').text('All descriptors');
  filter.selectAll('option.descriptor')
    .data(d3.sort(new Set(chemicals.flatMap(d => d.descriptors))))
    .join('option').attr('class', 'descriptor').attr('value', d => d).text(d => d);

  const options = dropdown.append('div').attr('class', 'pleasantness-options')
    .attr('role', 'radiogroup').attr('aria-label', 'Choose a chemical');
  const charts = root.append('div');
  const format = d3.format('.1f');
  const groups = [
    { name: 'A', bins: new Set(d3.range(0, 30, 5)) },
    { name: 'B', bins: new Set(d3.range(70, 100, 5)) },
  ];
  let activeGroup = groups[0];
  const comparison = root.append('table').attr('class', 'pleasantness-comparison');
  comparison.append('caption').text(
    'Choose Group A or B, then click the bars to decide which ratings belong in each group. You can select any combination of bars (even the same bars for both groups). \n Compare the descriptions below. Which words show up more often in one group than the other?',
  );
  const groupButtons = comparison.append('thead').append('tr').selectAll('th')
    .data(groups).join('th').attr('scope', 'col')
    .append('button').attr('type', 'button').text(d => `Group ${d.name}`)
    .on('click', (_, group) => {
      activeGroup = group;
      updateBinStates();
    });
  const groupCells = comparison.append('tbody').append('tr').selectAll('td')
    .data(groups).join('td');
  groupCells.append('p').attr('class', 'pleasantness-bin-summary');
  groupCells.append('p').attr('class', 'pleasantness-rating-total').attr('aria-live', 'polite');
  groupCells.append('ol');

  function updateBinStates() {
    groupButtons.attr('aria-pressed', d => d === activeGroup);
    const marks = charts.selectAll('.pleasantness-bin');
    marks.attr('aria-pressed', d => activeGroup.bins.has(d.x0))
      .attr('aria-label', d => {
        const memberships = groups.filter(group => group.bins.has(d.x0)).map(group => group.name);
        const status = memberships.length ? `Selected in ${memberships.join(' and ')}` : 'Unselected';
        return `${binLabel(d)}, ${d.length} ratings. ${status}. Edit Group ${activeGroup.name}.`;
      });
    marks.select('.pleasantness-bin-a').classed('is-selected', d => groups[0].bins.has(d.x0));
    marks.select('.pleasantness-bin-b').classed('is-selected', d => groups[1].bins.has(d.x0));
  }

  function updateComparison(group) {
    const cell = groupCells.filter(d => d === group);
    const bins = selected.bins.filter(bin => group.bins.has(bin.x0));
    const ratings = bins.flat();
    const termsByParticipant = participantTerms.get(selected.id);
    const counts = new Map();
    for (const participant of new Set(ratings.map(d => d.participant_id))) {
      for (const term of termsByParticipant?.get(participant) ?? []) {
        counts.set(term, (counts.get(term) ?? 0) + 1);
      }
    }
    const ranked = d3.sort(counts, (a, b) => d3.descending(a[1], b[1]) || d3.ascending(a[0], b[0]));
    cell.select('.pleasantness-bin-summary')
      .text(bins.length ? bins.map(bin => `${bin.x0}–${bin.x1 === 100 ? '' : '<'}${bin.x1}`).join(', ')
        : 'No bins selected');
    cell.select('.pleasantness-rating-total')
      .text(`${ratings.length} ratings${bins.length && !ranked.length ? ' · No descriptors' : ''}`);
    cell.select('ol')
      .attr('tabindex', ranked.length ? 0 : null)
      .attr('aria-label', `Group ${group.name} descriptors`)
      .selectAll('li').data(ranked, d => d[0]).join('li')
      .text(([term, count]) =>
        `${term} · ${count} (${d3.format('.0%')(
          count / ratings.length
        )})`
);
  }

  function toggleBin(bin) {
    if (activeGroup.bins.has(bin.x0)) activeGroup.bins.delete(bin.x0);
    else activeGroup.bins.add(bin.x0);
    updateBinStates();
    updateComparison(activeGroup);
  }

  function updateOptions() {
    const descriptor = filter.property('value');
    const rows = options.selectAll('label')
      .data(
        chemicals.filter(d =>
          d === selected ||
          !descriptor ||
          d.descriptors.includes(descriptor)
        ),
        d => d.id
        )
      .join(enter => {
        const label = enter.append('label');
        label.append('input').attr('type', 'radio').attr('name', pickerName)
          .on('change', (_, chemical) => {
            selected = chemical;
            groups[0].bins = new Set(d3.range(0, 30, 5));
            groups[1].bins = new Set(d3.range(70, 100, 5));
            activeGroup = groups[0];
            updateOptions();
            updateCharts();
            groups.forEach(updateComparison);
          });
        label.append('span').text(d => d.descriptors.length
          ? `${d.name} · ${d.descriptors.join(', ')}`
          : d.name);
        return label;
      });

    rows.select('input').property('checked', d => d === selected);
    summary.text(`Choose a chemical (${selected.name})`);
  }

  function updateCharts() {
    const panel = charts.selectAll('section').data([selected], d => d.id).join(enter => {
      const panel = enter.append('section');
      panel.append('h3').text(d => d.name);
      panel.append('p').text(d => {
        const sd = d.sd === undefined ? '—' : format(d.sd);
        return `${d.count} ratings · Mean ${format(d.mean)} · Standard deviation ${sd}`;
      });
      panel.append('svg').attr('role', 'group')
        .attr('aria-label', d => `Pleasantness rating histogram for ${d.name}`);
      return panel;
    });
    const width = Math.max(240, charts.node().clientWidth);
    const yMax = d3.max(selected.bins, bin => bin.length) || 1;
    drawHistogram(panel.select('svg'), selected.bins, width, yMax, toggleBin);
    updateBinStates();
  }

  updateOptions();
  updateCharts();
  groups.forEach(updateComparison);
  let previousWidth = charts.node().clientWidth;
  new ResizeObserver(() => {
    const width = charts.node().clientWidth;
    if (width === previousWidth) return;
    previousWidth = width;
    updateCharts();
  }).observe(charts.node());
}

function binLabel(bin) {
  return `${bin.x0}–${bin.x1}${bin.x1 === 100 ? '' : ' (upper bound excluded)'}`;
}

function drawHistogram(svg, bins, width, yMax, toggleBin) {
  const height = 180;
  const margin = { top: 26, right: 16, bottom: 43, left: 35 };
  const bottom = height - margin.bottom;
  const x = d3.scaleLinear().domain([0, 100]).range([margin.left, width - margin.right]);
  const y = d3.scaleLinear().domain([0, yMax]).nice(4).range([bottom, margin.top]);

  svg.attr('viewBox', `0 0 ${width} ${height}`);
  svg.selectAll('*').remove();
  const countTicks = y.ticks(4).filter(Number.isInteger);
  svg.append('g').attr('class', 'pleasantness-grid')
    .attr('transform', `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).tickValues(countTicks).tickSize(margin.left + margin.right - width).tickFormat(() => ''))
    .call(g => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(0,${bottom})`)
    .call(d3.axisBottom(x).ticks(width < 400 ? 5 : 10));
  svg.append('g').attr('transform', `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).tickValues(countTicks));
  svg.append('text').attr('x', margin.left).attr('y', 12).text('Rating count');
  svg.append('text').attr('x', x(50)).attr('y', height - 5)
    .attr('text-anchor', 'middle').text('Pleasantness rating (0–100)');
  const marks = svg.selectAll('.pleasantness-bin').data(bins).join('g')
    .attr('class', 'pleasantness-bin').attr('role', 'button').attr('tabindex', 0)
    .on('click', (_, bin) => toggleBin(bin))
    .on('keydown', (event, bin) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) toggleBin(bin);
    });
  const binWidth = x(5) - x(0) - 1;
  marks.append('rect').attr('class', 'pleasantness-bin-hit')
    .attr('x', d => x(d.x0)).attr('y', margin.top - 8)
    .attr('width', binWidth).attr('height', bottom - margin.top + 8);
  marks.append('rect').attr('class', 'pleasantness-bin-bar')
    .attr('x', d => x(d.x0)).attr('y', d => y(d.length))
    .attr('width', binWidth)
    .attr('height', d => bottom - y(d.length));
  marks.append('rect').attr('class', 'pleasantness-bin-a')
    .attr('x', d => x(d.x0)).attr('y', margin.top - 8).attr('width', binWidth).attr('height', 3);
  marks.append('rect').attr('class', 'pleasantness-bin-b')
    .attr('x', d => x(d.x0)).attr('y', margin.top - 4).attr('width', binWidth).attr('height', 3);
  marks.append('title').text(d => `${binLabel(d)} · ${d.length} ratings`);
}
