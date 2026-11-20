const trigger = document.querySelector('#open-methods-data');
const panel = document.querySelector('#methods-data');
const closeButton = document.querySelector('#close-methods-data');
const content = document.querySelector('#methods-data-content');

trigger.addEventListener('click', () => panel.showModal());
closeButton.addEventListener('click', () => panel.close());
panel.addEventListener('close', () => trigger.focus());

fetch(new URL('../articles/methods-data.md', import.meta.url)).then(async response => {
  if (!response.ok) throw new Error(`Methods & Data request failed (${response.status})`);
  // Like the article, this Markdown is maintained by trusted repository contributors.
  content.innerHTML = marked.parse(await response.text());
}).catch(error => {
  console.error(error);
  content.textContent = 'Could not load the Methods & Data descriptions.';
});
