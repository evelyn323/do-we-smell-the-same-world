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

  for (const element of container.querySelectorAll('[data-viz]')) {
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

loadArticle().catch(error => {
  console.error(error);
  document.querySelector('#article').textContent = `Could not load article: ${error.message}`;
});
