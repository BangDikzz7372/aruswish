const $=s=>document.getElementById(s);
let masked=false;
const rp=n=>masked?'Rp ••••••':(n<0?'-':'')+'Rp'+Math.abs(Math.round(n)).toLocaleString('id-ID');
const short=n=>masked?'•••':Math.abs(n)>=1e6?(n/1e6).toFixed(1).replace('.0','')+'jt':Math.round(n/1e3)+'rb';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ago=(m,day)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-m);d.setDate(m?day:1);return ymd(d)};
const SAMPLE=[];[5,4,3,2,1,0].forEach((m,i)=>{SAMPLE.push({id:'s'+m,type:'in',amount:4000000,cat:'Gaji',name:'Gaji bulanan',date:ago(m,1)},
{id:'a'+m,type:'out',amount:1100000+i*60000,cat:'Makan',name:'Makan',date:ago(m,5)},{id:'b'+m,type:'out',amount:450000,cat:'Transportasi',name:'Bensin',date:ago(m,9)},{id:'c'+m,type:'out',amount:300000+(i%3)*150000,cat:'Hiburan',name:'Jalan-jalan',date:ago(m,15)})});
SAMPLE.push({id:'w1',type:'wish',name:'Laptop',price:8500000,saved:3500000},{id:'w2',type:'wish',name:'Sepatu lari',price:900000,saved:700000});
const CATS={out:['Makan','Transportasi','Belanja','Tagihan','Kebutuhan rutin','Hiburan','Pendidikan','Kesehatan','Lainnya'],in:['Gaji','Bonus','Usaha','Hadiah','Tabungan awal','Lainnya']};
const COL=['#ff4fc8','#22c5e8','#8b5cf6','#ffb347','#3b82f6','#2dd4a8','#f76e8e','#c084fc','#9a8fb5'];
const PRIO={wajib:'Wajib',butuh:'Butuh',ingin:'Ingin'},STAT={menunggu:'Menunggu',ditabung:'Sedang ditabung',dibeli:'Sudah dibeli'};
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('di-'+k);localStorage.setItem('di-'+k,v)}catch{return null}};
const status=x=>x.bought?'dibeli':x.status==='ditabung'||x.saved>0?'ditabung':'menunggu';
let items={},store=null,ready=false,showSample=pref('sample')!=='0';
const real=()=>Object.values(items),sample=()=>ready&&showSample&&!real().length,all=()=>sample()?SAMPLE:real();
const today=new Date();
masked=pref('mask')==='1';
let pace=0;
// rata-rata sisa uang per bulan: 3 bulan penuh terakhir yang ada datanya, kalau belum ada pakai bulan ini
function monthlyPace(tx){
 const net=b=>{const k=ymd(new Date(today.getFullYear(),today.getMonth()-b,1)).slice(0,7),l=tx.filter(x=>x.date.startsWith(k));return l.length?sum(l,'in')-sum(l,'out'):null};
 const past=[1,2,3].map(net).filter(v=>v!==null);
 return past.length?past.reduce((s,v)=>s+v,0)/past.length:net(0)||0;
}
$('month').innerHTML=Array.from({length:12},(_,i)=>`<option value="${pad(i+1)}">${new Date(2000,i,1).toLocaleString('id-ID',{month:'long'})}</option>`).join('');
$('month').value=pad(today.getMonth()+1);
function years(){const cur=+$('year').value||today.getFullYear();const s=new Set([today.getFullYear(),cur,...all().filter(x=>x.date).map(x=>+x.date.slice(0,4))]);$('year').innerHTML=[...s].sort().map(y=>`<option>${y}</option>`).join('');$('year').value=cur}

function toast(t){const e=$('toast');(document.querySelector('dialog[open]')||document.body).append(e);e.textContent=t;e.style.display='block';clearTimeout(e.t);e.t=setTimeout(()=>e.style.display='none',3500)}
async function put(x){const old=items[x.id];items[x.id]=x;render();try{await store.put(x);return true}catch{if(old)items[x.id]=old;else delete items[x.id];render();toast('Gagal menyimpan, coba lagi');return false}}
async function del(id){const old=items[id];delete items[id];render();try{await store.remove(id)}catch{items[id]=old;render();toast('Gagal menghapus')}}

