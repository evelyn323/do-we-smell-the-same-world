export async function renderScatterplot(element) {
  const spec = {
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    width: 'container',
    height: 300,
    width: 400,
    data: { url: './data/raw/sample.csv' },
    mark: { type: 'point', filled: true, size: 90 },
    encoding: {
      x: { field: 'x', type: 'quantitative', title: 'X value' },
      y: { field: 'y', type: 'quantitative', title: 'Y value' },
      color: { field: 'category', type: 'nominal' },
      tooltip: [
        { field: 'category', type: 'nominal' },
        { field: 'x', type: 'quantitative' },
        { field: 'y', type: 'quantitative' },
      ],
    },
    params: [{ name: 'highlight', select: { type: 'point', fields: ['category'] }, bind: 'legend' }],
  };
  await vegaEmbed(element, spec, { actions: false });
}
