# CodeSnap v2

> **Code → Beautiful Image** — a static, zero-backend code-to-image generator  
> inspired by [Carbon](https://carbon.now.sh) and [Ray.so](https://ray.so).

---

## Live Demo

Open `v2/index.html` directly in any modern browser — no server required.

For full Share URL functionality (clipboard API requires a secure context), serve over HTTPS or localhost:

```bash
# Option A — Python
python -m http.server 3000

# Option B — Node (npx)
npx serve .

# Option C — VS Code Live Server extension
# Right-click index.html → "Open with Live Server"
```

Then visit `http://localhost:3000/v2/`.

---

## Features

| Feature                 | Details                                                         |
| ----------------------- | --------------------------------------------------------------- |
| **Syntax highlighting** | Prism.js — JavaScript · TypeScript · HTML · CSS · JSON          |
| **4 themes**            | Dark · Midnight · Sunset · Light (each swaps the Prism CSS too) |
| **Font size**           | Slider 12 – 28 px                                               |
| **Padding**             | Slider 16 – 80 px                                               |
| **Copy Code**           | Clipboard API                                                   |
| **Copy Image**          | PNG blob → Clipboard API                                        |
| **Download PNG**        | `html-to-image` → `<a>` download, 2× pixel ratio                |
| **Share URL**           | Full state Base64-encoded into `?snap=` query param             |
| **Viewer mode**         | Clean read-only page when `?snap=` is present                   |
| **Draft persistence**   | `localStorage` — survives page reload                           |
| **Tab key**             | Inserts two spaces in the editor                                |
| **Responsive**          | Mobile-friendly down to 360 px wide                             |

---

## Project Structure

```
v2/
├── index.html   # Markup — editor mode + viewer mode
├── styles.css   # All styles — glassmorphism, themes, responsive
├── app.js       # All logic — state, render, export, share
└── README.md    # This file
```

No `node_modules`, no build step, no framework.

---

## CDN Libraries

```html
<!-- Prism.js 1.29.0 -->
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css"
/>
<script src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/prism.min.js"></script>

<!-- html-to-image 1.11.11 -->
<script src="https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.min.js"></script>
```

All fonts load from Google Fonts CDN (Inter + JetBrains Mono).

---

## Share URL Format

```
https://yourdomain.com/v2/?snap=<BASE64>
```

`<BASE64>` is URL-safe Base64 (RFC 4648 §5) encoding of:

```json
{
  "code": "...",
  "language": "javascript",
  "fontSize": 16,
  "padding": 32,
  "theme": "dark"
}
```

No server, no database — the entire state lives in the URL.

---

## Deployment

The app is a static bundle with zero dependencies to install.

### AWS S3 + CloudFront

1. Upload `v2/` contents to an S3 bucket with static website hosting enabled.
2. Set `index.html` as the index document.
3. Optionally front with CloudFront for HTTPS (required for Clipboard API).

### Netlify

Drop the `v2/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop) — done.

### GitHub Pages

Push to a `gh-pages` branch or configure Pages in repo settings.  
All files are served as-is; no `_redirects` needed.

### Vercel

```bash
vercel --cwd v2
```

---

## Browser Support

Works in all modern browsers (Chrome 89+, Firefox 90+, Safari 15+, Edge 89+).

- **Clipboard API** (`copyImage`, `shareSnap`) requires HTTPS or `localhost`.
- **`ClipboardItem`** (copy image) requires Chrome/Edge 97+ or Safari 15.4+.  
  On unsupported browsers `copyImage` shows a toast and the user can use  
  **Download PNG** instead.

---

## Functions Reference

| Function                | Description                                         |
| ----------------------- | --------------------------------------------------- |
| `renderPreview()`       | Sync state → snap card + run Prism highlight        |
| `syncFromControls()`    | Read controls → state → renderPreview → saveDraft   |
| `copyCode()`            | Write `state.code` to system clipboard              |
| `copyImage()`           | Export snap card as PNG blob → system clipboard     |
| `downloadImage()`       | Export snap card as PNG file download               |
| `shareSnap()`           | Encode state → URL → copy to clipboard              |
| `openShareMode()`       | Detect `?snap=`, decode, render viewer, return bool |
| `goEditor()`            | Navigate to page without `?snap=`                   |
| `copySharedCode()`      | Viewer: copy decoded code                           |
| `downloadSharedImage()` | Viewer: download shared snap as PNG                 |

---

## License

MIT — free to use, modify, and deploy.
