/* Daftar belanja, utang/patungan, dan berbagi. Memakai fungsi bantu dari app.js. */
const full = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const done = x => !!(x.txId && items[x.txId]); // kalau transaksinya dihapus, barang jadi belum dicatat lagi
const dateId = d => new Date(d + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const ofType = t => real().filter(x => x.type === t).sort((a, b) => a.id.localeCompare(b.id));

function renderExtra() {
  const shop = ofType('shop'), open = shop.filter(x => !done(x));
  $('shoplist').innerHTML = shop.map(x => done(x)
    ? `<div class="tx"><div><s>${esc(x.name)}</s><div class="mut">Sudah dicatat sebagai pengeluaran</div></div><div class="acts">${btn('delx', x.id, 'Hapus')}</div></div>`
    : `<div class="tx"><label class="check"><input type="checkbox" data-check="${esc(x.id)}" ${x.checked ? 'checked' : ''}><span>${esc(x.name)}<br><span class="mut">${rp(x.price)}</span></span></label><div class="acts">${btn('shop', x.id, 'Edit')}${btn('delx', x.id, 'Hapus')}</div></div>`
  ).join('') || '<p class="mut">Daftar masih kosong.</p>';
  $('shopsum').textContent = `Perkiraan belanja ${rp(open.reduce((s, x) => s + x.price, 0))} · dicentang ${rp(open.filter(x => x.checked).reduce((s, x) => s + x.price, 0))}`;

  const debts = ofType('debt').sort((a, b) => !!a.paid - !!b.paid);
  const total = d => rp(debts.filter(x => !x.paid && x.dir === d).reduce((s, x) => s + x.amount, 0));
  cardList($('debtsum'), [['Orang berutang ke saya', total('piutang'), 'in'], ['Utang saya', total('utang'), 'out']]);
  $('debts').innerHTML = debts.map(x => `<div class="tx"><div><b>${esc(x.name)}</b><div class="mut">${x.dir === 'utang' ? 'Saya berutang' : 'Berutang ke saya'}${x.note ? ' · ' + esc(x.note) : ''}${x.due ? ' · tempo ' + dateId(x.due) : ''}</div><div class="mut">${x.paid ? 'Lunas' : 'Belum lunas'}</div></div>
    <div class="side"><b class="${x.dir === 'utang' ? 'out' : 'in'}">${rp(x.amount)}</b><div class="acts">${btn('paid', x.id, x.paid ? 'Batal lunas' : 'Lunas')}${btn('sharedebt', x.id, 'Bagikan')}${btn('delx', x.id, 'Hapus')}</div></div></div>`).join('') || '<p class="mut">Belum ada catatan.</p>';
}

function shopForm(x) {
  openForm(x ? 'Edit barang belanja' : 'Tambah ke daftar belanja', field('Nama barang', 'f-name', `required maxlength="50" value="${esc(x?.name)}"`) + cash('Perkiraan harga (Rp)', 'f-price', x?.price), async () => {
    if (!$('f-name').value.trim() || !num('f-price')) { toast('Isi nama dan harga'); return false; }
    return put({ checked: false, ...x, id: x?.id || uid(), type: 'shop', name: $('f-name').value.trim(), price: num('f-price') });
  });
}
function shopConvert() {
  const list = ofType('shop').filter(x => x.checked && !done(x));
  if (!list.length) return toast('Centang dulu barang yang sudah dibeli');
  openForm(`Catat ${list.length} barang`, `<p>Total ${rp(list.reduce((s, x) => s + x.price, 0))} dicatat sebagai pengeluaran hari ini.</p>` + select('Kategori', 'f-cat', obj(CATS.out), 'Belanja') + select('Bayar dari', 'f-from', wOpts()), async () => {
    for (const x of list) {
      const t = { id: uid(), type: 'out', amount: x.price, cat: $('f-cat').value, name: x.name, date: ymd(new Date()), wallet: $('f-from').value };
      if (!await put(t) || !await put({ ...x, checked: false, txId: t.id })) return false;
    }
  });
}
function debtForm() {
  openForm('Utang atau piutang', field('Nama orang', 'f-name', 'required maxlength="30"') + select('Arah', 'f-dir', { piutang: 'Dia berutang ke saya', utang: 'Saya berutang ke dia' }) + cash('Nominal (Rp)', 'f-amt') + field('Keterangan', 'f-note', 'maxlength="60"') + field('Jatuh tempo (boleh kosong)', 'f-due', 'type="date"'), async () => {
    if (!$('f-name').value.trim() || !num('f-amt')) { toast('Isi nama dan nominal'); return false; }
    return put({ id: uid(), type: 'debt', name: $('f-name').value.trim(), dir: $('f-dir').value, amount: num('f-amt'), note: $('f-note').value.trim(), due: $('f-due').value, paid: false });
  });
}
function splitForm() {
  openForm('Bagi tagihan', cash('Total tagihan (Rp)', 'f-amt') + field('Nama teman, pisahkan dengan koma', 'f-names', 'required placeholder="Andi, Budi"') + select('Saya ikut bayar bagian?', 'f-me', { ya: 'Ya, dibagi dengan saya', tidak: 'Tidak, hanya teman' }) + field('Keterangan', 'f-note', 'maxlength="60"'), async () => {
    const names = $('f-names').value.split(',').map(s => s.trim().slice(0, 30)).filter(Boolean);
    const share = Math.ceil(num('f-amt') / (names.length + ($('f-me').value === 'ya' ? 1 : 0)));
    if (!names.length || !num('f-amt')) { toast('Isi total dan nama teman'); return false; }
    for (const name of names) if (!await put({ id: uid(), type: 'debt', name, dir: 'piutang', amount: share, note: $('f-note').value.trim() || 'Patungan', due: '', paid: false })) return false;
  });
}

/* Berbagi: selalu lewat pratinjau, teksnya bisa diubah dulu. */
function share(make, options = []) {
  $('shareopts').innerHTML = options.map(o => `<label class="check"><input type="checkbox" id="${o.id}" ${o.on ? 'checked' : ''}><span>${o.label}</span></label>`).join('');
  const update = () => { $('sharetext').value = make(Object.fromEntries(options.map(o => [o.id, $(o.id).checked]))); link(); };
  $('shareopts').onchange = update; update(); $('share').showModal();
}
const link = () => $('wa').href = 'https://wa.me/?text=' + encodeURIComponent($('sharetext').value);
const shareWish = x => share(o => [`Wishlist saya: ${x.name}`,
  o.hide ? `Sudah terkumpul ${progress(x)}%` : `Harga ${full(x.price)}, terkumpul ${full(x.bought ? x.price : x.saved || 0)} (${progress(x)}%)`,
  o.withnote && x.note ? x.note : ''].filter(Boolean).join('\n'),
  [{ id: 'hide', label: 'Sembunyikan nominal, tampilkan persentase saja', on: true }, { id: 'withnote', label: 'Sertakan catatan', on: false }]);
const shareShop = () => share(() => {
  const l = ofType('shop').filter(x => !done(x));
  return ['Daftar belanja:', ...l.map(x => `${x.checked ? '✅' : '⬜'} ${x.name} - ${full(x.price)}`), `Total ${full(l.reduce((s, x) => s + x.price, 0))}`].join('\n');
});
const shareDebt = x => share(() => `Halo ${x.name}, catatan ${x.note || (x.dir === 'utang' ? 'utang saya' : 'utang')}: ${full(x.amount)}${x.dir === 'utang' ? ' (saya yang akan bayar)' : ''}${x.due ? ', jatuh tempo ' + dateId(x.due) : ''}. ${x.paid ? 'Sudah lunas, terima kasih!' : 'Terima kasih!'}`);

document.addEventListener('click', e => {
  const s = e.target.closest('[data-sub]');
  if (s) {
    const page = s.closest('section');
    page.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('pri', b === s));
    page.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== s.dataset.sub);
    return;
  }
  const b = e.target.closest('[data-x]');
  if (b) {
    const k = b.dataset.x;
    if (k === 'close') return $('share').close();
    if (k === 'copy') return navigator.clipboard.writeText($('sharetext').value).then(() => toast('Teks disalin'), () => { $('sharetext').select(); toast('Salin manual teks yang terpilih'); });
    if (k === 'native') return navigator.share({ text: $('sharetext').value }).catch(() => {});
    if (k === 'calc') {
      const v = hitung(expr);
      if (Number.isNaN(v)) return toast('Hitungan belum lengkap');
      return share(() => `Hasil hitungan: ${pretty(expr)} = ${v.toLocaleString('id-ID')}`);
    }
    if (!ready) return toast('Data masih dimuat');
    if (k === 'shop') shopForm();
    if (k === 'convert') shopConvert();
    if (k === 'shareshop') shareShop();
    if (k === 'debt') debtForm();
    if (k === 'split') splitForm();
    return;
  }
  const a = e.target.closest('[data-a]');
  if (!a) return;
  const id = a.dataset.id, x = items[id] || all().find(i => i.id === id);
  if (a.dataset.a === 'sharewish' && x) shareWish(x);
  if (!x) return;
  if (a.dataset.a === 'sharedebt') shareDebt(x);
  if (a.dataset.a === 'shop') shopForm(x);
  if (a.dataset.a === 'paid') put({ ...x, paid: !x.paid });
  if (a.dataset.a === 'delx') { if (a.dataset.sure) del(x.id); else { a.dataset.sure = 1; a.textContent = 'Yakin?'; } }
});
document.addEventListener('change', e => { const id = e.target.dataset?.check; if (id && items[id]) put({ ...items[id], checked: e.target.checked }); });
$('sharetext').addEventListener('input', link);
if (navigator.share && !window.claude) $('native').hidden = false;
