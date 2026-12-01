# Hemisphere Education: the pitch site

One page that explains what Hemisphere Education is and why it exists. The app itself lives in the `Prototype-V1` repository; this repository is only the public page.

## Looking at it on your own computer

There is nothing to install. From this folder, run:

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173 in a browser.

## What is in here

| File | What it is |
|---|---|
| `index.html` | All of the words and the structure of the page. Edit text here. |
| `css/style.css` | Colours, fonts, layout, and the scroll animations. |
| `js/main.js` | Scroll progress for the pinned sections, the Ask examples, the counters. |
| `js/globe.js` | The 3D globe behind the page. It is drawn in code; there are no images. |
| `assets/` | The logo and the two fonts (Fraunces for headings, Inter for everything else). |
| `.github/workflows/pages.yml` | Publishes the site whenever something is merged into `main`. |

There is no build step and there are no outside libraries. What is in the files is what the browser gets.

## Rules for editing

- Every number, name and grade on the page is made up. Keep it that way: no real students, no real teachers' names, no school email addresses.
- Only describe what the prototype really does. If something is not built yet, say so on the page (see the Attendance card).
- If a visitor has "reduce motion" switched on, the animations switch off and every section shows its finished state. Check that still works after a change: in Chrome, DevTools → Rendering → "Emulate CSS media feature prefers-reduced-motion".
- Check the page at Chromebook size (1366 × 768) and at phone width before merging.

## Publishing

The site is published with GitHub Pages from the `main` branch, at https://hemisphere-education.github.io/Website-Hosting---DO-NOT-EDIT/. This repository is public, so anyone can read these files. The app's code is in a separate, private repository.

## Credits

Fraunces and Inter are open-source fonts under the SIL Open Font License; the licence files sit next to the fonts in `assets/fonts/`.