const val=x=>x.type==='in'?+x.amount:x.type==='out'?-x.amount:0,isTx=x=>['in','out','transfer'].includes(x.type);
const KIND={cash:'Tunai',bank:'Rekening bank',ewallet:'Dompet digital'};
// "utama" selalu ada; transaksi lama tanpa dompet dianggap miliknya
function wallets(){const l=all().filter(x=>x.type==='wallet');if(!l.some(w=>w.id==='utama'))l.unshift({id:'utama',type:'wallet',name:'Dompet Utama',kind:'cash',initial:0});return l.sort((a,b)=>(b.id==='utama')-(a.id==='utama')||a.name.localeCompare(b.name))}
const wOf=x=>x.wallet||'utama',wName=id=>wallets().find(w=>w.id===id)?.name||'Dompet terhapus',wOpts=()=>Object.fromEntries(wallets().map(w=>[w.id,w.name]));
const balance=(w,tx)=>tx.reduce((s,x)=>s+(wOf(x)===w.id?(x.type==='in'?+x.amount:-x.amount):0)+(x.type==='transfer'&&x.to===w.id?+x.amount:0),+w.initial||0);
sum=(l,t)=>l.filter(x=>x.type===t).reduce((s,x)=>s+ +x.amount,0);
const btn=(a,id,label,extra='')=>`<button data-a="${a}" data-id="${esc(id)}" ${extra}>${label}</button>`;
const txRow=(x,actions)=>{const tr=x.type==='transfer';return `<div class="tx"><div><b>${esc(x.name||x.cat)}</b><div class="mut">${esc(x.date)} · ${tr?esc(wName(wOf(x))+' → '+wName(x.to)):esc(x.cat+' · '+wName(wOf(x)))}</div></div><div class="side"><b class="${tr?'':x.type==='in'?'in':'out'}">${tr?'⇄ ':x.type==='in'?'+':'-'}${rp(x.amount)}</b>${actions?'<div class="acts">'+btn('tx',x.id,'Edit')+btn('del',x.id,'Hapus')+'</div>':''}</div></div>`};
const waiting=x=>!x.bought&&x.cooldownUntil>Date.now();
const waitText=x=>{const h=Math.ceil((x.cooldownUntil-Date.now())/36e5);return h>24?Math.ceil(h/24)+' hari lagi':h+' jam lagi'};
const progress=x=>x.bought?100:Math.min(100,Math.round((x.saved||0)/x.price*100));
const cardList=(el,list)=>el.innerHTML=list.map(s=>`<div class="card">${s[0]}<b class="${s[2]||''}">${s[1]}</b></div>`).join('');

const initial=()=>wallets().reduce((s,w)=>s+(+w.initial||0),0);
function charts(tx,period){
 const [py,pm]=period.split('-').map(Number);
 const months=[5,4,3,2,1,0].map(b=>{const d=new Date(py,pm-1-b,1),k=ymd(d).slice(0,7),l=tx.filter(x=>x.date.startsWith(k));return{n:d.toLocaleString('id-ID',{month:'short'}),i:sum(l,'in'),o:sum(l,'out'),end:tx.filter(x=>x.date.slice(0,7)<=k).reduce((s,x)=>s+val(x),initial())}});
 const lo=Math.min(0,...months.map(m=>m.end)),hi=Math.max(1,...months.map(m=>m.end)),X=i=>40+i*104,Y=v=>150-(v-lo)/(hi-lo)*125,p=months.map((m,i)=>X(i)+','+Y(m.end)).join(' ');
 $('line').innerHTML=`<svg viewBox="0 0 600 175" role="img" aria-label="Grafik saldo"><polygon points="40,${Y(0)} ${p} 560,${Y(0)}" style="fill:var(--acc);opacity:.14"/><polyline points="${p}" style="fill:none;stroke:var(--acc);stroke-width:3"/>${months.map((m,i)=>`<circle cx="${X(i)}" cy="${Y(m.end)}" r="4" style="fill:var(--acc)"/><text x="${X(i)}" y="${Y(m.end)-9}" text-anchor="middle">${short(m.end)}</text><text x="${X(i)}" y="170" text-anchor="middle">${m.n}</text>`).join('')}</svg>`;
 const mx=Math.max(1,...months.flatMap(m=>[m.i,m.o]));
 const bars=`<svg viewBox="0 0 360 185" role="img" aria-label="Grafik masuk dan keluar">${months.map((m,i)=>[[m.i,'in',0],[m.o,'out',20]].map(([v,c,dx])=>`<rect x="${12+i*58+dx}" y="${160-v/mx*140}" width="18" height="${v/mx*140}" rx="3" style="fill:var(--${c})"><title>${rp(v)}</title></rect>`).join('')+`<text x="${31+i*58}" y="178" text-anchor="middle">${m.n}</text>`).join('')}<text x="0" y="11">maks ${short(mx)}</text></svg><div class="mut"><span class="in">■ Masuk</span> &nbsp; <span class="out">■ Keluar</span></div>`;
 const mon=tx.filter(x=>x.date.startsWith(period)&&x.type==='out'),total=sum(mon,'out');
 const cs=CATS.out.map((c,i)=>[c,sum(mon.filter(x=>(CATS.out.includes(x.cat)?x.cat:'Lainnya')===c),'out'),COL[i]]).filter(c=>c[1]).sort((a,b)=>b[1]-a[1]);
 let off=25;
 const donut=cs.length?`<svg viewBox="0 0 42 42" style="max-width:170px;margin:auto" role="img" aria-label="Diagram kategori">${cs.map(c=>{const n=c[1]/total*100,s=`<circle cx="21" cy="21" r="15.915" fill="none" stroke="${c[2]}" stroke-width="6" stroke-dasharray="${n} ${100-n}" stroke-dashoffset="${off}"/>`;off-=n;return s}).join('')}</svg>`+cs.map(c=>`<div class="tx"><div><span style="color:${c[2]}">●</span> ${c[0]}</div><b>${rp(c[1])} <span class="mut">${Math.round(c[1]/total*100)}%</span></b></div>`).join(''):'<svg viewBox="0 0 42 42" style="max-width:170px;margin:auto" aria-hidden="true"><circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--line)" stroke-width="6"/></svg><p class="mut">Belum ada pengeluaran di bulan ini. Catat satu pengeluaran supaya diagram terisi.</p>';
 document.querySelectorAll('[data-chart]').forEach(e=>e.innerHTML=e.dataset.chart==='bars'?bars:donut);
}

