/* Transaksi rutin, grafik tambahan, dan wallpaper. */
const WANT = ['Hiburan', 'Belanja'], NEED = ['Makan', 'Transportasi', 'Tagihan', 'Kebutuhan rutin', 'Pendidikan', 'Kesehatan'];
const FREQ = { monthly: 'Tiap bulan', weekly: 'Tiap minggu' };

function nextDate(date, freq, day) {
  const [y, m, d] = date.split('-').map(Number);
  if (freq === 'weekly') return ymd(new Date(y, m - 1, d + 7));
  // tanggal 31 tetap dianggap akhir bulan pada bulan yang lebih pendek
  return ymd(new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())));
}

let running = false;
async function runDue() {
  if (running || !ready || !store) return;
  const now = ymd(new Date()), due = real().filter(r => r.type === 'rec' && r.active && r.next <= now);
  if (!due.length) return;
  running = true;
  try {
    for (const r of due) {
      let d = r.next;
      for (let i = 0; i < 60 && d <= now; i++, d = nextDate(d, r.freq, r.day)) {
        // id tetap per jadwal dan tanggal, jadi tidak tercatat dua kali
        const id = Date.parse(d + 'T00:00:00Z').toString(36) + 'r' + r.id;
        if (!items[id] && !await put({ id, type: r.dir, amount: r.amount, cat: r.cat, wallet: r.wallet, name: r.name, date: d })) return;
      }
      if (!await put({ ...r, next: d })) return;
    }
  } finally { running = false; }
}

function recForm(x) {
  openForm(x ? 'Edit jadwal rutin' : 'Jadwal rutin baru', field('Nama', 'f-name', `required maxlength="50" placeholder="Uang saku, langganan, dll." value="${esc(x?.name)}"`)
    + cash('Nominal (Rp)', 'f-amt', x?.amount) + select('Jenis', 'f-dir', { out: 'Pengeluaran', in: 'Pemasukan' }, x?.dir) + '<div id="reccat"></div>'
    + select('Dompet', 'f-wallet', wOpts(), x?.wallet) + select('Diulang', 'f-freq', FREQ, x?.freq)
    + field('Tanggal berikutnya', 'f-date', `type="date" required value="${esc(x?.next || ymd(new Date()))}"`), async () => {
    if (!$('f-name').value.trim() || !num('f-amt')) { toast('Isi nama dan nominal'); return false; }
    const next = $('f-date').value;
    return put({ id: x?.id || uid(), type: 'rec', name: $('f-name').value.trim(), amount: num('f-amt'), dir: $('f-dir').value, cat: $('f-cat').value, wallet: $('f-wallet').value, freq: $('f-freq').value, next, day: x && next === x.next ? x.day : +next.slice(8), active: x ? x.active : true });
  });
  const cats = () => $('reccat').innerHTML = select('Kategori', 'f-cat', obj(CATS[$('f-dir').value]), x?.cat);
  $('f-dir').onchange = cats; cats();
}

const hbar = (label, value, max, color) => `<div style="margin-bottom:10px"><div class="row" style="justify-content:space-between"><span>${label}</span><b>${rp(value)}</b></div><div class="bar"><i style="width:${max ? Math.round(value / max * 100) : 0}%;background:${color}"></i></div></div>`;

function renderPlus() {
  $('recs').innerHTML = real().filter(x => x.type === 'rec').sort((a, b) => a.next.localeCompare(b.next)).map(r => `<div class="tx"><div><b>${esc(r.name)}</b><div class="mut">${FREQ[r.freq]} · ${esc(r.cat)} · ${r.active ? 'berikutnya ' + esc(r.next) : 'dijeda'}</div></div><div class="side"><b class="${r.dir === 'in' ? 'in' : 'out'}">${rp(r.amount)}</b><div class="acts">${btn('rec', r.id, 'Edit')}${btn('pause', r.id, r.active ? 'Jeda' : 'Lanjut')}${btn('delx', r.id, 'Hapus')}</div></div></div>`).join('') || '<p class="mut">Belum ada jadwal rutin.</p>';

  const period = $('year').value + '-' + $('month').value, [y, m] = period.split('-').map(Number), last = ymd(new Date(y, m - 2, 1)).slice(0, 7);
  const out = k => all().filter(x => x.type === 'out' && x.date.startsWith(k));
  const a = sum(out(period), 'out'), b = sum(out(last), 'out');
  $('compare').innerHTML = hbar('Bulan dipilih', a, Math.max(a, b), 'var(--out)') + hbar('Bulan sebelumnya', b, Math.max(a, b), 'var(--mut)')
    + `<p class="mut">${!b ? 'Belum ada data bulan sebelumnya untuk dibandingkan.' : a > b ? 'Naik ' + Math.round((a - b) / b * 100) + '%' : 'Turun ' + Math.round((b - a) / b * 100) + '%'}</p>`;
  const part = f => sum(out(period).filter(x => f(x.cat)), 'out');
  const need = part(c => NEED.includes(c)), want = part(c => WANT.includes(c)), other = a - need - want;
  $('needwant').innerHTML = [['Kebutuhan', need, 'var(--acc)'], ['Keinginan', want, '#e0902f'], ['Lainnya', other, 'var(--mut)']].map(r => hbar(`${r[0]} ${a ? Math.round(r[1] / a * 100) : 0}%`, r[1], a, r[2])).join('')
    + '<p class="mut">Keinginan: Hiburan dan Belanja.</p>';
  setTimeout(runDue);
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-new="rec"]')) return ready ? recForm() : toast('Data masih dimuat');
  if (e.target.closest('[data-new="nowall"]')) { try { localStorage.removeItem('di-wallpaper'); } catch {} return wallpaper(); }
  const b = e.target.closest('[data-a]'), x = b && items[b.dataset.id];
  if (!x) return;
  if (b.dataset.a === 'rec') recForm(x);
  if (b.dataset.a === 'pause') put({ ...x, active: !x.active });
});

/* Wallpaper disimpan di HP ini saja (tidak ikut akun). */
function wallpaper() {
  const src = pref('wallpaper'), ok = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src || '');
  document.body.classList.toggle('wall', ok);
  document.body.style.setProperty('--wall', ok ? `url("${src}")` : 'none');
  $('nowall').hidden = !ok;
}
$('wallfile').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const img = await createImageBitmap(file), s = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    localStorage.setItem('di-wallpaper', c.toDataURL('image/jpeg', .72));
    wallpaper(); toast('Wallpaper dipasang');
  } catch { toast('Gambar tidak bisa dipakai. Coba JPG atau PNG yang lain.'); }
  e.target.value = '';
});
wallpaper();
if (ready) render();
