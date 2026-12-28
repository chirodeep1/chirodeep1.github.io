// Behaviour shared by all pages. Every page still reads normally without it.
{
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Numbers come from site-data.js
  for (const e of $$('[data-m]')) { const v = (window.SITE || {})[e.dataset.m]; if (v !== undefined) e.textContent = typeof v === 'number' ? v.toLocaleString('en-US') : v; }

  // Copy text, with a short message
  const say = text => {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
    document.body.append(t); setTimeout(() => t.remove(), 2600);
  };
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); say(done); }
    catch {
      const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
      const ok = document.execCommand('copy'); a.remove(); say(ok ? done : 'Could not copy. Please select the text instead.');
    }
  };
  for (const b of $$('[data-copy]')) b.addEventListener('click', () => copy(b.dataset.copy, 'Email address copied'));

  // Filters: a form names its list; each entry carries data-<name of the control>
  for (const form of $$('form[data-filter]')) {
    const list = document.querySelector(form.dataset.filter), out = form.querySelector('output');
    const items = $$('[data-i]', list).map(el => ({ el, text: plain((el.closest('[data-sort]')?.dataset.sort || '') + ' ' + el.textContent + ' ' + (el.dataset.k || '')) }));
    const fields = $$('input,select', form), groups = $$('[data-g]', list), asked = new URLSearchParams(location.search);
    for (const f of fields) { const v = asked.get(f.name); if (v !== null && (f.type === 'search' || [...f.options].some(o => o.value === v))) f.value = v; }
    let order = '';
    const run = () => {
      const get = n => form.elements[n]?.value || '', words = plain(get('q')).split(/\s+/).filter(Boolean);
      const picks = fields.filter(f => f.tagName === 'SELECT' && f.name !== 'sort' && f.value);
      let n = 0;
      for (const i of items) { const ok = words.every(w => i.text.includes(w)) && picks.every(p => (i.el.dataset[p.name] || '').split('|').includes(p.value)); i.el.hidden = !ok; n += ok; }
      for (const g of groups) g.hidden = !g.querySelector('[data-i]:not([hidden])');
      if (get('sort') !== order) { order = get('sort'); for (const p of new Set($$('[data-sort]', list).map(g => g.parentNode))) $$(':scope>[data-sort]', p).sort((a, b) => (order ? 1 : -1) * (a.dataset.sort - b.dataset.sort)).forEach(g => p.append(g)); }
      out.textContent = n === items.length ? `${n} ${form.dataset.noun}` : n ? `${n} of ${items.length} ${form.dataset.noun}` : 'Nothing matches. Try fewer words or clear the filters.';
    };
    const keep = () => {
      const q = new URLSearchParams(); for (const f of fields) if (f.value) q.set(f.name, f.value);
      try { history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + (q.size ? '' : location.hash)); } catch { }
    };
    form.addEventListener('input', () => { run(); keep(); });
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('reset', () => setTimeout(() => { run(); keep(); }));
    run();
  }

  // Citations and BibTeX on the publications page
  addEventListener('DOMContentLoaded', () => {
    if (!window.PUBS) return;
    for (const li of $$('#papers [data-i]')) {
      const d = window.PUBS[li.id]; if (!d) continue;
      const p = document.createElement('div'); p.className = 'acts';
      [['Copy citation', 0, 'Citation copied'], ['Copy BibTeX', 1, 'BibTeX copied']].forEach(([t, k, done]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => copy(d[k], done)); p.append(b); });
      li.append(p);
    }
    document.getElementById('bibshown').addEventListener('click', () => {
      const t = $$('#papers [data-i]:not([hidden])').map(li => window.PUBS[li.id][1]);
      if (!t.length) return say('No publications are shown');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t.join('\n\n') + '\n'], { type: 'application/x-bibtex' })); a.download = 'publications.bib'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000); say(`${t.length} references exported`);
    });
  });

  // Site search: the index is fetched only when search is opened
  const opener = document.querySelector('[data-search]');
  if (opener && window.HTMLDialogElement) {
    let box, field, list, note;
    const go = () => {
      const words = plain(field.value).split(/\s+/).filter(Boolean); list.textContent = '';
      if (!window.SEARCH) { note.textContent = 'Loading\u2026'; return; }
      if (!words.length) { note.textContent = 'Search papers, talks, projects, people and pages.'; return; }
      const hits = window.SEARCH.map(e => { const t = plain(e[0]), all = t + ' ' + plain(e[2] + ' ' + e[3]); return { e, s: words.every(w => all.includes(w)) ? words.filter(w => t.includes(w)).length + (e[2] === 'Page' ? 1 : 0) + 1 : 0 }; }).filter(h => h.s).sort((a, b) => b.s - a.s);
      note.textContent = hits.length ? `${hits.length} result${hits.length > 1 ? 's' : ''}${hits.length > 25 ? ', first 25 shown' : ''}` : 'Nothing found. Try another word.';
      for (const { e } of hits.slice(0, 25)) { const li = document.createElement('li'), a = document.createElement('a'), k = document.createElement('span'); a.href = e[1]; a.textContent = e[0]; k.textContent = e[2]; a.append(k); a.addEventListener('click', () => box.close()); li.append(a); list.append(li); }
    };
    opener.addEventListener('click', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault();
      if (!box) {
        box = document.createElement('dialog'); box.className = 'seek'; box.setAttribute('aria-label', 'Search this site');
        box.innerHTML = '<form><input type="search" aria-label="Search this site" autocomplete="off"><button type="button">Close</button></form><p role="status"></p><ul></ul>';
        document.body.append(box); field = box.querySelector('input'); list = box.querySelector('ul'); note = box.querySelector('p');
        field.addEventListener('input', go); box.querySelector('button').addEventListener('click', () => box.close());
        box.querySelector('form').addEventListener('submit', e => { e.preventDefault(); list.querySelector('a')?.click(); });
        box.addEventListener('click', e => { if (e.target === box) box.close(); });
        const s = document.createElement('script'); s.src = 'search-index.js'; s.onload = go; s.onerror = () => { note.textContent = 'Search could not be loaded.'; }; document.head.append(s);
      }
      box.showModal(); field.focus(); go();
    });
  }

  // Enlarge slides and diagrams. Without JavaScript the links simply open the image.
  const zooms = $$('[data-zoom]');
  if (zooms.length && window.HTMLDialogElement) {
    const box = document.createElement('dialog');
    box.innerHTML = '<img alt=""><div><p></p><button data-step="-1">Previous</button><button data-step="1">Next</button><button data-step="0">Close</button></div>';
    document.body.append(box);
    let at = 0;
    const show = n => {
      at = (n + zooms.length) % zooms.length;
      const thumb = zooms[at].querySelector('img'), h = zooms[at].querySelector('h3');
      const text = h ? h.textContent : thumb.alt;
      box.querySelector('img').src = zooms[at].href;
      box.querySelector('img').alt = text;
      box.querySelector('p').textContent = zooms[at].href.includes('research-platform') ? 'Research platform' : text;
    };
    if (zooms.length < 2) box.querySelectorAll('[data-step="1"],[data-step="-1"]').forEach(b => b.hidden = true);
    zooms.forEach((a, n) => a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); show(n); box.showModal();
    }));
    box.addEventListener('click', e => {
      const step = e.target.dataset.step;
      if (e.target === box || step === '0') box.close(); else if (step) show(at + +step);
    });
    box.addEventListener('keydown', e => {
      if (zooms.length > 1 && e.key === 'ArrowRight') show(at + 1);
      if (zooms.length > 1 && e.key === 'ArrowLeft') show(at - 1);
    });
  }

  // Talk photos: a space fills itself when a picture with its name has been uploaded.
  const spaces = document.querySelectorAll('[data-photo]');
  if (spaces.length && window.IntersectionObserver) {
    const watch = new IntersectionObserver(seen => {
      for (const s of seen) if (s.isIntersecting) {
        watch.unobserve(s.target);
        const pic = new Image();
        pic.alt = 'Photograph from this talk';
        pic.onload = () => {
          const link = document.createElement('a');
          link.href = pic.src; link.append(pic); s.target.replaceWith(link);
        };
        pic.src = s.target.dataset.photo + '.jpg';
      }
    }, { rootMargin: '400px' });
    spaces.forEach(s => watch.observe(s));
  }

  // Phone menu.
  const burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', () => {
    const open = burger.closest('.mast').classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
}
