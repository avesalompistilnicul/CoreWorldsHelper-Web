// Rulebook viewer: opens the bundled PDF at the referenced page and highlights the exact quote.
// Quote matching ignores whitespace, line breaks, hyphens, letter case and curly quotes (as on iOS).
import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
import { RULEBOOKS } from './data/model.js';
import { openModal, esc, icon } from './ui.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
const docs = new Map();
const textCache = new Map();

export function loadDoc(book) {
  if (!docs.has(book)) docs.set(book, pdfjs.getDocument({ url: RULEBOOKS[book].file, disableRange: true, disableStream: true }).promise);
  return docs.get(book);
}

export function fold(s) {
  const out = [];
  for (const ch of s) {
    if (/\s/.test(ch)) continue;
    let c = ch;
    if ('’‘`´'.includes(ch)) c = "'";
    else if ('“”„″'.includes(ch)) c = '"';
    else if ('-–—‐‑­'.includes(ch)) continue;
    for (const x of c.normalize('NFKC').toLowerCase()) if (!/\s/.test(x)) out.push(x);
  }
  return out.join('');
}

async function pageText(doc, book, i) {
  const k = `${book}.${i}`;
  if (!textCache.has(k)) textCache.set(k, (await doc.getPage(i)).getTextContent().then((tc) => tc.items.filter((it) => 'str' in it)));
  return textCache.get(k);
}

/// Finds the quote. Returns { page, items: [{ item, from, to }] } or null.
export async function locate(doc, book, quote, preferred) {
  const needle = fold(quote);
  if (!needle) return null;
  const order = [preferred, ...Array.from({ length: doc.numPages }, (_, i) => i + 1).filter((p) => p !== preferred)];
  for (const p of order) {
    const items = await pageText(doc, book, p);
    let hay = '';
    const map = [];
    items.forEach((it, ii) => {
      let ci = 0;
      for (const ch of it.str) {
        const f = fold(ch);
        for (const x of f) { hay += x; map.push([ii, ci]); }
        ci += ch.length;
      }
    });
    const at = hay.indexOf(needle);
    if (at < 0) continue;
    const spans = new Map();
    for (let k = at; k < at + needle.length; k++) {
      const [ii, ci] = map[k];
      const s = spans.get(ii) || { item: items[ii], from: ci, to: ci };
      s.from = Math.min(s.from, ci); s.to = Math.max(s.to, ci + 1);
      spans.set(ii, s);
    }
    return { page: p, spans: [...spans.values()] };
  }
  return null;
}

export function showRulebook(ref) {
  const book = RULEBOOKS[ref.book];
  let cancelled = false;
  let scale = 1;
  openModal({
    title: book.title, cls: 'full wide',
    left: `<div class="zoombar"><button class="tb-btn" data-z="-" aria-label="Zoom out">−</button><button class="tb-btn" data-z="+" aria-label="Zoom in">+</button></div>`,
    body: '',
    onMount: async (modal, m) => {
      m.onClose = () => { cancelled = true; };
      const body = modal.querySelector('.modal-body');
      body.style.padding = '0';
      body.style.display = 'flex'; body.style.flexDirection = 'column';
      body.innerHTML = `<div class="banner" id="rb-banner">${icon('magnifyingglass')}<span>Looking for the source text…</span></div><div class="pdfpages" id="rb-pages"></div>`;
      const banner = body.querySelector('#rb-banner'), wrap = body.querySelector('#rb-pages');
      const setBanner = (ic, color, text) => { banner.innerHTML = `<span style="color:${color}">${icon(ic)}</span><span>${esc(text)}</span>`; };
      let doc;
      try { doc = await loadDoc(ref.book); } catch (e) {
        setBanner('xmark.octagon.fill', 'var(--exp)', 'Could not open the rulebook PDF.'); return;
      }
      if (cancelled) return;
      const preferred = Math.max(1, Math.min(doc.numPages, ref.page));
      const found = await locate(doc, ref.book, ref.quote, preferred);
      if (cancelled) return;
      if (found) setBanner('checkmark.seal.fill', 'var(--std)', `Source text highlighted on page ${found.page}` + (found.page === ref.page ? '' : ` (expected page ${ref.page})`));
      else setBanner('exclamationmark.triangle.fill', 'var(--exp)', `Source text NOT found. Opened page ${ref.page}. Expected: “${ref.quote}”`);
      const target = found ? found.page : preferred;

      // One placeholder per page; pages render when they scroll into view.
      const first = await doc.getPage(1);
      const base = first.getViewport({ scale: 1 });
      const pages = [];
      const rendered = new Map();
      const width = () => Math.min(wrap.clientWidth - 20, 1000) * scale;
      for (let i = 1; i <= doc.numPages; i++) {
        const d = document.createElement('div');
        d.className = 'pdfpage'; d.dataset.page = i;
        d.innerHTML = `<span class="pnum">${i}</span>`;
        wrap.appendChild(d); pages.push(d);
      }
      const size = () => pages.forEach((d) => { d.style.width = width() + 'px'; d.style.height = (width() * base.height / base.width) + 'px'; });
      size();

      async function render(d) {
        const i = +d.dataset.page;
        const key = `${i}@${scale}`;
        if (rendered.get(i) === key) return;
        rendered.set(i, key);
        const page = await doc.getPage(i);
        const vp1 = page.getViewport({ scale: 1 });
        const s = width() / vp1.width;
        const vp = page.getViewport({ scale: s * (window.devicePixelRatio || 1) });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        if (cancelled || rendered.get(i) !== key) return;
        d.querySelectorAll('canvas,.hl').forEach((x) => x.remove());
        d.prepend(canvas);
        d.style.height = 'auto';
        if (found && found.page === i) {
          const view = page.getViewport({ scale: s });
          for (const sp of found.spans) {
            const it = sp.item, len = Math.max(it.str.length, 1);
            const tx = pdfjs.Util.transform(view.transform, it.transform);
            const fh = Math.hypot(tx[2], tx[3]);
            const w = it.width * s;
            const hl = document.createElement('div');
            hl.className = 'hl';
            hl.style.left = (tx[4] + w * sp.from / len - 1) + 'px';
            hl.style.top = (tx[5] - fh) + 'px';
            hl.style.width = (w * (sp.to - sp.from) / len + 2) + 'px';
            hl.style.height = (fh * 1.2) + 'px';
            d.appendChild(hl);
          }
        }
      }
      const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && render(e.target)), { root: wrap, rootMargin: '600px' });
      pages.forEach((d) => io.observe(d));
      const scrollToTarget = () => {
        const d = pages[target - 1];
        const hl = d.querySelector('.hl');
        wrap.scrollTop = d.offsetTop - wrap.offsetTop + (hl ? Math.max(0, hl.offsetTop - 120) : 0);
      };
      await render(pages[target - 1]);
      scrollToTarget();
      modal.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', async () => {
        scale = Math.min(3, Math.max(0.6, scale * (b.dataset.z === '+' ? 1.25 : 0.8)));
        const cur = pages.find((d) => d.offsetTop - wrap.offsetTop + d.offsetHeight > wrap.scrollTop) || pages[target - 1];
        size();
        await render(cur);
        wrap.scrollTop = cur.offsetTop - wrap.offsetTop;
        pages.forEach((d) => { io.unobserve(d); io.observe(d); });
      }));
    },
  });
}
