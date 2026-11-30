import { descriptionCategories, descriptionCategory } from './odor-description-profiles.js';
import { odorLabel } from './odor-label.js';

function pairLocations(participants) {
  const locations = new Map();
  for (let i = 0; i < participants.length; i++) {
    for (let j = i + 1; j < participants.length; j++) {
      const first = participants[i];
      const second = participants[j];
      const [smaller, larger] = first.terms.size <= second.terms.size
        ? [first.terms, second.terms] : [second.terms, first.terms];
      let shared = 0;
      for (const term of smaller) {
        if (larger.has(term)) shared++;
      }
      const similarity = shared / (smaller.size + larger.size - shared);
      const difference = Math.abs(first.rating - second.rating);
      const key = `${similarity},${difference}`;
      if (!locations.has(key)) locations.set(key, { similarity, difference, pairs: [] });
      locations.get(key).pairs.push([first, second]);
    }
  }
  return d3.sort(locations.values(), d => d.similarity, d => d.difference);
}

function summarizeLocations(locations) {
  return Array.from(d3.group(locations, d => d.similarity), ([similarity, points]) => {
    // Weight each difference by the number of pairs at that coordinate.
    let count = 0;
    const cumulative = points.map(d => count += d.pairs.length);
    function quantile(p) {
      const rank = (count - 1) * p;
      const lower = points[d3.bisectRight(cumulative, Math.floor(rank))].difference;
      const upper = points[d3.bisectRight(cumulative, Math.ceil(rank))].difference;
      return lower + (upper - lower) * (rank % 1);
    }
    const q1 = quantile(0.25);
    const median = quantile(0.5);
    const q3 = quantile(0.75);
    const fence = 1.5 * (q3 - q1);
    const inside = points.filter(d => d.difference >= q1 - fence && d.difference <= q3 + fence);
    const low = inside[0].difference;
    const high = inside.at(-1).difference;
    const outliers = points.filter(d => d.difference < low || d.difference > high);
    return { similarity, count, q1, median, q3, low, high, outliers };
  });
}

