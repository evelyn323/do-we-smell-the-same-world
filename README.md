# Interactive Article — GitHub Pages Starter

A static website for Markdown articles with embedded D3 and Vega-Lite visualizations.

## Run locally

From this directory:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000/ . Do not open `index.html` using `file://`, because browser fetch requests may fail.

## Write articles

Edit `articles/main.md`. Insert a visualization with:

```html
<div class="visualization" data-viz="scatterplot"></div>
```

Available examples: `scatterplot` (Vega-Lite) and `bar-chart` (D3).

To add a visualization:
1. Create a module in `js/visualizations/` exporting an async render function that accepts a DOM element.
2. Import it into `js/main.js` and register a name in the `visualizations` object.
3. Insert `<div class="visualization" data-viz="your-name"></div>` into the Markdown.

You can create `articles/second.md` and open `?article=second` to display it.

Edit `articles/methods-data.md` to update the read-only Methods & Data panel shown across the site.

**Security:** Markdown is assumed to be authored by trusted repository contributors. `marked` allows raw HTML and does not sanitize it. If you later accept untrusted Markdown, sanitize rendered HTML before inserting it into the page.

## Publish to GitHub Pages

1. Create a GitHub repository and push these files to the `main` branch.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **main**, folder **/(root)**, then save.
5. The site will be available at `https://YOUR_USERNAME.github.io/YOUR_REPOSITORY/` after deployment.

The site uses relative paths so it works on project-based GitHub Pages URLs.

## Libraries

- [Marked](https://marked.js.org/) — Markdown to HTML
- [D3](https://d3js.org/) — custom visualizations
- [Vega-Lite](https://vega.github.io/vega-lite/) and [Vega-Embed](https://github.com/vega/vega-embed) — declarative interactive charts

No Node installation, bundler, or build step is required. The starter loads libraries from CDNs, so an internet connection is required.
