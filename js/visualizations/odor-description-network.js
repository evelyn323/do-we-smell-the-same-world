import { odorLabel } from './odor-label.js';

export async function renderOdorDescriptionNetwork(element) {
  const [odors, counts] = await Promise.all([
    d3.csv('./data/clean/odors.csv'),
    d3.csv('./data/clean/odor_description_counts.csv'),
  ]);

  const chemicals = d3.sort(odors, d => d.odor_name.toLowerCase())
    .map(d => ({
      id: d.odor_id,
      label: odorLabel(d.odor_name),
      type: 'chemical',
      pleasantMean: d.pleasant_mean === '' ? NaN : Number(d.pleasant_mean),
      pleasantSd: d.pleasant_sd === '' ? NaN : Number(d.pleasant_sd),
    }));
  const descriptions = d3.sort(new Set(counts.map(d => d.description)))
    .map(label => ({ id: label, label, type: 'description' }));
  const chemicalsById = d3.index(chemicals, d => d.id);
  const descriptionsById = d3.index(descriptions, d => d.id);

  // The cleaned CSV already has one row per pair, with distinct respondent counts.
  const edges = d3.sort(counts.map(d => ({
    chemical: chemicalsById.get(d.odor_id),
    description: descriptionsById.get(d.description),
    respondents: Number(d.respondent_count),
  })), d => d.respondents);

  const selected = { chemical: new Set(), description: new Set() };
  let order;
  let draggedNode;
  let dragViewport;
  let dragPointer;
  let scrollFrame;
  let dropMarker;
  const defaultChemicals = ['Rcamph', 'Euca']
    .map(id => chemicalsById.get(id))
    .filter(Boolean);

  const container = d3.select(element).classed('odor-network', true);
  const controls = container.append('div').attr('class', 'odor-network-controls');
  const filterMode = controls.append('label').text('Match nodes ')
    .append('select').on('change', update);
  filterMode.selectAll('option').data(['OR', 'AND']).join('option').text(d => d);
  const visibilityLabel = controls.append('label').attr('class', 'odor-network-visibility');
  const showAllNodes = visibilityLabel.append('input').attr('type', 'checkbox').on('change', update);
  visibilityLabel.append('span').text('Show all nodes');
  controls.append('p')
    .attr('class', 'odor-network-help')
    .text('Selected nodes stay visible, even when they have no matching connections.');
  const status = container.append('p').attr('role', 'status');
  const tooltip = container.append('div')
    .attr('class', 'odor-network-tooltip')
    .attr('aria-hidden', 'true')
    .property('hidden', true);
  const columns = container.append('div').attr('class', 'odor-network-columns');
  const chemicalList = column('Chemicals', 'chemical');
  const edgeLayer = columns.append('svg')
    .attr('class', 'odor-network-edges')
    .attr('role', 'img')
    .attr('aria-label', 'Connections between chemicals and descriptions in view');
  const descriptionList = column('Descriptions', 'description');
  const curve = d3.linkHorizontal();
  let matchingEdges = [];
  let redrawFrame;

  function column(label, type) {
    const section = columns.append('section');
    section.append('h3').text(label);
    const region = section.append('div')
      .attr('class', 'odor-network-scroll')
      .attr('tabindex', 0)
      .attr('role', 'region')
      .attr('aria-label', label)
      .on('scroll', scheduleRedraw)
      .on('dragover', event => {
        if (draggedNode?.type !== type) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        dragViewport = event.currentTarget;
        dragPointer = { x: event.clientX, y: event.clientY };
        markDropTarget();
        if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(autoscroll);
      })
      .on('dragleave', event => {
        const viewport = event.currentTarget;
        if (dragViewport !== viewport || viewport.contains(event.relatedTarget)) return;
        const { left, right, top, bottom } = viewport.getBoundingClientRect();
        if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
          stopAutoscroll();
        }
      })
      .on('drop', event => {
        if (draggedNode?.type !== type) return;
        event.preventDefault();
        const target = findDropTarget(event.currentTarget, event.clientX, event.clientY);
        if (target) moveNode(draggedNode, target.node, target.after);
        stopAutoscroll();
      });
    return region.append('ul');
  }

  function button(label, action) {
    return controls.append('button').attr('type', 'button').text(label).on('click', action);
  }

  const clear = button('Clear selection', () => {
    selected.chemical.clear();
    selected.description.clear();
    update();
  });
  button('Reset', reset);

  function reset() {
    order = { chemical: [...chemicals], description: [...descriptions] };
    selected.chemical = new Set(defaultChemicals);
    selected.description.clear();
    filterMode.property('value', 'OR');
    showAllNodes.property('checked', false);
    update();
    columns.selectAll('.odor-network-scroll').property('scrollTop', 0);
  }

  function toggle(node) {
    const side = selected[node.type];
    if (side.has(node)) side.delete(node);
    else side.add(node);
    update();
  }

  function quantity(count, unit) {
    return `${count.toLocaleString()} ${unit}${count === 1 ? '' : 's'}`;
  }

  function moveNode(node, target, after) {
    const nodes = order[node.type];
    nodes.splice(nodes.indexOf(node), 1);
    nodes.splice(nodes.indexOf(target) + Number(after), 0, node);
    update();
  }

  function findDropTarget(viewport, x, y) {
    const row = document.elementFromPoint(x, y)?.closest('li');
    if (!row || !viewport.contains(row)) return;
    const node = d3.select(row).datum();
    if (node === draggedNode) return;
    const { top, height } = row.getBoundingClientRect();
    return { row, node, after: y >= top + height / 2 };
  }

  function markDropTarget() {
    if (dropMarker) delete dropMarker.dataset.drop;
    const target = findDropTarget(dragViewport, dragPointer.x, dragPointer.y);
    dropMarker = target?.row;
    if (dropMarker) dropMarker.dataset.drop = target.after ? 'after' : 'before';
  }

  function autoscroll() {
    scrollFrame = undefined;
    const { top, bottom } = dragViewport.getBoundingClientRect();
    const edgeZone = Math.min(48, (bottom - top) / 3);
    const fromTop = dragPointer.y - top;
    const fromBottom = bottom - dragPointer.y;
    const speed = Math.max(0, 1 - fromBottom / edgeZone) - Math.max(0, 1 - fromTop / edgeZone);
    if (speed === 0) return;
    const previous = dragViewport.scrollTop;
    dragViewport.scrollTop += Math.sign(speed) * Math.ceil(14 * Math.abs(speed));
    markDropTarget();
    if (dragViewport.scrollTop !== previous) scrollFrame = requestAnimationFrame(autoscroll);
  }

  function stopAutoscroll() {
    if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
    scrollFrame = undefined;
    dragViewport = undefined;
    dragPointer = undefined;
    if (dropMarker) delete dropMarker.dataset.drop;
    dropMarker = undefined;
  }

  function renderNodes(list, nodes, connected) {
    const visibleNodes = showAllNodes.property('checked')
      ? nodes
      : nodes.filter(node =>
          connected.has(node) || selected[node.type].has(node)
        );
    list.selectAll('li').data(visibleNodes, d => d.id).join(enter => {
      const rows = enter.append('li').attr('draggable', 'true')
        .on('dragstart', (event, node) => {
          hideTooltip();
          draggedNode = node;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', node.label);
        })
        .on('dragend', () => {
          draggedNode = undefined;
          stopAutoscroll();
        });
      rows.append('button').attr('type', 'button').attr('class', 'odor-network-node')
        .text(d => d.label)
        .on('pointerenter pointermove', (event, node) => {
          if (node.type !== 'chemical') return;
          const mean = Number.isFinite(node.pleasantMean) ? `${node.pleasantMean.toFixed(1)}/100` : 'unavailable';
          const sd = Number.isFinite(node.pleasantSd) ? node.pleasantSd.toFixed(1) : 'unavailable';
          showLabelTooltip(event, `${node.label} · Average pleasantness ${mean} · Standard deviation ${sd}`);
        })
        .on('pointerleave pointercancel', hideTooltip)
        .on('click', (_, d) => toggle(d))
        .on('keydown', (event, node) => {
          if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const button = event.currentTarget;
          const row = button.parentElement;
          const after = event.key === 'ArrowDown';
          const target = after ? row.nextElementSibling : row.previousElementSibling;
          if (target) {
            moveNode(node, d3.select(target).datum(), after);
            button.focus();
          }
        });
      return rows;
    }).select('button')
      .attr('aria-pressed', d => selected[d.type].has(d));
  }

  function scheduleRedraw() {
    hideTooltip();
    if (redrawFrame === undefined) redrawFrame = requestAnimationFrame(redrawEdges);
  }

  function showTooltip(event, edge) {
    const label = `${edge.chemical.label} → ${edge.description.label} · ${quantity(edge.respondents, 'respondent')}`;
    showLabelTooltip(event, label);
  }

  function showLabelTooltip(event, label) {
    if (tooltip.text() !== label) tooltip.text(label);
    tooltip.property('hidden', false);

    const { offsetWidth, offsetHeight } = tooltip.node();
    const gap = 12;
    const left = Math.min(event.clientX + gap, document.documentElement.clientWidth - offsetWidth - gap);
    const top = event.clientY + gap + offsetHeight <= document.documentElement.clientHeight
      ? event.clientY + gap
      : event.clientY - gap - offsetHeight;
    tooltip.style('left', `${Math.max(gap, left)}px`).style('top', `${Math.max(gap, top)}px`);
  }

  function hideTooltip() {
    tooltip.property('hidden', true);
  }

  function visiblePositions(list, origin) {
    const viewport = list.node().parentElement;
    const top = viewport.getBoundingClientRect().top + viewport.clientTop;
    const bottom = top + viewport.clientHeight;
    const positions = new Map();
    list.selectAll('button').each(function (node) {
      const bounds = this.getBoundingClientRect();
      const center = bounds.top + bounds.height / 2;
      if (center >= top && center < bottom) positions.set(node, center - origin);
    });
    return positions;
  }

  function redrawEdges() {
    redrawFrame = undefined;
    const { top, width } = edgeLayer.node().getBoundingClientRect();
    const left = visiblePositions(chemicalList, top);
    const right = visiblePositions(descriptionList, top);
    const inView = matchingEdges.filter(edge => left.has(edge.chemical) && right.has(edge.description));
    const paths = edgeLayer.selectAll('path')
      .data(inView, d => JSON.stringify([d.chemical.id, d.description.id]))
      .join(enter => enter.append('path')
        .on('pointerenter pointermove', showTooltip)
        .on('pointerleave pointercancel', hideTooltip));
    paths.attr('d', d => curve({
      source: [0, left.get(d.chemical)],
      target: [width, right.get(d.description)],
    }));
  }

  function update() {
    const { chemical, description } = selected;
    const hasSelection = chemical.size > 0 || description.size > 0;
    const candidateEdges = edges.filter(edge =>
      (!chemical.size || chemical.has(edge.chemical))
      && (!description.size || description.has(edge.description))
    );
    let visibleEdges = candidateEdges;
    if (filterMode.property('value') === 'AND' && (chemical.size > 1 || description.size > 1)) {
      // Each pair occurs once, so these counts measure how many selected neighbors each node matches.
      const matchesByDescription = d3.rollup(candidateEdges, group => group.length, edge => edge.description);
      const matchesByChemical = d3.rollup(candidateEdges, group => group.length, edge => edge.chemical);
      visibleEdges = candidateEdges.filter(edge =>
        (!chemical.size || matchesByDescription.get(edge.description) === chemical.size)
        && (!description.size || matchesByChemical.get(edge.chemical) === description.size)
      );
    }
    const connected = new Set();
    for (const edge of visibleEdges) {
      connected.add(edge.chemical);
      connected.add(edge.description);
    }
    renderNodes(chemicalList, order.chemical, connected);
    renderNodes(descriptionList, order.description, connected);

    matchingEdges = visibleEdges;
    edgeLayer.classed('is-filtered', hasSelection);
    scheduleRedraw();
    clear.property('disabled', !hasSelection);
    status.text(`${quantity(chemical.size, 'odor')} selected · ${quantity(description.size, 'description')} selected · ${quantity(visibleEdges.length, 'matching connection')}`);
  }

  reset();
  const resize = new ResizeObserver(scheduleRedraw);
  resize.observe(edgeLayer.node());
}