function wishCard(x){
 const pc=progress(x),left=x.price-(x.saved||0),ph=String(x.photo||''),ok=/^(data:image\/|\/_blob\/|https:\/\/)/.test(ph),pr=PRIO[x.priority]?x.priority:'ingin';
 return `<div class="item">${ok?`<img class="pic" src="${esc(ph)}" alt="${esc(x.name)}">`:`<div class="pic">${esc(x.name.slice(0,1).toUpperCase())}</div>`}<div>
 <div class="row"><span class="tag ${pr}">${PRIO[pr]}</span><span class="tag">${STAT[status(x)]}</span></div><b>${esc(x.name)}</b><span>${rp(x.price)}</span><div class="bar"><i style="width:${pc}%"></i></div>
 <span class="mut">${x.bought?'Sudah dibeli':`${pc}% terkumpul · ${left<=0?'siap dibeli':'kurang '+rp(left)+(pace>0?' · ± '+Math.ceil(left/pace)+' bulan lagi':'')}`}</span>
 ${x.note?`<span class="mut">${esc(x.note)}</span>`:''}${/^https?:\/\//i.test(x.url||'')?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Buka toko</a>`:''}
 <div class="row">${x.bought?'':btn('save',x.id,'Tabung')+btn('buy',x.id,waiting(x)?'Tunggu '+waitText(x):'Tandai dibeli',waiting(x)?'disabled':'')}${btn('wish',x.id,'Edit')}${btn('sharewish',x.id,'Bagikan')}${btn('del',x.id,'Hapus')}</div></div></div>`;
}

function render(){
 if(!ready)return;
 years();
 const a=all(),period=$('year').value+'-'+$('month').value;
 const tx=a.filter(isTx).sort((p,q)=>q.date.localeCompare(p.date)||q.id.localeCompare(p.id)),w=a.filter(x=>x.type==='wish');
 pace=monthlyPace(tx);$('eye').textContent=masked?'👁 Tampilkan':'🙈 Sembunyikan';
 const saldo=tx.reduce((s,x)=>s+val(x),initial()),open=w.filter(x=>!x.bought),res=open.reduce((s,x)=>s+(+x.saved||0),0);
 const mon=tx.filter(x=>x.date.startsWith(period)),mi=sum(mon,'in'),mo=sum(mon,'out');
 $('note').hidden=!sample();$('note').textContent='Ini data contoh dan hilang begitu Anda menambah data sendiri.';
 $('saldo').textContent=rp(saldo);$('free').textContent='Disisihkan '+rp(res)+' · Bebas dipakai '+rp(saldo-res);
 cardList($('cards'),[['Pemasukan',rp(mi),'in'],['Pengeluaran',rp(mo),'out'],['Selisih',rp(mi-mo),mi>=mo?'in':'out'],['Rasio menabung',mi?Math.round((mi-mo)/mi*100)+'%':'–']]);
 charts(tx,period);
 const rank=x=>['wajib','butuh','ingin'].indexOf(PRIO[x.priority]?x.priority:'ingin');
 w.sort((p,q)=>!!p.bought-!!q.bought||rank(p)-rank(q)||progress(q)-progress(p));
 $('top').innerHTML=w.filter(x=>!x.bought).slice(0,3).map(x=>`<div class="tx" style="display:block"><div class="row" style="justify-content:space-between"><b>${esc(x.name)}</b><span class="mut">${progress(x)}%</span></div><div class="bar"><i style="width:${progress(x)}%"></i></div></div>`).join('')||'<p class="mut">Belum ada barang di wishlist.</p>';
 $('recent').innerHTML=tx.slice(0,5).map(x=>txRow(x)).join('')||'<p class="mut">Belum ada transaksi. Tekan + untuk mencatat.</p>';
 const ws=wallets();
 $('wallets').hidden=ws.length<2;cardList($('wallets'),ws.map(w=>[esc(w.name),rp(balance(w,tx))]));
 $('wlist').innerHTML=ws.map(w=>`<div class="tx"><div><b>${esc(w.name)}</b><div class="mut">${KIND[w.kind]||'Tunai'} · saldo ${rp(balance(w,tx))}</div></div><div class="row">${btn('wallet',w.id,'Edit')}${w.id==='utama'?'':btn('delwallet',w.id,'Hapus')}</div></div>`).join('');
 const keep=(id,html)=>{const v=$(id).value;$(id).innerHTML=html;$(id).value=v;if($(id).selectedIndex<0)$(id).selectedIndex=0};
 keep('fwallet','<option value="">Semua dompet</option>'+ws.map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join(''));
 keep('fcat','<option value="">Semua kategori</option>'+[...new Set(tx.filter(x=>x.type!=='transfer').map(x=>x.cat))].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join(''));
 const f=$('ftype').value,fw=$('fwallet').value,fc=$('fcat').value,q=$('q').value.trim().toLowerCase();
 const shown=(q?tx:mon).filter(x=>(!f||x.type===f)&&(!fw||wOf(x)===fw||x.to===fw)&&(!fc||x.cat===fc)&&(!q||[x.name,x.cat,wName(wOf(x)),x.to?wName(x.to):''].join(' ').toLowerCase().includes(q)));
 const mode=$('sort').value,added=(p,q)=>q.id.localeCompare(p.id);
 if(mode==='old')shown.reverse();
 if(mode==='added')shown.sort(added);
 if(mode==='big')shown.sort((p,q)=>q.amount-p.amount);
 if(mode==='in'||mode==='out')shown.sort((p,q)=>(q.type===mode)-(p.type===mode)||q.date.localeCompare(p.date)||added(p,q));
 const grouped=mode==='date'||mode==='old',days=grouped?[...new Set(shown.map(x=>x.date))]:[];
 $('list').innerHTML=(grouped?days.map(d=>{const l=shown.filter(x=>x.date===d),net=l.reduce((s,x)=>s+val(x),0);return `<div class="row" style="justify-content:space-between;margin-top:12px"><h2 style="margin:0">${new Date(d+'T00:00').toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:q?'numeric':undefined})}</h2><b class="mut">${net>0?'+':''}${rp(net)}</b></div>`+l.map(x=>txRow(x,true)).join('')}).join(''):shown.map(x=>txRow(x,true)).join(''))||'<p class="mut">Tidak ada transaksi yang cocok.</p>';
 const lim=a.filter(x=>x.type==='budget');
 $('budgets').innerHTML=lim.map(b=>{const used=sum(mon.filter(x=>x.cat===b.cat),'out'),pc=Math.round(used/b.limit*100),c=pc>100?'over':pc>=80?'warn':'';return `<div class="tx" style="display:block"><div class="row" style="justify-content:space-between"><b>${esc(b.cat)}</b>${btn('delbudget',b.id,'Hapus')}</div><div class="mut">${rp(used)} dari ${rp(b.limit)} · ${pc}% · ${pc>100?'melewati batas':pc>=80?'mendekati batas':'aman'}</div><div class="bar"><i class="${c}" style="width:${Math.min(100,pc)}%"></i></div></div>`}).join('')||'<p class="mut">Belum ada batas. Berlaku sama untuk setiap bulan.</p>';
 cardList($('wsum'),[['Nilai target',rp(open.reduce((s,x)=>s+ +x.price,0))],['Sudah tercapai',w.length-open.length+' barang']]);
 const fs=$('fstatus').value,fp=$('fprio').value;
 $('wish').innerHTML=w.filter(x=>(!fs||status(x)===fs)&&(!fp||(x.priority||'ingin')===fp)).map(wishCard).join('')||'<p class="mut">Tidak ada barang untuk ditampilkan.</p>';
 if(typeof renderExtra==='function')renderExtra();
 if(typeof renderPlus==='function')renderPlus();
 if(typeof renderFx==='function')renderFx();
 const nf=['ftype','fwallet','fcat'].filter(i=>$(i).value).length+($('sort').value!=='date'?1:0);
 $('fbtn').textContent=nf?`Filter (${nf})`:'Filter';
 $('account').hidden=!store?.canLogin;
 if(store?.canLogin){const u=store.user;$('who').textContent=u?`Masuk sebagai ${u.email}. Data otomatis tersimpan di akun ini.`:'Masuk agar data tercadang di akun Google Anda.';
  const q=s=>document.querySelector(`[data-ui=${s}]`);q('login').hidden=!!u;q('logout').hidden=!u;q('upload').hidden=!u||!store.localCount()}
 $('samplebtn').textContent=showSample?'Sembunyikan data contoh':'Tampilkan data contoh';
 $('where').textContent=store?.kind==='akun'?'Data tersimpan pribadi di akun Anda.':store?.kind==='google'?'Data tersimpan di akun Google Anda.':'Data tersimpan di browser ini saja. Rajin unduh cadangan.';
}

function setTheme(t){document.documentElement.dataset.theme=t;$('themebtn').textContent=t==='dark'?'Ganti ke mode terang':'Ganti ke mode gelap'}
setTheme(pref('theme')||document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
function go(p){document.querySelectorAll('[data-p]').forEach(e=>e.hidden=e.dataset.p!==p);document.querySelectorAll('nav [data-go]').forEach(b=>{if(b.dataset.go===p){b.setAttribute('aria-current','page');$('title').textContent=b.textContent}else b.removeAttribute('aria-current')});$('period').hidden=p==='wish'||p==='set';scrollTo(0,0)}

let submit=null;
function openForm(title,html,fn){$('dt').textContent=title;$('fields').innerHTML=html;submit=fn;$('save').disabled=false;$('dlg').showModal()}
const field=(l,id,attr)=>`<label>${l}<input id="${id}" ${attr}></label>`;
const select=(l,id,opts,cur)=>`<label>${l}<select id="${id}">${Object.entries(opts).map(([k,v])=>`<option value="${esc(k)}" ${k===cur?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const dots=v=>{const d=String(v??'').replace(/\D/g,'').replace(/^0+/,'').slice(0,13);return d?Number(d).toLocaleString('id-ID'):''};
const num=id=>Number($(id).value.replace(/\D/g,''));
const cash=(l,id,v)=>`<label for="${id}" style="margin-bottom:4px">${l}</label><div class="money"><input id="${id}" type="text" inputmode="numeric" autocomplete="off" data-money required value="${dots(v)}"><button type="button" data-zero="${id}">000</button></div>`;
const obj=l=>Object.fromEntries(l.map(c=>[c,c]));

function txForm(x){
 const ws=wOpts(),ids=Object.keys(ws);
 openForm(x?'Edit transaksi':'Transaksi baru',cash('Nominal (Rp)','f-amt',x?.amount)+select('Jenis','f-type',{out:'Pengeluaran',in:'Pemasukan',transfer:'Transfer antar dompet'},x?.type)+`<div id="catbox"></div>`+field('Catatan','f-name',`maxlength="60" value="${esc(x?.name)}"`)+field('Tanggal','f-date',`type="date" required value="${esc(x?.date||ymd(new Date()))}"`),
 async()=>{const type=$('f-type').value,tr=type==='transfer';
  if(!num('f-amt')){toast('Nominal harus lebih dari 0');return false}
  if(tr&&(!$('f-to').value||$('f-to').value===$('f-wallet').value)){toast(ids.length<2?'Tambah dompet kedua dulu di Pengaturan':'Pilih dompet tujuan yang berbeda');return false}
  return put({...x,id:x?.id||uid(),type,amount:num('f-amt'),cat:tr?'Transfer':$('f-cat').value,wallet:$('f-wallet').value,to:tr?$('f-to').value:null,name:$('f-name').value.trim(),date:$('f-date').value})});
 const cats=()=>{const type=$('f-type').value,from=x?wOf(x):ids[0];
  if(type==='transfer'){$('catbox').innerHTML=select('Dari dompet','f-wallet',ws,from)+select('Ke dompet','f-to',ws,x?.to||ids.find(i=>i!==from));return}
  const l=CATS[type],cur=x?.type===type?x.cat:l[0];$('catbox').innerHTML=select('Kategori','f-cat',obj(l.includes(cur)?l:[cur,...l]),cur)+select('Dompet','f-wallet',ws,from)};
 $('f-type').onchange=cats;cats();
}
function walletForm(w){
 openForm(w?'Edit dompet':'Dompet baru',field('Nama dompet','f-name',`required maxlength="30" value="${esc(w?.name)}"`)+select('Jenis','f-kind',KIND,w?.kind||'cash')+field('Saldo awal (Rp)','f-init',`type="text" inputmode="numeric" data-money value="${dots(w?.initial)}" placeholder="0"`),
 async()=>{if(!$('f-name').value.trim())return false;return put({id:w?.id||uid(),type:'wallet',name:$('f-name').value.trim(),kind:$('f-kind').value,initial:num('f-init')})});
}
function budgetForm(){
 openForm('Atur batas bulanan',select('Kategori','f-cat',obj(CATS.out))+cash('Batas per bulan (Rp)','f-lim'),
 async()=>{if(!num('f-lim'))return false;const cat=$('f-cat').value;return put({id:'budget'+CATS.out.indexOf(cat),type:'budget',cat,limit:num('f-lim')})});
}
async function buy(x,wallet){
 if(waiting(x)){toast('Masih masa tunggu, '+waitText(x));return false}
 const t={id:uid(),type:'out',amount:x.price,cat:'Belanja',name:x.name,date:ymd(new Date()),wish:x.id,wallet:wallet||'utama'};
 if(!await put(t))return false;
 if(!await put({...x,bought:true,prevSaved:x.saved||0,saved:0,txId:t.id})){await del(t.id);return false}
}
async function photo(file){const img=await createImageBitmap(file),s=Math.min(1,600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);return store.upload(c)}
function wishForm(x){
 openForm(x?'Edit barang':'Barang impian',field('Nama barang','f-name',`required maxlength="60" value="${esc(x?.name)}"`)+cash('Target harga (Rp)','f-price',x?.price)+select('Prioritas','f-prio',PRIO,x?.priority||'ingin')+(x?.bought?'':select('Status','f-stat',STAT,x?status(x):'menunggu'))+(x?.bought?'':select('Masa tunggu sebelum boleh dibeli (khusus Ingin)','f-wait',{keep:waiting(x||{})?'Lanjutkan, '+waitText(x):'Tanpa masa tunggu',...(waiting(x||{})?{0:'Batalkan masa tunggu'}:{}),24:'24 jam',168:'7 hari'},'keep'))+field('Link toko','f-url',`type="url" placeholder="https://" value="${esc(x?.url)}"`)+field('Catatan / alasan ingin membeli','f-note',`maxlength="200" value="${esc(x?.note)}"`)+field('Foto barang','f-photo','type="file" accept="image/*"'),
 async()=>{if(!$('f-name').value.trim()||!num('f-price')){toast('Isi nama dan harga barang');return false}
  let p=x?.photo||'';const f=$('f-photo').files[0];if(f)try{p=await photo(f)}catch{toast('Foto gagal diunggah. Coba foto JPG atau PNG.');return false}
  const st=$('f-stat')?.value,n={saved:0,...x,id:x?.id||uid(),type:'wish',name:$('f-name').value.trim(),price:num('f-price'),priority:$('f-prio').value,url:$('f-url').value.trim(),note:$('f-note').value.trim(),photo:p};
  if(!x?.bought)n.status=st==='ditabung'?'ditabung':'menunggu';
  const wait=$('f-wait')?.value;if(wait&&wait!=='keep')n.cooldownUntil=+wait?Date.now()+wait*36e5:0;
  if(n.priority!=='ingin')n.cooldownUntil=0;
  if(!await put(n))return false;
  if(st==='dibeli')return buy(n)});
}

let expr='';
const KEYS=['C','⌫','%','÷','7','8','9','×','4','5','6','-','1','2','3','+','0','000',',','='];
$('keys').innerHTML=KEYS.map(k=>`<button type="button" data-k="${k}"${k==='='?' class="pri"':''}>${k}</button>`).join('');
const pretty=e=>e.replace(/\d+(,\d*)?/g,m=>{const [i,d]=m.split(',');return Number(i).toLocaleString('id-ID')+(d===undefined?'':','+d)});
function press(k){
 if(k==='C')expr='';else if(k==='⌫')expr=expr.slice(0,-1);
 else if(k==='='){const v=hitung(expr);if(Number.isNaN(v))return toast('Hitungan belum lengkap');expr=String(Math.round(v*100)/100).replace('.',',')}
 else if(expr.length<40)expr+=k;
 $('screen').textContent=pretty(expr)||'0';
}
function useResult(to){
 if(!to)return $('calc').close();
 const v=Math.round(hitung(expr));
 if(!(v>0))return toast('Hasil harus lebih dari 0');
 $('calc').close();
 if(to==='tx'){go('tx');txForm();$('f-amt').value=dots(v)}else{go('wish');wishForm();$('f-price').value=dots(v)}
}
document.addEventListener('click',e=>{
 const k=e.target.closest('[data-k]'),u=e.target.closest('[data-use]');
 if(k)return press(k.dataset.k);
 if(u)return ready||!u.dataset.use?useResult(u.dataset.use):toast('Data masih dimuat');
 const g=e.target.closest('[data-go]'),z=e.target.closest('[data-zero]'),b=e.target.closest('[data-a]');
 if(g)return go(g.dataset.go);
 if(z){const i=$(z.dataset.zero);i.value=dots(i.value+'000');return}
 if(!b)return;
 const a=b.dataset.a,x=items[b.dataset.id];
 if(a==='close')return $('dlg').close();
 if(a==='calc')return $('calc').showModal();
 if(a==='eye'){masked=!masked;pref('mask',masked?'1':'0');return render()}
 if(a==='theme'){const t=document.documentElement.dataset.theme==='dark'?'light':'dark';setTheme(t);return pref('theme',t)}
 if(!ready)return toast('Data masih dimuat');
 if(a==='wallet'){const w=b.dataset.id&&wallets().find(w=>w.id===b.dataset.id);if(w&&sample())return toast('Ini hanya contoh');return walletForm(w)}
 if(a==='budget')return budgetForm();
 if(['sharewish','sharedebt','shop','paid','delx'].includes(a))return;
 if(b.dataset.id&&!x)return toast('Ini hanya contoh. Tambahkan data Anda sendiri.');
 if(a==='sample'){showSample=!showSample;pref('sample',showSample?'1':'0');render();if(showSample&&real().length)toast('Contoh hanya tampil saat data kosong')}
 if(a==='tx')txForm(x);
 if(a==='delbudget'){if(b.dataset.sure)del(x.id);else{b.dataset.sure=1;b.textContent='Yakin?'}}
 if(a==='delwallet'){if(real().some(t=>isTx(t)&&(t.wallet===x.id||t.to===x.id)))return toast('Dompet masih dipakai transaksi. Pindahkan atau hapus dulu.');if(b.dataset.sure)del(x.id);else{b.dataset.sure=1;b.textContent='Yakin?'}}
 if(a==='wish')wishForm(x);
 if(a==='save')openForm('Tabung untuk '+x.name,cash('Tambah dana (Rp)','f-amt'),async()=>{if(!num('f-amt'))return false;return put({...x,status:'ditabung',saved:(x.saved||0)+num('f-amt')})});
 if(a==='buy')openForm('Beli '+x.name+'?',`<p>${rp(x.price)} akan dicatat sebagai pengeluaran hari ini.</p>`+select('Bayar dari','f-from',wOpts()),()=>buy(x,$('f-from').value));
 if(a==='del'){
  const w=x.type!=='wish'&&x.wish&&items[x.wish];
  if(w&&w.bought)openForm('Hapus pembelian?',`<p>Transaksi ini berasal dari wishlist “${esc(w.name)}”.</p>`+select('Status barang','f-back',{ya:'Kembalikan ke wishlist',tidak:'Tetap sudah dibeli'}),async()=>{if($('f-back').value==='ya'&&!await put({...w,bought:false,saved:w.prevSaved||0,txId:null}))return false;await del(x.id)});
  else if(b.dataset.sure)del(x.id);else{b.dataset.sure=1;b.textContent='Yakin?'}
 }
 if(a==='backup')backup();
});
async function backup(){
 const data=JSON.stringify(real(),null,1),name='cadangan-dompet.json',dl=window.claude?.use?await claude.use('downloads'):null;
 if(window.AndroidApp)return AndroidApp.save(name,data);
 if(dl)return dl.save({filename:name,data}).catch(()=>toast('Unduhan dibatalkan'));
 const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));l.download=name;l.click();
}
document.addEventListener('input',e=>{if(e.target.matches('[data-money]'))e.target.value=dots(e.target.value)});
$('q').addEventListener('input',render);
$('sort').value=pref('sort')||'date';if($('sort').selectedIndex<0)$('sort').value='date';
$('sort').addEventListener('change',()=>{pref('sort',$('sort').value);render()});
['month','year','ftype','fwallet','fcat','fstatus','fprio'].forEach(i=>$(i).addEventListener('change',render));
$('form').addEventListener('submit',async e=>{e.preventDefault();$('save').disabled=true;if(await submit()!==false)$('dlg').close();$('save').disabled=false});
$('restore').addEventListener('change',async e=>{
 try{if(!ready)throw 0;const l=JSON.parse(await e.target.files[0].text()),ok=n=>Number.isFinite(+n)&&+n>=0,id=v=>/^[a-z0-9]+$/i.test(v);
  // periksa semua dulu supaya tidak terpulihkan setengah
  for(const x of l){if(!id(x.id))throw 0;
   if(x.type==='wish'){if(typeof x.name!=='string'||!(+x.price>0))throw 0;if(!window.claude&&String(x.photo||'').startsWith('/_blob/'))x.photo='';x.cooldownUntil=+x.cooldownUntil||0;x.price=+x.price;x.saved=ok(x.saved)?+x.saved:0;x.prevSaved=ok(x.prevSaved)?+x.prevSaved:0}
   else if(x.type==='wallet'){if(typeof x.name!=='string'||!KIND[x.kind]||!ok(x.initial))throw 0;x.initial=+x.initial}
   else if(x.type==='rec'){if(typeof x.name!=='string'||!(+x.amount>0)||!['in','out'].includes(x.dir)||!['weekly','monthly'].includes(x.freq)||!/^\d{4}-\d\d-\d\d$/.test(x.next)||(x.wallet&&!id(x.wallet)))throw 0;x.amount=+x.amount;x.day=+x.day||1;x.cat=String(x.cat||'Lainnya');x.active=!!x.active}
   else if(x.type==='budget'){if(!CATS.out.includes(x.cat)||!(+x.limit>0))throw 0;x.limit=+x.limit}
   else if(x.type==='shop'){if(typeof x.name!=='string'||!(+x.price>0)||(x.txId&&!id(x.txId)))throw 0;x.price=+x.price}
   else if(x.type==='debt'){if(typeof x.name!=='string'||!(+x.amount>0)||!['piutang','utang'].includes(x.dir)||(x.due&&!/^\d{4}-\d\d-\d\d$/.test(x.due)))throw 0;x.amount=+x.amount}
   else{if(!isTx(x)||(x.type==='transfer'&&!id(x.to))||(x.wallet&&!id(x.wallet))||!(+x.amount>0)||!/^\d{4}-\d\d-\d\d$/.test(x.date))throw 0;x.amount=+x.amount;x.cat=String(x.cat||'Lainnya')}}
  let done=true;for(const x of l)done=await put(x)&&done;if(done)toast('Cadangan dipulihkan')
 }catch{toast('File cadangan tidak valid')}e.target.value=''});

createStore(d=>{items=d;ready=true;render()},m=>toast(m)).then(s=>{store=s;render()}).catch(()=>toast('Gagal memuat data. Buka ulang halaman.'));
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-ui]');if(!b)return;const k=b.dataset.ui;
 if(k==='filter'){$('fbox').hidden=!$('fbox').hidden;b.setAttribute('aria-expanded',!$('fbox').hidden)}
 if(k==='reset'){$('sort').value='date';pref('sort','date');['ftype','fwallet','fcat'].forEach(i=>$(i).value='');render()}
 if(k==='login')store.login().catch(()=>toast('Login dibatalkan atau domain belum diizinkan'));
 if(k==='logout')store.logout();
 if(k==='upload'){if(b.dataset.sure){b.dataset.sure='';b.textContent='Unggah data HP ini';await store.uploadLocal();toast('Data HP diunggah ke akun')}else{b.dataset.sure=1;b.textContent='Yakin? Data dengan id sama akan ditimpa'}}
});
