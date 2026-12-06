// The design picker. TEMPORARY: it is here so the team can try combinations and
// choose one. It is not part of the site. When a combination is chosen, this file,
// the "Design options" part of css/site.css and the option script in index.html's
// <head> are removed, and the chosen values become the only ones.
//
// Each option is a data- attribute on <html>. Choosing one saves it, puts it in the
// address (so a link carries the look) and reloads the page at the same scroll place.
(() => {
  const GROUPS = [
    ['theme', 'Theme', [['classic', 'Classic purple'], ['matte', 'Matte black'], ['royal', 'Royal'], ['paper', 'Paper (light)']]],
    ['element', 'Background element', [['dots', 'Class of 28'], ['layers', 'Five layers'], ['columns', 'Columns'], ['globe', 'Globe (old site)'], ['none', 'None']]],
    ['hero', 'Hero layout', [['center', 'Centred'], ['split', 'Text left'], ['bleed', 'Big type']]],
    ['sections', 'Sections', [['pinned', 'Pinned, change in place'], ['stacked', 'Scroll, alternate sides']]],
    ['panels', 'Product panels', [['lifted', 'Lifted and tilted'], ['framed', 'Window frame'], ['flat', 'Flat']]],
    ['accent', 'Accent', [['gold', 'Gold'], ['violet', 'Violet'], ['mint', 'Mint']]],
    ['corners', 'Corners', [['soft', 'Soft'], ['sharp', 'Sharp'], ['round', 'Round']]],
  ];
  const data = document.documentElement.dataset;
  const chosen = () => GROUPS.map(([key]) => `${key}=${data[key]}`).join(' ');

  const box = document.createElement('aside');
  box.id = 'picker';
  box.setAttribute('aria-label', 'Design picker');
  let closed = false;
  try { closed = (sessionStorage.getItem('fw-picker') || (window.innerWidth <= 900 ? 'closed' : 'open')) === 'closed'; } catch (e) {}
  if (closed) box.className = 'closed';

  const head = document.createElement('header');
  head.append('Design picker');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = closed ? 'Open' : 'Hide';
  toggle.addEventListener('click', () => {
    const now = box.classList.toggle('closed');
    toggle.textContent = now ? 'Open' : 'Hide';
    try { sessionStorage.setItem('fw-picker', now ? 'closed' : 'open'); } catch (e) {}
  });
  head.append(toggle);
  box.append(head);

  for (const [key, title, options] of GROUPS) {
    const set = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    const row = document.createElement('div');
    row.className = 'opts';
    for (const [value, label] of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-pressed', String(data[key] === value));
      button.addEventListener('click', () => {
        data[key] = value;
        const all = {};
        for (const [k] of GROUPS) all[k] = data[k];
        try { localStorage.setItem('fw-design', JSON.stringify(all)); sessionStorage.setItem('fw-scroll', String(window.scrollY)); } catch (e) {}
        location.replace(`${location.pathname}?${new URLSearchParams(all)}`);
      });
      row.append(button);
    }
    set.append(legend, row);
    box.append(set);
  }

  const out = document.createElement('p');
  out.className = 'out';
  out.textContent = chosen();
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy';
  copy.textContent = 'Copy this combination';
  copy.addEventListener('click', () => {
    const done = () => { copy.textContent = 'Copied. Paste it to Claude.'; };
    if (navigator.clipboard) navigator.clipboard.writeText(chosen()).then(done, done); else done();
  });
  box.append(out, copy);
  document.body.append(box);

  // Come back to where the visitor was before the reload.
  try {
    const y = sessionStorage.getItem('fw-scroll');
    if (y !== null) { sessionStorage.removeItem('fw-scroll'); window.scrollTo(0, +y); }
  } catch (e) {}
})();
