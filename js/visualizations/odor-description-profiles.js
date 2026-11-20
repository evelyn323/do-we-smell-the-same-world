import { topOdorDescriptors } from './odor-ranking.js';

// Match the cleaned descriptors as whole terms. In particular, "woody (forest)"
// is a place association, while "woody" describes a sensory quality.
export const descriptionCategories = [
  {
    label: 'Sensory qualities',
    color: 'var(--teal)',
    terms: [
      'sweet', 'sour', 'fruity', 'flowery', 'woody', 'spicy', 'musty', 'bitter',
      'fresh', 'tart', 'alcoholic', 'earthy', 'mouldy', 'green', 'refreshing',
      'rotten', 'oily', 'cheesy', 'stale', 'rancid', 'salty', 'creamy', 'nutty',
    ],
  },
  {
    label: 'Intensity & physical sensation',
    color: '#516881',
    terms: [
      'intense', 'strong', 'weak', 'stinging', 'biting', 'sharp', 'mild', 'pungent',
      'odorless', 'light', 'subtle', 'neg-intense', 'heavy', 'strong (negative)',
      'soft', 'gentle', 'intrusive', 'delicate', 'warm', 'neg-strong', 'neg-stinging',
      'burning',
    ],
  },
  {
    label: 'Food & plant associations',
    color: 'var(--rust)',
    terms: [
      'lemon', 'vanilla', 'almond', 'banana', 'cinnamon', 'rose', 'eucalyptus',
      'clove', 'mint', 'marzipan', 'citrus', 'herbs', 'menthole', 'menthol',
      'candy', 'spices', 'peach', 'honey', 'gummy bears', 'apple', 'mushrooms',
      'pear', 'cotton candy', 'peppermint', 'orange', 'strawberry', 'fruit',
      'bitter almond', 'sugar',
    ],
  },
  {
    label: 'Products & materials',
    color: '#7b6d84',
    terms: [
      'soap', 'perfume', 'toothpaste', 'disinfectant', 'cleaning agent', 'rubber',
      'paint', 'chewing gum', 'nail varnish remover', 'cream (cosmetics)',
      'adhesive', 'solvent', 'varnish', 'nail varnish', 'detergent', 'plastic',
      'mouthwash', 'shower gel', 'ointment', 'acetone', 'leather', 'hand cream',
      'cosmetics', 'cough syrup',
    ],
  },
  {
    label: 'Places & experiences',
    color: 'var(--ink)',
    terms: ['christmassy', 'hospital', 'dentist', 'woody (forest)'],
  },
  {
    label: 'Evaluative judgments',
    color: '#8c712f',
    terms: ['pleasant', 'neg-pleasant', 'unpleasant', 'neg-unpleasant', 'disgusting', 'tasty', 'stinky', 'neutral'],
  },
  {
    label: 'Other / ambiguous',
    color: '#777c75',
    terms: ['chemical', 'artificial', 'natural', 'neg-natural', 'old', 'familiar', 'edible', 'medicinal', 'clean', 'sterile', 'sweat'],
  },
];

const otherCategory = descriptionCategories.at(-1);
const categoryByTerm = new Map(
  descriptionCategories.flatMap(category => category.terms.map(term => [term, category])),
);

export function descriptionCategory(term) {
  return categoryByTerm.get(term) ?? otherCategory;
}

