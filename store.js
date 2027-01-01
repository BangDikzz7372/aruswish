/* Penyimpanan. Semua baca/tulis data lewat sini.
   Tiga mode: akun Claude (saat dibuka di Claude), browser ini, atau akun Google (Firebase, setelah firebase-config.js diisi). */
const KEY = 'dompet-impian';
const FB = 'https://www.gstatic.com/firebasejs/13.5.0/';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const smallImage = async c => c.toDataURL('image/jpeg', .7);

function localAdapter(onData) {
  let items = readLocal();
  const save = () => localStorage.setItem(KEY, JSON.stringify(items));
  onData({ ...items });
  return {
    kind: 'local',
    async put(x) { const old = items[x.id]; items[x.id] = x; try { save(); } catch (e) { if (old) items[x.id] = old; else delete items[x.id]; throw e; } },
    async remove(id) { delete items[id]; save(); },
    upload: smallImage
  };
}

async function claudeStore(onData, onError) {
  const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => claude.use(n)));
  const id = db && user ? await user.id() : null;
  if (!id) return localAdapter(onData);
  const col = db.collection('data/users/' + id);
  const timer = setTimeout(() => onError('Data belum termuat. Periksa koneksi.'), 10000);
  col.onSnapshot(s => {
    if (!s.docs.length && s.metadata?.fromCache) return;
    clearTimeout(timer);
    onData(Object.fromEntries(s.docs.map(d => [d.id, { ...d.data() }])));
  }, () => onError('Gagal memuat data.'));
  return {
    kind: 'akun',
    put: x => col.doc(x.id).set(x),
    remove: i => col.doc(i).delete(),
    async upload(c) {
      if (!assets) throw new Error('unggah tidak tersedia');
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
      return (await assets.upload(blob)).url;
    }
  };
}

async function googleStore(config, onData, onError) {
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(FB + 'firebase-' + n + '.js')));
  const app = A.initializeApp(config), auth = U.getAuth(app);
  const db = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache() });
  let current, stop;
  const store = {
    canLogin: true,
    get kind() { return current?.kind; },
    get user() { return auth.currentUser; },
    put: x => current.put(x),
    remove: id => current.remove(id),
    upload: c => current.upload(c),
    login: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
    async logout() {
      // hapus salinan data akun dari perangkat ini sebelum keluar
      stop?.(); await U.signOut(auth); await F.terminate(db);
      await F.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    localCount: () => Object.keys(readLocal()).length,
    async uploadLocal() { for (const x of Object.values(readLocal())) await current.put(x); }
  };
  U.onAuthStateChanged(auth, user => {
    stop?.();
    if (!user) { current = localAdapter(onData); return; }
    const col = F.collection(db, 'users', user.uid, 'items');
    // Firestore menyimpan dulu di perangkat lalu mengirim saat online, jadi tidak ditunggu
    const later = p => { p.catch(() => onError('Gagal sinkron ke akun. Periksa aturan database.')); return Promise.resolve(); };
    current = { kind: 'google', put: x => later(F.setDoc(F.doc(col, x.id), x)), remove: id => later(F.deleteDoc(F.doc(col, id))), upload: smallImage };
    onData({});
    stop = F.onSnapshot(col, s => onData(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))), () => onError('Gagal memuat data akun.'));
  });
  return store;
}

async function createStore(onData, onError) {
  if (window.claude?.use) return claudeStore(onData, onError);
  if (window.AndroidApp) return localAdapter(onData); // APK: data di HP, tanpa login web
  if (!window.FIREBASE_CONFIG) return localAdapter(onData);
  try { return await googleStore(window.FIREBASE_CONFIG, onData, onError); }
  catch { onError('Login Google belum bisa dimuat. Data disimpan di browser ini.'); return localAdapter(onData); }
}
