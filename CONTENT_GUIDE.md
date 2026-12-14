# 🛸 U.S.S. SIDDHARTH // PUBLISHING GUIDE

This project uses a filesystem-based Markdown workflow compiled by `build.py`.

## 🚀 How to Add New Posts

1. **Navigate to the content folder**: Choose a collection folder (e.g., `content/Design Projects/Interfaces`).
2. **Create a new file**: Name it something like `my-new-project.md`.
3. **Add Frontmatter**: Every file starts with YAML-style metadata:
   ```markdown
   ---
   title: "My Project Title"
   date: 2026-03-10
   summary: "A short blurb for the search index, RSS feed, and OpenGraph cards."
   slug: sign/my-project
   tags: Service Design, Prototyping, Research
   hero: /assets/images/posts/my-project/cover.webp
   ---
   ```
   - `tags` *(optional)*: Comma-separated tags (defaults to the collection name if omitted).
   - `hero` *(optional)*: Custom social preview/thumbnail image path (defaults to the first image in the post, or `/assets/images/dithered-sid.PNG`).
4. **Write your content**: Use standard Markdown below the second `---`.

## 📂 Structure & Organization
* **Collections**: The first folder level becomes the main header in the sidebar.
* **Sub-Collections**: The second folder level becomes the indented category header.
* **Images**: Store post assets inside `assets/images/posts/[post-slug]/` and reference them with root-relative paths:
  `![Caption text](/assets/images/posts/my-post/image.webp)`

## ✍️ Formatting & Media Features
* **Automatic Image Captions & Lightbox**: Every image is rendered inside a `<figure>` with its `alt` text as `<figcaption>`, and clicking any image opens the interactive pan/wheel-zoom inspector.
* **Automatic Diptych Grids**: Placing two or more images on adjacent lines with no intervening text automatically lays them out in a responsive side-by-side grid.
* **Custom Image Attributes**:
  ```markdown
  ![Alt Text](/path/to/image.webp){size=medium layout=right zoomable}
  ```
  - `size`: `small`, `medium`, `large`, `full`
  - `layout`: `left`, `right`, `center`
  - `zoomable`: Adds an explicit `[ + INSPECT HIGH-RES ]` badge.
* **Mermaid.js Diagrams**: Supported via ```` ```mermaid ```` code fences and lazy-loaded only on posts that contain diagrams.

## 🛠️ Build & Deployment
* **Locally**: Run `python build.py` (or `npm run dev`) to regenerate:
  - `assets/js/data.js` (posts + word counts + reading times + tags)
  - `assets/css/bundle.css` (bundled CSS partials from `assets/css/styles.css`)
  - `<slug>/index.html` (pre-rendered HTTP 200 static routes with OpenGraph, Twitter Cards, canonical URLs, JSON-LD, and `<noscript>` article content)
  - `sitemap.xml` & `feed.xml` (RSS 2.0)
* **Live**: Push to `main`. GitHub Actions runs `build.py` and commits updated artifacts automatically.
