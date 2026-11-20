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
    if (next) {
      next.remove();
      page = null;
    }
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

  if (pages.length > 1) {
    let currentIndex = 0;
    const navigation = document.createElement('nav');
    navigation.className = 'article-navigation';
    navigation.setAttribute('aria-label', 'Article pages');
    const previous = createPageButton('previous', 'Previous page', 'ArrowLeft', -1);
    const next = createPageButton('next', 'Next page', 'ArrowRight', 1);
    const position = document.createElement('span');
    position.className = 'article-page-position';
    position.textContent = `Page 1 of ${pages.length}`;
    previous.hidden = true;
    navigation.append(previous, position, next);
    container.append(navigation);

    function createPageButton(direction, label, shortcut, offset) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `article-page-button article-page-button--${direction}`;
      button.textContent = label;
      button.setAttribute('aria-keyshortcuts', shortcut);
      button.addEventListener('click', () => changePage(offset));
      return button;
    }

    function changePage(offset) {
      const destination = pages[currentIndex + offset];
      if (!destination) return false;
      pages[currentIndex].hidden = true;
      currentIndex += offset;
      destination.hidden = false;
      position.textContent = `Page ${currentIndex + 1} of ${pages.length}`;
      previous.hidden = currentIndex === 0;
      next.hidden = currentIndex === pages.length - 1;
      destination.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      renderPage(destination);
      return true;
    }

    document.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.defaultPrevented || event.repeat || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target.isContentEditable || event.target.closest?.('input, select, textarea, .visualization, dialog')) return;

      if (changePage(event.key === 'ArrowLeft' ? -1 : 1)) event.preventDefault();
    });
  }

  if (pages.length) await renderPage(pages[0]);
}

loadArticle().catch(error => {
  console.error(error);
  document.querySelector('#article').textContent = `Could not load article: ${error.message}`;
});
