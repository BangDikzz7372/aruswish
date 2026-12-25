/* Kalkulator. hitung() tanpa eval: × dan ÷ didahulukan; "a + 10%" berarti a ditambah 10% dari a. */
function hitung(expr) {
  const t = expr.match(/\d+(?:,\d*)?|[+\-×÷%]/g) || [];
  let i = 0;
  const factor = () => {
    let neg = 1; while (t[i] === '-') { neg = -neg; i++; }
    if (!/^\d/.test(t[i] || '')) return NaN;
    return neg * parseFloat(t[i++].replace(',', '.'));
  };
  const term = () => {
    let v = factor(), pct = false;
    if (t[i] === '%') { i++; v /= 100; pct = true; }
    while (t[i] === '×' || t[i] === '÷') {
      const op = t[i++]; let w = factor();
      if (t[i] === '%') { i++; w /= 100; }
      v = op === '×' ? v * w : v / w; pct = false;
    }
    return { v, pct };
  };
  let total = term().v;
  while (t[i] === '+' || t[i] === '-') {
    const s = t[i++] === '+' ? 1 : -1, r = term();
    total += s * (r.pct ? total * r.v : r.v);
  }
  return i === t.length && Number.isFinite(total) ? total : NaN;
}
if (typeof module !== 'undefined') module.exports = hitung;