export async function renderOdorPairs(element) {
  const [odors, responses, descriptions] = await Promise.all([
    d3.csv('./data/clean/odors.csv'),
    d3.csv('./data/clean/responses.csv'),
    d3.csv('./data/clean/descriptions.csv'),
  ]);
  const termsByOdor = d3.rollup(
    descriptions.filter(d => d.description.trim()),
    rows => new Set(rows.map(d => d.description.trim())),
    d => d.odor_id,
    d => d.participant_id,
  );
  const participantsByOdor = d3.group(responses.flatMap(row => {
    const rating = Number(row.pleasant);
    const terms = termsByOdor.get(row.odor_id)?.get(row.participant_id);
    if (!terms?.size || !row.pleasant.trim() || !Number.isFinite(rating) || rating < 0 || rating > 100) return [];
    return [{ odor: row.odor_id, id: row.participant_id, rating, terms }];
  }), d => d.odor);
  const chemicals = d3.sort(odors, d => d.odor_name.trim().toLowerCase());
  const defaultOdor = chemicals.find(d => d.odor_id === 'Euge') ?? chemicals[0];
  if (!defaultOdor) throw new Error('No chemicals available');

  const root = d3.select(element).classed('odor-pairs', true);
  const controls = root.append('div').attr('class', 'odor-pairs-controls');
  const picker = controls.append('label').attr('class', 'odor-pairs-picker').text('Chemical')
    .append('select').on('change', updatePairs);
  picker.selectAll('option').data(chemicals).join('option')
    .attr('value', d => d.odor_id).text(d => odorLabel(d.odor_name));
  picker.property('value', defaultOdor.odor_id);
  const typePicker = controls.append('label').attr('class', 'odor-pairs-picker').text('Description type')
    .append('select').on('change', updatePairs);
  typePicker.append('option').attr('value', '').text('All descriptions');
  typePicker.selectAll('option.description-type').data(descriptionCategories).join('option')
    .attr('class', 'description-type').attr('value', d => d.label).text(d => d.label);
  const boxToggle = controls.append('label').attr('class', 'odor-pairs-toggle');
  boxToggle.append('input').attr('type', 'checkbox').on('change', function () {
    boxMode = this.checked;
    updateView();
  });
  boxToggle.append('span').text('Show boxplots');

  const count = root.append('p').attr('class', 'odor-pairs-count').attr('aria-live', 'polite');
  const chart = root.append('svg').attr('role', 'group').attr('tabindex', 0)
    .attr('aria-label', 'Participant pair scatterplot. Use the arrow keys to select a point.');
  const grid = chart.append('g').attr('class', 'odor-pairs-grid');
  const xAxis = chart.append('g');
  const yAxis = chart.append('g');
  const xLabel = chart.append('text')
    .attr('text-anchor', 'middle')
    .text('Description similarity');

  const yLabel = chart.append('text')
    .attr('text-anchor', 'middle')
    .text('Difference in pleasantness ratings');
  const marks = chart.append('g');
  const boxes = chart.append('g').attr('class', 'odor-pair-boxes');
  const highlightRing = chart.append('circle').attr('r', 8.5).attr('class', 'odor-pairs-highlight-ring')
    .attr('visibility', 'hidden');
  const highlight = chart.append('circle').attr('r', 5).attr('class', 'odor-pairs-highlight')
    .attr('visibility', 'hidden');
  const hoverMark = chart.append('circle').attr('r', 5.5).attr('class', 'odor-pairs-hover')
    .attr('visibility', 'hidden');
  const hitArea = chart.append('rect').attr('fill', 'transparent');
  const preview = root.append('p').attr('class', 'odor-pairs-preview');
  const instruction = 'Select a point to inspect the pair. Darker points contain more pairs.';
  const boxInstruction = 'Click a box to explore its distribution. The line marks the median, ' +
  'the box shows the middle 50%, and the whiskers show the typical range. ' +
  'Dots mark outlying values.'
  const boxDetail = root.append('p').attr('class', 'odor-pair-metrics')
    .attr('aria-live', 'polite').property('hidden', true);
  const detail = root.append('section').attr('class', 'odor-pair-detail').property('hidden', true);
  const metrics = detail.append('p').attr('class', 'odor-pair-metrics');
  const browse = detail.append('div').attr('class', 'odor-pair-browse');
  const previous = browse.append('button').attr('type', 'button').text('Previous')
    .on('click', () => showPair(pairIndex - 1));
  const pairNumber = browse.append('label').text('Pair ')
    .append('input').attr('type', 'number').attr('min', 1).attr('step', 1)
    .on('change', function () {
      const value = this.valueAsNumber;
      showPair(Number.isInteger(value) ? value - 1 : pairIndex);
    });
  const browseTotal = browse.append('span');
  const next = browse.append('button').attr('type', 'button').text('Next')
    .on('click', () => showPair(pairIndex + 1));
  const people = detail.append('div').attr('class', 'odor-pair-people').attr('aria-live', 'polite');

  const x = d3.scaleLinear().domain([0, 1]);
  const closestSimilarity = d3.bisector(d => d.similarity).center;
  const y = d3.scaleLinear().domain([0, 100]);
  const formatCount = d3.format(',d');
  const formatSimilarity = d3.format('.3~f');
  const formatRating = d3.format('.2~f');
  let boxMode = false;
  let locations = [];
  let summaries = [];
  let nearest;
  let selected;
  let selectedBox;
  let pairIndex = 0;

  function locationLabel(d) {
    return `Similarity ${formatSimilarity(d.similarity)} · ${d.difference}-point difference`;
  }

  function showPair(index) {
    pairIndex = Math.max(0, Math.min(index, selected.pairs.length - 1));
    pairNumber.property('value', pairIndex + 1);
    previous.property('disabled', pairIndex === 0);
    next.property('disabled', pairIndex === selected.pairs.length - 1);
    const cards = people.selectAll('div').data(selected.pairs[pairIndex]).join(enter => {
      const card = enter.append('div');
      card.append('h3');
      card.append('p').attr('class', 'odor-pair-rating');
      card.append('p').attr('class', 'odor-pair-terms');
      card.append('p').attr('class', 'odor-pair-other-terms');
      return card;
    });
    cards.select('h3').text(d => `Participant ${d.id}`);
    cards.select('.odor-pair-rating').text(d => `Pleasantness ${d.rating}/100`);
    cards.select('.odor-pair-terms').text(d => [...d.terms].join(', '));
    cards.select('.odor-pair-other-terms').each(function (d) {
      const otherTerms = [...(d.allTerms ?? [])].filter(term => !d.terms.has(term));
      d3.select(this).property('hidden', !otherTerms.length)
        .text(otherTerms.length ? `Other descriptions: ${otherTerms.join(', ')}` : '');
    });
  }

  function positionMark(mark, point) {
    mark.attr('visibility', point ? 'visible' : 'hidden');
    if (point) mark.attr('cx', x(point.similarity)).attr('cy', y(point.difference));
  }

  function showHighlight(point) {
    positionMark(highlightRing, point);
    positionMark(highlight, point);
    positionMark(hoverMark, undefined);
  }

  function boxLabel(d) {
    const quartiles = [d.q1, d.q3].map(formatRating).join('–');
    return `Similarity ${formatSimilarity(d.similarity)} · ${formatCount(d.count)} pairs · Median ${formatRating(d.median)} · Middle 50% ${quartiles}`;
  }

  function selectBox(d) {
    selectedBox = d;
    boxes.selectAll('.odor-pair-box').classed('is-selected', box => box === d);
    boxDetail.property('hidden', false)
      .text(`${boxLabel(d)} · Whiskers ${formatRating(d.low)}–${formatRating(d.high)}`);
  }

  function selectLocation(d) {
    if (selected === d) return;
    selected = d;
    showHighlight(d);
    preview.text(instruction);
    detail.property('hidden', false);
    metrics.text(locationLabel(d));
    browse.property('hidden', d.pairs.length === 1);
    browseTotal.text(`of ${formatCount(d.pairs.length)} at this point`);
    pairNumber.attr('max', d.pairs.length);
    showPair(0);
  }

  function pointAt(event) {
    if (!nearest) return undefined;
    const [px, py] = d3.pointer(event, chart.node());
    const point = locations[nearest.find(px, py)];
    if (Math.hypot(x(point.similarity) - px, y(point.difference) - py) <= 12) return point;
  }

  function boxAt(event) {
    if (!summaries.length) return undefined;
    const [px] = d3.pointer(event, chart.node());
    const box = summaries[closestSimilarity(summaries, x.invert(px))];
    if (Math.abs(x(box.similarity) - px) <= 12) return box;
  }

  hitArea.on('pointermove', event => {
    if (boxMode) {
      const box = boxAt(event);
      hitArea.classed('is-over-point', Boolean(box));
      preview.text(box ? boxLabel(box) : boxInstruction);
      return;
    }
    const point = pointAt(event);
    hitArea.classed('is-over-point', Boolean(point));
    preview.text(point
      ? `${locationLabel(point)} · ${formatCount(point.pairs.length)} ${point.pairs.length === 1 ? 'pair' : 'pairs'}`
      : instruction);
    positionMark(hoverMark, point === selected ? undefined : point);
  }).on('pointerleave', () => {
    preview.text(viewInstruction());
    hitArea.classed('is-over-point', false);
    positionMark(hoverMark, undefined);
  }).on('click', event => {
    if (boxMode) {
      const box = boxAt(event);
      if (box) selectBox(box);
      return;
    }
    const point = pointAt(event);
    if (point) selectLocation(point);
  });

  chart.on('keydown', event => {
    const items = boxMode ? summaries : locations;
    if (!items.length) return;
    const index = items.indexOf(boxMode ? selectedBox : selected);
    const offsets = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    let target;
    if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = items.length - 1;
    else if (Object.hasOwn(offsets, event.key)) target = index + offsets[event.key];
    else return;
    event.preventDefault();
    const item = items[Math.max(0, Math.min(target, items.length - 1))];
    if (boxMode) selectBox(item);
    else selectLocation(item);
  });

  function drawBoxes() {
    const centers = summaries.map(d => x(d.similarity));
    const smallestGap = d3.min(d3.pairs(centers, (left, right) => right - left)) ?? Infinity;
    const boxWidth = Math.min(22, 0.75 * smallestGap);
    const groups = boxes.selectAll('.odor-pair-box').data(summaries).join(enter => {
      const group = enter.append('g').attr('class', 'odor-pair-box');
      group.append('line').attr('class', 'odor-pair-whisker');
      group.append('line').attr('class', 'odor-pair-low-cap');
      group.append('line').attr('class', 'odor-pair-high-cap');
      group.append('rect');
      group.append('line').attr('class', 'odor-pair-median');
      return group;
    });
    groups.attr('transform', (_, i) => `translate(${centers[i]},0)`)
      .classed('is-selected', d => d === selectedBox);
    groups.select('.odor-pair-whisker').attr('y1', d => y(d.low)).attr('y2', d => y(d.high));
    groups.select('.odor-pair-low-cap').attr('y1', d => y(d.low)).attr('y2', d => y(d.low));
    groups.select('.odor-pair-high-cap').attr('y1', d => y(d.high)).attr('y2', d => y(d.high));
    groups.selectAll('.odor-pair-low-cap, .odor-pair-high-cap')
      .attr('x1', -boxWidth / 4).attr('x2', boxWidth / 4);
    groups.select('rect').attr('x', -boxWidth / 2).attr('width', boxWidth)
      .attr('y', d => y(d.q3)).attr('height', d => Math.max(1, y(d.q1) - y(d.q3)));
    groups.select('.odor-pair-median').attr('x1', -boxWidth / 2).attr('x2', boxWidth / 2)
      .attr('y1', d => y(d.median)).attr('y2', d => y(d.median));
    groups.selectAll('circle').data(d => d.outliers).join('circle')
      .attr('r', d => Math.min(
        boxWidth / 2,
        1.5 + Math.log2(d.pairs.length + 1) * 0.6
      ))
      .attr('cy', d => y(d.difference));``
  }

  function layout() {
    const width = Math.max(1, root.node().clientWidth
      - parseFloat(root.style('padding-left')) - parseFloat(root.style('padding-right')));
    const height = width < 460 ? 280 : 340;
    const left = 57;
    const right = width - 15;
    const top = 14;
    const bottom = height - 47;
    chart.attr('viewBox', `0 0 ${width} ${height}`);
    x.range([left, right]);
    y.range([bottom, top]);
    xAxis.attr('transform', `translate(0,${bottom})`)
      .call(d3.axisBottom(x).ticks(width < 460 ? 4 : 5).tickFormat(d3.format('.2~f')));
    yAxis.attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).ticks(5));
    grid.attr('transform', `translate(${left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(left - right).tickFormat(() => ''))
      .call(g => g.select('.domain').remove());
    xLabel.attr('x', (left + right) / 2).attr('y', height - 8);
    yLabel.attr('transform', `translate(14,${(top + bottom) / 2}) rotate(-90)`);
    hitArea.attr('x', left - 10).attr('y', top - 10)
      .attr('width', right - left + 20).attr('height', bottom - top + 20);
    if (boxMode) {
      drawBoxes();
      showHighlight(undefined);
    } else {
      marks.selectAll('circle').attr('cx', d => x(d.similarity)).attr('cy', d => y(d.difference));
      nearest = locations.length
        ? d3.Delaunay.from(locations, d => x(d.similarity), d => y(d.difference))
        : undefined;
      showHighlight(selected);
    }
  }

  function viewInstruction() {
    if (!locations.length) return '';
    return boxMode ? boxInstruction : instruction;
  }

  function updateView() {
    marks.attr('display', boxMode ? 'none' : null);
    boxes.attr('display', boxMode ? null : 'none');
    chart.attr('aria-label', boxMode
      ? 'Pleasantness difference boxplots. Use the arrow keys to select a box.'
      : 'Participant pair scatterplot. Use the arrow keys to select a point.');
    detail.property('hidden', boxMode || !selected);
    boxDetail.property('hidden', !boxMode || !selectedBox);
    preview.text(viewInstruction());
    hitArea.classed('is-over-point', false);
    layout();
  }

  function updatePairs() {
    const type = typePicker.property('value');
    let participants = participantsByOdor.get(picker.property('value')) ?? [];
    if (type) {
      participants = participants.flatMap(participant => {
        const terms = new Set([...participant.terms].filter(term => descriptionCategory(term).label === type));
        return terms.size ? [{ ...participant, terms, allTerms: participant.terms }] : [];
      });
    }
    locations = pairLocations(participants);
    summaries = summarizeLocations(locations);
    const pairs = participants.length * (participants.length - 1) / 2;
    count.text(pairs
      ? `${formatCount(pairs)} pairs from ${formatCount(participants.length)} participants`
      : 'A pair needs two participants with a rating and a description of the selected type.');
    selected = undefined;
    selectedBox = undefined;
    marks.selectAll('circle').data(locations).join('circle').attr('r', 2.8)
      .attr('fill-opacity', d => Math.min(0.95, 0.38 + 0.12 * Math.log2(d.pairs.length)));
    updateView();
  }

  updatePairs();
  const clovePoint = locations.find(d => d.similarity === 1 && d.difference === 99);
  const clovePairIndex = clovePoint?.pairs.findIndex(pair => pair.every(
    participant => participant.terms.size === 1 && participant.terms.has('clove'),
  ));
  if (picker.property('value') === 'Euge' && clovePairIndex >= 0) {
    selectLocation(clovePoint);
    showPair(clovePairIndex);
  }
  new ResizeObserver(layout).observe(element);
}