export async function renderOdorDescriptionProfiles(element) {
  const [odors, counts] = await Promise.all([
    d3.csv('./data/clean/odors.csv'),
    d3.csv('./data/clean/odor_description_counts.csv', d3.autoType),
  ]);
  const countsByOdor = d3.group(counts, d => d.odor_id);
  const profiles = odors.filter(d => countsByOdor.has(d.odor_id)).map(odor => {
    const rows = countsByOdor.get(odor.odor_id);
    const name = odor.odor_name.trim();
    const total = d3.sum(rows, d => d.respondent_count);
    const rowsByCategory = d3.group(rows, d => descriptionCategory(d.description));
    return {
      id: odor.odor_id,
      name: name === 'eugenol' || name === 'maltol' ? name[0].toUpperCase() + name.slice(1) : name,
      descriptors: topOdorDescriptors(rows),
      rowsByCategory,
      total,
      segments: descriptionCategories.map(category => ({
        category,
        share: total ? d3.sum(rowsByCategory.get(category) ?? [], d => d.respondent_count) / total : 0,
      })),
    };
  });
  const profilesById = d3.index(profiles, d => d.id);
  const selected = ['Euge', 'Maltol'].map(id => profilesById.get(id));
  if (selected.some(profile => !profile?.total)) {
    throw new Error('Missing descriptor counts for Eugenol or Maltol');
  }

  const formatShare = d3.format('.1%');
  const formatCount = d3.format(',d');
  let activeCategory = descriptionCategories.find(category => category.label === 'Places & experiences');
  const root = d3.select(element).classed('odor-profiles', true);
  root.append('p').text('Each bar shows the share of descriptor uses in each category. Totals sum respondent counts across descriptors. Select a segment or a category below to compare the descriptors.');

  const chartRows = root.append('div').selectAll('.odor-profile-row')
    .data(['First odor', 'Second odor'])
    .join('div').attr('class', 'odor-profile-row');

  const rowControls = chartRows.append('div').attr('class', 'odor-profile-row-controls');
  const selectors = rowControls.append('label').text(label => label)
    .append('select').on('change', function () {
      selected[selectors.nodes().indexOf(this)] = profilesById.get(this.value);
      update();
    });
  selectors.selectAll('option').data(profiles).join('option')
    .attr('value', d => d.id)
    .text(d => `${d.name} · ${d.descriptors.join(', ')}`);
  const totals = rowControls.append('span').attr('class', 'odor-profile-total').attr('aria-live', 'polite');

  const bars = chartRows.append('div').attr('class', 'odor-profile-bar').attr('role', 'group');
  const shares = chartRows.append('div').attr('class', 'odor-profile-shares').attr('aria-hidden', 'true');

  const legend = root.append('div').attr('class', 'odor-profile-legend')
    .attr('role', 'group').attr('aria-label', 'Descriptor categories')
    .selectAll('button').data(descriptionCategories).join('button')
    .attr('type', 'button').on('click', (_, category) => selectCategory(category));
  legend.append('span').attr('class', 'odor-profile-swatch')
    .attr('aria-hidden', 'true').style('background-color', d => d.color);
  legend.append('span').text(d => d.label);

  const detail = root.append('div').attr('class', 'odor-profile-detail').property('hidden', true);
  const heading = detail.append('h3').attr('aria-live', 'polite');
  const empty = detail.append('p').text('Neither odor has descriptors in this category.');
  const scrollArea = detail.append('div').attr('class', 'odor-profile-table-scroll')
    .attr('role', 'region').attr('aria-label', 'Descriptor comparison').attr('tabindex', 0);
  const table = scrollArea.append('table');
  table.append('caption').text('Respondent counts by descriptor');
  const columns = table.append('thead').append('tr');
  const body = table.append('tbody');

  function selectCategory(category) {
    activeCategory = category;
    updateCategory();
  }

  function updateCategory() {
    bars.selectAll('button').attr('aria-pressed', d => d.category === activeCategory);
    legend.attr('aria-pressed', d => d === activeCategory);
    if (!activeCategory) return;

    detail.property('hidden', false);
    heading.text(activeCategory.label);
    const [first, second] = selected.map(profile => {
      const rows = profile.rowsByCategory.get(activeCategory) ?? [];
      return new Map(rows.map(row => [row.description, row.respondent_count]));
    });
    const descriptors = d3.sort(
      new Set([...first.keys(), ...second.keys()]),
      term => -((first.get(term) ?? 0) + (second.get(term) ?? 0)),
      term => term,
    );
    empty.property('hidden', descriptors.length > 0);
    scrollArea.property('hidden', descriptors.length === 0).property('scrollTop', 0);
    columns.selectAll('th').data([
      'Descriptor',
      ...selected.map(profile => {
        const { share } = profile.segments.find(d => d.category === activeCategory);
        return `${profile.name} (${formatShare(share)})`;
      }),
    ]).join('th').attr('scope', 'col').text(d => d);

    const rows = body.selectAll('tr').data(descriptors, d => d).join(enter => {
      const row = enter.append('tr');
      row.append('th').attr('scope', 'row');
      row.append('td');
      row.append('td');
      return row;
    });
    rows.select('th').text(d => d);
    rows.selectAll('td').data(d => [first.get(d) ?? 0, second.get(d) ?? 0])
      .text(formatCount);
  }

  function update() {
    selectors.property('value', (_, i) => selected[i].id).each(function (_, i) {
      d3.select(this).selectAll('option').property('disabled', d => d.id === selected[1 - i].id);
    });
    totals.text((_, i) => `${formatCount(selected[i].total)} total descriptor uses`);

    const visibleSegments = selected.map(profile => profile.segments.filter(d => d.share > 0));

    bars.attr('aria-label', (_, i) => `${selected[i].name} descriptor profile`).each(function (_, i) {
      d3.select(this).selectAll('button').data(visibleSegments[i], d => d.category.label).join('button')
        .attr('type', 'button')
        .style('width', d => `${d.share * 100}%`)
        .style('background-color', d => d.category.color)
        .attr('aria-label', d => `${d.category.label}, ${formatShare(d.share)}`)
        .attr('title', d => `${d.category.label} · ${formatShare(d.share)}`)
        .on('click', (_, d) => selectCategory(d.category));
    });
    shares.each(function (_, i) {
      const labels = d3.select(this).selectAll('.odor-profile-share')
        .data(visibleSegments[i], d => d.category.label).join(enter => {
          const label = enter.append('span').attr('class', 'odor-profile-share');
          label.append('span').attr('class', 'odor-profile-swatch');
          label.append('span').attr('class', 'odor-profile-share-value');
          return label;
        });
      labels.attr('title', d => d.category.label);
      labels.select('.odor-profile-swatch').style('background-color', d => d.category.color);
      labels.select('.odor-profile-share-value').text(d => formatShare(d.share));
    });
    updateCategory();
  }

  update();
}
