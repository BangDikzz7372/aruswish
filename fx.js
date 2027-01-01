/* Angka hidup (KPI counter) dan sparkline saldo. Memakai fungsi bantu dari app.js. */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const splashDone = new Promise(r => setTimeout(r, calm ? 0 : 1500));
const shownKpi = new Map(), watched = new WeakMap();

function countUp(el) {
  const job = watched.get(el);
  if (!job) return;
  const { from, to, text, key } = job, start = performance.now();
  const step = now => {
    if (watched.get(el) !== job) return; // sudah diganti render baru
    const t = Math.min(1, (now - start) / 900), v = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
    el.textContent = t === 1 ? text : text.endsWith('%') ? v + '%' : full(v);
    if (t < 1) return requestAnimationFrame(step);
    shownKpi.set(key, to);
    watched.delete(el);
  };
  requestAnimationFrame(step);
}
const seen = 'IntersectionObserver' in window && new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { seen.unobserve(e.target); splashDone.then(() => countUp(e.target)); }
}), { threshold: .6 });

function kpi() {
  if (calm || !seen) return;
  document.querySelectorAll('#saldo,#cards b,#wsum b,#debtsum b').forEach(el => {
    const text = el.textContent, m = text.match(/^(-?)Rp([\d.]+)$/) || text.match(/^(-?)(\d+)%$/);
    const key = el.id || el.parentNode.parentNode.id + ':' + el.previousElementSibling?.textContent;
    watched.delete(el);
    seen.unobserve(el);
    if (!m) return; // nominal disembunyikan atau bukan angka
    const to = Number(m[2].replace(/\./g, '')) * (m[1] ? -1 : 1), from = shownKpi.get(key) || 0;
    if (from === to) return;
    watched.set(el, { from, to, text, key });
    el.textContent = text.endsWith('%') ? from + '%' : full(from);
    seen.observe(el);
  });
}

let points = [], picked = -1;
function spark() {
  const tx = all().filter(isTx), box = $('spark'), now = new Date();
  box.hidden = !tx.length;
  points = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29 + i), k = ymd(d);
    return { d, v: tx.reduce((s, x) => x.date <= k ? s + val(x) : s, initial()) };
  });
  const lo = Math.min(...points.map(p => p.v)), hi = Math.max(...points.map(p => p.v));
  points.forEach((p, i) => { p.x = i / 29 * 100; p.y = hi === lo ? 32 : 58 - (p.v - lo) / (hi - lo) * 52; });
  // kalau nominal disembunyikan, bentuk garisnya tetap tampil tetapi angkanya tidak
  const line = points.map(p => p.x + ',' + p.y).join(' ');
  $('plot').innerHTML = `<svg viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,64 ${line} 100,64" fill="#4de8ff" opacity=".18"/><polyline points="${line}" fill="none" stroke="#4de8ff" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><span class="dot" hidden></span><span class="tip" role="status" hidden></span>`;
  picked = -1;
}

function pick(i) {
  const dot = document.querySelector('#plot .dot'), tip = document.querySelector('#plot .tip');
  if (!dot) return;
  picked = i;
  dot.hidden = tip.hidden = i < 0;
  if (i < 0) return;
  const p = points[i];
  dot.style.left = p.x + '%'; dot.style.top = p.y + 'px';
  tip.textContent = p.d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' · ' + rp(p.v);
  const w = $('plot').clientWidth, half = tip.offsetWidth / 2;
  tip.style.left = Math.max(half, Math.min(w - half, p.x / 100 * w)) + 'px';
}
const at = e => { const r = $('plot').getBoundingClientRect(); pick(Math.max(0, Math.min(29, Math.round((e.clientX - r.left) / r.width * 29)))); };
$('spark').addEventListener('pointerdown', at);
$('spark').addEventListener('pointermove', at);
$('spark').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pick(-1); });
$('spark').addEventListener('keydown', e => {
  const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (move) { e.preventDefault(); pick(Math.max(0, Math.min(29, (picked < 0 ? 29 : picked) + move))); }
  if (e.key === 'Escape') pick(-1);
});
document.addEventListener('pointerdown', e => { if (!e.target.closest('#spark')) pick(-1); });

function renderFx() { spark(); kpi(); }
if (ready) render();
