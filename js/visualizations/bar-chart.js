export async function renderBarChart(element) {
  const data = await d3.csv('./data/raw/sample.csv', d3.autoType);
  const counts = d3.rollups(data, rows => rows.length, row => row.category)
    .map(([category, count]) => ({ category, count }));

  const width = 680, height = 280;
  const margin = { top: 20, right: 20, bottom: 45, left: 50 };
  const x = d3.scaleBand().domain(counts.map(d => d.category))
    .range([margin.left, width - margin.right]).padding(0.25);
  const y = d3.scaleLinear().domain([0, d3.max(counts, d => d.count) || 1]).nice()
    .range([height - margin.bottom, margin.top]);

  const svg = d3.select(element).append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('role', 'img').attr('aria-label', 'Bar chart of counts by category');
  svg.append('g').attr('transform', `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x));
  svg.append('g').attr('transform', `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('d')));
  svg.selectAll('rect').data(counts).join('rect')
    .attr('x', d => x(d.category)).attr('y', d => y(d.count))
    .attr('width', x.bandwidth()).attr('height', d => y(0) - y(d.count))
    .attr('fill', '#4263b3')
    .append('title').text(d => `${d.category}: ${d.count}`);
}
