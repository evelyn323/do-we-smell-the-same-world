import { renderOdorDescriptionNetwork } from './visualizations/odor-description-network.js';
import { renderScatterplot } from './visualizations/scatterplot.js';
import { renderBarChart } from './visualizations/bar-chart.js';
import { renderOdorRanking } from './visualizations/odor-ranking.js';
import { renderPleasantnessHistograms } from './visualizations/pleasantness-histograms.js';
import { renderOdorDescriptionProfiles } from './visualizations/odor-description-profiles.js';
import { renderOdorPairs } from './visualizations/odor-pairs.js';

const visualizations = {
  scatterplot: renderScatterplot,
  'bar-chart': renderBarChart,
  'odor-ranking': renderOdorRanking,
  'odor-description-network': renderOdorDescriptionNetwork,
  'pleasantness-histograms': renderPleasantnessHistograms,
  'odor-description-profiles': renderOdorDescriptionProfiles,
  'odor-pairs': renderOdorPairs,
};

async function loadArticle() {
  const container = document.querySelector('#article');
  const params = new URLSearchParams(window.location.search);
  const article = params.get('article') || 'main';
  // Restrict article names to prevent loading arbitrary paths.
  if (!/^[a-z0-9-]+$/i.test(article)) throw new Error('Invalid article name');
  const response = await fetch(`./articles/${article}.md`);
  if (!response.ok) throw new Error(`Article not found: ${article}`);
  const markdown = await response.text();
  // Only use trusted, repository-maintained Markdown: marked does not sanitize HTML.
  container.innerHTML = marked.parse(markdown);

  const nodes = Array.from(container.childNodes);
  container.replaceChildren();
  const pages = [];
  let page = null;
  for (const node of nodes) {
    if (!page) {
      if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) continue;
      page = document.createElement('section');
      page.hidden = pages.length > 0;
      page.tabIndex = -1;
      page.setAttribute('aria-label', `Page ${pages.length + 1}`);
      container.append(page);
      pages.push(page);
    }
    page.append(node);
    const next = node.nodeType === Node.ELEMENT_NODE
      ? (node.matches('[data-article-next]') ? node : node.querySelector('[data-article-next]'))
      : null;
    if (next) page = null;
  }

  const initializedPages = new Set();
  async function renderPage(page) {
    if (initializedPages.has(page)) return;
    initializedPages.add(page);
    for (const element of page.querySelectorAll('[data-viz]')) {
      const name = element.dataset.viz;
      const render = visualizations[name];
      if (!render) {
        element.textContent = `Unknown visualization: ${name}`;
        continue;
      }
      try {
        await render(element);
      } catch (error) {
        console.error(`Could not render ${name}`, error);
        element.textContent = `Could not load visualization: ${name}`;
      }
    }
  }

  function showPage(current, destination) {
    current.hidden = true;
    destination.hidden = false;
    destination.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderPage(destination);
  }

  pages.forEach((page, i) => {
    const navigation = document.createElement('nav');
    navigation.className = 'article-navigation';
    navigation.setAttribute('aria-label', 'Article pages');
    if (i > 0) {
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.textContent = 'Previous page';
      previous.addEventListener('click', () => showPage(page, pages[i - 1]));
      navigation.append(previous);
    }
    const next = page.querySelector('[data-article-next]');
    if (next) {
      next.textContent = 'Next page';
      next.removeAttribute('aria-controls');
      next.removeAttribute('aria-expanded');
      if (pages[i + 1]) {
        next.addEventListener('click', () => showPage(page, pages[i + 1]));
        navigation.append(next);
      } else {
        next.remove();
      }
    }
    if (navigation.childElementCount) page.append(navigation);
  });

  if (pages.length) await renderPage(pages[0]);
}

loadArticle().catch(error => {
  console.error(error);
  document.querySelector('#article').textContent = `Could not load article: ${error.message}`;
});
