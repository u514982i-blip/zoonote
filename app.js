import { db, resizeImage, blobToBase64, base64ToBlob } from './db.js';
import { face, stampFace, hashIndex, PASTELS, STAMP_COLORS, ANIMALS, giraffeLine, paw } from './illust.js';
import { japanMap, MAP_CREDIT } from './map.js';

// ---------------------------------------------------------------- 状態
const state = {
  data: null,
  records: new Map(),      // zooId -> record
  wish: new Set(JSON.parse(localStorage.getItem('zn-wish') || '[]')),
  pos: null,
  q: '',
  filter: 'all',
  region: '',
  routeTab: null,
  draft: null,             // 記録フォームの下書き
};
const settings = {
  // デプロイ済みの保存係のURL（設定画面で変えられる）。API_KEY はここには書かない
  get apiUrl() { return localStorage.getItem('zn-api-url') || 'https://script.google.com/macros/s/AKfycbxQKmzRkd1f7aFEWSgWIH3FIYSjo9fmD9oBn0-a0gYU6v2ZDtSQgWj76Hv6EZMGSu2nCw/exec'; },
  set apiUrl(v) { localStorage.setItem('zn-api-url', v.trim()); },
  get apiKey() { return localStorage.getItem('zn-api-key') || ''; },
  set apiKey(v) { localStorage.setItem('zn-api-key', v.trim()); },
};
const urlCache = new WeakMap();

// ---------------------------------------------------------------- 保存係（GAS）とのやりとり
// GASのWebアプリとして開いているときは google.script.run、GitHub Pages などでは fetch を使う
const IS_GAS = typeof google !== 'undefined' && !!(google.script && google.script.run);
const run = (fn, ...args) => new Promise((resolve, reject) => {
  google.script.run.withSuccessHandler(resolve).withFailureHandler(e => reject(new Error(e?.message || String(e))))[fn](...args);
});
const api = {
  get enabled() { return IS_GAS || !!(settings.apiUrl && settings.apiKey); },
  async data() {
    if (IS_GAS) return run('apiData');
    return (await fetch(`${settings.apiUrl}?action=data`)).json();
  },
  async save(record, photos) {
    if (IS_GAS) return run('apiSave', record, photos);
    return postApi({ action: 'saveRecord', record, photos });
  },
  async remove(recordId) {
    if (IS_GAS) return run('apiDelete', recordId);
    return postApi({ action: 'deleteRecord', recordId });
  },
  async records() {
    if (IS_GAS) return run('apiRecords');
    return (await fetch(`${settings.apiUrl}?action=records&key=${encodeURIComponent(settings.apiKey)}`)).json();
  },
  async photo(id) {
    if (IS_GAS) return run('apiPhoto', id);
    return (await fetch(`${settings.apiUrl}?action=photo&id=${encodeURIComponent(id)}&key=${encodeURIComponent(settings.apiKey)}`)).json();
  },
};
const app = document.getElementById('app');

// ---------------------------------------------------------------- 小さな道具
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtDate = (s) => (s ? String(s).replace(/-/g, '.') : '');
const blobUrl = (blob) => {
  if (!blob) return '';
  if (!urlCache.has(blob)) urlCache.set(blob, URL.createObjectURL(blob));
  return urlCache.get(blob);
};
const icon = {
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  chevron: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6E6981" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z"/></svg>',
  book: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h7v15H4zM13 5h7v15h-7z"/></svg>',
  rally: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/></svg>',
  plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  heart: (on) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="${on ? '#C25A3A' : 'none'}" stroke="#C25A3A" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>`,
  pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  route: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5A52A0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
};

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// ---------------------------------------------------------------- データ
const zoos = () => state.data?.zoos || [];
const zooById = (id) => zoos().find(z => z.id === id);
const highlightsOf = (id) => (state.data?.highlights || []).filter(h => h.zooId === id).sort((a, b) => a.order - b.order);
const animalById = (id) => (state.data?.animals || []).find(a => a.id === id);
const isVisited = (id) => state.records.has(id);
const visitedPrefs = () => new Set([...state.records.keys()].map(id => zooById(id)?.pref).filter(Boolean));
const totalZoos = () => Number(state.data?.totalZoos) || zoos().length;
const zooColor = (id) => PASTELS[hashIndex(id, PASTELS.length)];
const zooAnimal = (id) => ANIMALS[hashIndex(id + 'a', ANIMALS.length)];
const stampColor = (id) => STAMP_COLORS[hashIndex(id + 's', STAMP_COLORS.length)];
const zooKind = (z) => { const k = z.kind || z['種別'] || ''; return k && k !== '動物園' ? k : ''; };
const scaleLabel = (z) => (z.scale && z.scale !== '要確認' ? z.scale : '—');
const shortName = (z) => {
  const n = String(z.name).replace(/(動物園|動物公園|自然文化園|動物自然公園|動植物園)$/, '');
  const m = n.replace(/^(恩賜|旭川市|横浜市立|千葉市|埼玉県|よこはま動物園)/, '');
  return m || n || z.name;
};
// 動物名から、手持ちのイラストに合うものを選ぶ（合わなければ null）
const FACE_WORDS = [['ライオン', 'lion'], ['ゾウ', 'elephant'], ['キリン', 'giraffe'], ['ペンギン', 'penguin'], ['ホッキョクグマ', 'bear'], ['シロクマ', 'bear'], ['パンダ', 'panda']];
const faceFor = (name) => (FACE_WORDS.find(([w]) => String(name).includes(w) && !String(name).includes('レッサー')) || [])[1] || null;
// 動物名 → 図鑑の動物（おすすめに書かれた名前も含める）
const animalIndex = { data: null, map: new Map() };
function animalByName(name) {
  if (animalIndex.data !== state.data) {
    animalIndex.data = state.data;
    animalIndex.map = new Map();
    for (const a of state.data?.animals || []) animalIndex.map.set(a.name, a);
    for (const h of state.data?.highlights || []) {
      const a = h.animalId && animalById(h.animalId);
      if (a && !animalIndex.map.has(h.animal)) animalIndex.map.set(h.animal, a);
    }
  }
  return animalIndex.map.get(name) || null;
}
// Wikimedia のサムネイルは幅を指定できる。小さく出すところは小さい画像を使う
const thumb = (url, w) => (url && url.includes('/thumb/') ? url.replace(/\/\d+px-/, `/${w}px-`) : url);
const imgTag = (src, alt = '', extra = '') => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" ${extra}>`;
function animalBadge(name, size = 40) {
  const a = animalByName(name);
  if (a?.photoUrl) return `<span class="ani" style="width:${size}px;height:${size}px">${imgTag(thumb(a.photoUrl, 250), '', `width="${size}" height="${size}"`)}</span>`;
  const kind = faceFor(name);
  if (kind) return face(kind, size);
  const bg = PASTELS[hashIndex(name, PASTELS.length)];
  return `<span style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(size * 0.42)}px;color:#34304A">${esc(String(name).slice(0, 1))}</span>`;
}
const zooFaceKind = (id) => {
  for (const h of highlightsOf(id)) { const k = faceFor(h.animal); if (k) return k; }
  return null;
};

function routesList() {
  const map = new Map();
  for (const r of state.data?.routes || []) {
    if (!map.has(r.routeId)) map.set(r.routeId, { id: r.routeId, title: r.title, summary: r.summary, stops: [] });
    map.get(r.routeId).stops.push(r);
  }
  for (const r of map.values()) r.stops.sort((a, b) => a.order - b.order);
  return [...map.values()];
}

function distanceKm(z) {
  if (!state.pos || !z.lat || !z.lng) return null;
  const R = 6371, rad = Math.PI / 180;
  const dLat = (z.lat - state.pos.lat) * rad, dLng = (z.lng - state.pos.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(state.pos.lat * rad) * Math.cos(z.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const fmtKm = (km) => (km == null ? '' : km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km)}km`);

function sortZoos(list) {
  const scaleRank = { '特大': 0, '大': 1, '中': 2, '小': 3 };
  return [...list].sort((a, b) => {
    const da = distanceKm(a), dbb = distanceKm(b);
    if (da != null && dbb != null) return da - dbb;
    return (scaleRank[a.scale] ?? 9) - (scaleRank[b.scale] ?? 9);
  });
}

function locate() {
  if (!navigator.geolocation) { toast('この端末では位置情報が使えません'); return Promise.resolve(null); }
  return new Promise(resolve => {
    navigator.geolocation.getCurrentPosition(
      p => { state.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; resolve(state.pos); },
      () => { toast('位置情報を取得できませんでした'); resolve(null); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  });
}

// シートの見出しの違いをそろえる（図鑑の「動物名」は animal で届くため）
function normalize(d) {
  if (!d) return d;
  for (const a of d.animals || []) { if (!a.name && a.animal) a.name = a.animal; }
  for (const z of d.zoos || []) { if (!z.kind && z['種別']) z.kind = z['種別']; }
  return d;
}

async function loadData() {
  const cached = localStorage.getItem('zn-data');
  if (cached) { try { state.data = JSON.parse(cached); } catch (e) { /* 壊れていたら読み直す */ } }
  if (window.__ZN_DATA__?.zoos?.length) state.data = window.__ZN_DATA__;
  if (!state.data) {
    const res = await fetch('data/zoos.json');
    state.data = await res.json();
  }
  normalize(state.data);
  if (IS_GAS) return;
  refreshData(false);
}

async function refreshData(announce) {
  if (!IS_GAS && !settings.apiUrl) return;  // 園のデータを読むだけなら API_KEY は不要
  try {
    const json = await api.data();
    if (json.ok && json.zoos?.length) {
      state.data = normalize(json);
      localStorage.setItem('zn-data', JSON.stringify(json));
      if (announce) toast(`園のデータを更新しました（${json.zoos.length}園）`);
      render();
    }
  } catch (e) {
    if (announce) toast('データを取りに行けませんでした');
  }
}

// 写真を空いている時間に先に読んでおく（Service Worker が端末に保存するので、次からはすぐ出る）
function prefetchPhotos() {
  if (prefetchPhotos.done || !('serviceWorker' in navigator) || navigator.connection?.saveData) return;
  prefetchPhotos.done = true;
  const urls = [
    ...zoos().map(z => z.photoUrl).filter(Boolean),
    ...zoos().map(z => thumb(z.photoUrl, 250)).filter(Boolean),
    ...(state.data?.animals || []).map(a => thumb(a.photoUrl, 250)).filter(Boolean),
  ];
  const key = 'zn-prefetch-' + (state.data?.version || '') + urls.length;
  if (localStorage.getItem('zn-prefetched') === key) return;
  let i = 0;
  const worker = async () => { while (i < urls.length) { const u = urls[i++]; try { await fetch(u, { mode: 'no-cors' }); } catch (e) { /* 次へ */ } } };
  const start = () => Promise.all([worker(), worker(), worker()]).then(() => localStorage.setItem('zn-prefetched', key));
  (window.requestIdleCallback || ((f) => setTimeout(f, 3000)))(start, { timeout: 5000 });
}

async function loadRecords() {
  const list = await db.all();
  state.records = new Map(list.map(r => [r.zooId, r]));
}

// ---------------------------------------------------------------- 部品
function pic(zooId, { rec, cls = '', size = 56 } = {}) {
  const r = rec || state.records.get(zooId);
  const cover = r?.photos?.[0]?.blob;
  if (cover) return `<img src="${blobUrl(cover)}" alt="">`;
  const z = zooById(zooId);
  if (z?.photoUrl) return imgTag(size >= 90 ? z.photoUrl : thumb(z.photoUrl, 250));
  const kind = zooFaceKind(zooId);
  if (kind) return face(kind, size);
  const top = highlightsOf(zooId)[0];
  return top ? animalBadge(top.animal, size) : face('lion', size);
}

function stampHtml(zooId, size = 76) {
  const z = zooById(zooId);
  const r = state.records.get(zooId);
  const c = stampColor(zooId);
  if (!r) return `<div class="stamp empty" style="width:${size}px;height:${size}px"><span class="p">まだ</span></div>`;
  const rot = (hashIndex(zooId, 21) - 10);
  return `<div class="stamp" style="width:${size}px;height:${size}px;color:${c};transform:rotate(${rot}deg)">
    <span class="p">${esc(String(z?.pref || '').replace(/[都府県]$/, ''))}</span>
    ${stampFace(zooFaceKind(zooId) || zooAnimal(zooId), c, Math.round(size * 0.34))}
    <span class="n" style="font-size:${Math.round(Math.min(size * 0.17, (size * 0.78) / Math.max(1, shortName(z || { name: '' }).length)))}px">${esc(shortName(z || { name: '' }))}</span>
    <span class="d">${esc(fmtDate(r.date))}</span></div>`;
}

function zooRow(z, right = '') {
  const km = distanceKm(z);
  return `<a class="list-item" href="#/zoo/${encodeURIComponent(z.id)}">
    <div class="thumb dots" style="background-color:${zooColor(z.id)}">${pic(z.id, { size: 40 })}</div>
    <div class="grow"><div class="title">${esc(z.name)}</div><div class="desc">${esc(z.pref)} ${esc(z.city)}${km != null ? ` · ${fmtKm(km)}` : ''}${z.scale && z.scale !== '要確認' ? ` · 規模 ${esc(z.scale)}` : ''}</div></div>
    ${right || (isVisited(z.id) ? '<span class="chip primary">行った</span>' : '<span class="chip">まだ</span>')}
  </a>`;
}

function nav(active) {
  const item = (href, key, label, ic) => `<a href="${href}" ${active === key ? 'aria-current="page"' : ''}>${ic}${label}</a>`;
  return `<nav class="nav" aria-label="メニュー"><div class="in">
    ${item('#/home', 'home', 'ホーム', icon.home)}
    ${item('#/search', 'search', 'さがす', icon.search)}
    <a href="#/record" class="fab" aria-label="記録する">${icon.plus}</a>
    ${item('#/zukan', 'zukan', '図鑑', icon.book)}
    ${item('#/rally', 'rally', '制覇', icon.rally)}
  </div></nav>`;
}

function backBtn(href = null) {
  return `<button class="icon-btn" data-action="back" ${href ? `data-href="${href}"` : ''} aria-label="もどる">${icon.back}</button>`;
}

// ホームのタイトル：ポラロイドを散らした ZOOLOG のロゴ
function brandHeader() {
  const mine = [...state.records.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .flatMap(r => (r.photos || []).slice(0, 1).map(p => p.blob)).filter(Boolean).slice(0, 4);
  const fill = [
    { bg: '#D3E5DC', html: giraffeLine(62) },
    { bg: '#E8C9A6', html: `<div style="padding-bottom:10px">${paw(34, '#FFFFFF')}</div>` },
    { bg: '#B9D3E4', html: `<div style="padding-bottom:10px">${paw(34, '#FFFFFF')}</div>` },
    { bg: '#DCE8C8', html: giraffeLine(58) },
  ];
  const pol = (i) => {
    const b = mine[i];
    const inner = b ? `<img src="${blobUrl(b)}" alt="">` : fill[i].html;
    return `<div class="bp bp${i}" aria-hidden="true"><div class="in" style="background:${fill[i].bg}">${inner}</div></div>`;
  };
  return `<header class="brand">${pol(0)}${pol(1)}${pol(2)}${pol(3)}
    <span class="bd" style="left:28%;top:18px" aria-hidden="true"></span><span class="bd" style="right:27%;bottom:20px;width:9px;height:9px" aria-hidden="true"></span>
    <div class="bt"><h1 class="logo">ZOOLOG</h1><div class="tag">どうぶつえんの きろく</div></div>
  </header>`;
}

// ---------------------------------------------------------------- 画面
function viewHome() {
  const prefs = visitedPrefs().size;
  const visited = state.records.size;
  const total = totalZoos();
  const d = new Date();
  const wd = '日月火水木金土'[d.getDay()];
  const recs = sortZoos(zoos().filter(z => !isVisited(z.id)));
  const wished = recs.filter(z => state.wish.has(z.id));
  const suggest = [...wished, ...recs.filter(z => !state.wish.has(z.id))].slice(0, 6);
  const recent = [...state.records.values()].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);

  const allRoutes = routesList().map(r => ({ ...r, done: r.stops.filter(s => isVisited(s.zooId)).length }))
    .sort((x, y) => (y.done > 0) - (x.done > 0) || (y.done / y.stops.length) - (x.done / x.stops.length));
  const routeCards = allRoutes.slice(0, 3).map(r => {
    const done = r.stops.filter(s => isVisited(s.zooId)).length;
    return `<a class="list-item" href="#/route/${encodeURIComponent(r.id)}">
      <div class="thumb" style="background:#ECEAF8">${icon.route}</div>
      <div class="grow"><div class="title">${esc(r.title)}</div><div class="desc">${r.stops.length}園 · ${done}園クリア</div></div>${icon.chevron}</a>`;
  }).join('');

  return `<main class="page top">
    <div class="between" style="margin-bottom:-8px"><span class="sub">${d.getMonth() + 1}月${d.getDate()}日（${wd}）</span><a class="icon-btn" style="width:36px;height:36px" href="#/settings" aria-label="設定">${icon.gear}</a></div>
    ${brandHeader()}
    <a class="card" href="#/rally" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px">
      <div class="stack"><div class="sub">都道府県スタンプラリー</div><div><span style="font-size:24px;font-weight:800">${prefs}</span><span class="sub"> / 47</span></div><div class="bar"><span style="width:${(prefs / 47) * 100}%"></span></div></div>
      <div class="stack"><div class="sub">全国の動物園</div><div><span style="font-size:24px;font-weight:800">${visited}</span><span class="sub"> / ${total}</span></div><div class="bar mint"><span style="width:${Math.min(100, (visited / total) * 100)}%"></span></div></div>
    </a>
    <section class="stack-lg">
      <div class="between"><h2>つぎは どこ行く？</h2>
        ${state.pos ? '<span class="sub">まだ行ってない · 近い順</span>' : `<button class="btn ghost small" data-action="locate">${icon.pin}近い順にする</button>`}
      </div>
      ${suggest.length ? `<div class="hscroll">${suggest.map(z => {
        const top = highlightsOf(z.id)[0];
        const km = distanceKm(z);
        return `<a class="zoo-card" href="#/zoo/${encodeURIComponent(z.id)}">
          <div class="pic dots" style="background-color:${zooColor(z.id)}">${pic(z.id, { size: 90 })}
            ${top ? `<span class="chip tl" style="background:#FFF;color:#C25A3A">${esc(top.animal)}に会える</span>` : ''}
            ${km != null ? `<span class="chip tr">${fmtKm(km)}</span>` : ''}
            ${state.wish.has(z.id) ? `<span class="chip" style="position:absolute;left:12px;bottom:12px;background:#FFF">${icon.heart(true)}行きたい</span>` : ''}
          </div>
          <div class="body"><h3>${esc(z.name)}</h3><div class="chips">
            ${z.scale && z.scale !== '要確認' ? `<span class="chip primary">規模 ${esc(z.scale)}</span>` : ''}
            ${z.areaHa ? `<span class="chip">${esc(z.areaHa)}ha</span>` : ''}
            ${z.species ? `<span class="chip">約${esc(z.species)}種</span>` : ''}
            <span class="chip">${esc(z.pref)}</span></div></div></a>`;
      }).join('')}</div>` : '<div class="empty-state">登録されている園はぜんぶ行きました！</div>'}
    </section>
    <section class="stack"><div class="between"><h2>巡るルート</h2>${allRoutes.length > 3 ? `<a class="sub" style="color:var(--primary-ink);padding:8px 0" href="#/route/${encodeURIComponent(allRoutes[0].id)}">ぜんぶ見る（${allRoutes.length}本）</a>` : ''}</div>${routeCards}</section>
    ${recent.length ? `<section class="stack"><h2>さいきんの記録</h2>${recent.map(r => {
      const z = zooById(r.zooId);
      return z ? `<a class="list-item" href="#/album/${encodeURIComponent(z.id)}"><div class="thumb dots" style="background-color:${zooColor(z.id)}">${pic(z.id, { size: 40 })}</div><div class="grow"><div class="title">${esc(z.name)}</div><div class="desc">${esc(fmtDate(r.date))} · 写真 ${r.photos?.length || 0}枚</div></div>${icon.chevron}</a>` : '';
    }).join('')}</section>` : ''}
  </main>${nav('home')}`;
}

function viewSearch() {
  const regions = [...new Set(zoos().map(z => z.region).filter(Boolean))];
  const seg = (key, label) => `<button data-action="filter" data-value="${key}" aria-pressed="${state.filter === key}">${label}</button>`;
  return `<main class="page top">
    <div class="between"><h1>園をさがす</h1>${state.pos ? '' : `<button class="btn ghost small" data-action="locate">${icon.pin}近い順</button>`}</div>
    <label class="search">${icon.search}<input id="q" type="search" placeholder="園名・県・動物でさがす" aria-label="園名・県・動物でさがす" value="${esc(state.q)}"></label>
    <div class="seg" role="group" aria-label="しぼりこみ">${seg('all', 'すべて')}${seg('todo', 'まだ')}${seg('done', '行った')}${seg('wish', '行きたい')}</div>
    <div class="chips">
      <button class="chip ${state.region ? '' : 'primary'}" data-action="region" data-value="" style="border:0;padding:6px 12px">全国</button>
      ${regions.map(r => `<button class="chip ${state.region === r ? 'primary' : ''}" data-action="region" data-value="${esc(r)}" style="border:0;padding:6px 12px">${esc(r)}</button>`).join('')}
    </div>
    <div id="results">${searchResults()}</div>
  </main>${nav('search')}`;
}

function searchResults() {
  const q = state.q.trim();
  let list = zoos().filter(z => {
    if (state.filter === 'todo' && isVisited(z.id)) return false;
    if (state.filter === 'done' && !isVisited(z.id)) return false;
    if (state.filter === 'wish' && !state.wish.has(z.id)) return false;
    if (state.region && z.region !== state.region) return false;
    if (!q) return true;
    const hay = [z.name, z.kana, z.pref, z.city, ...highlightsOf(z.id).map(h => h.animal)].join(' ');
    return hay.includes(q);
  });
  list = sortZoos(list);
  return `<div class="sub" style="margin-bottom:8px">${list.length}園</div>
    <div class="stack">${list.map(z => zooRow(z)).join('') || '<div class="empty-state">見つかりませんでした</div>'}</div>`;
}

function viewZoo(id) {
  const z = zooById(id);
  if (!z) return viewNotFound();
  const r = state.records.get(id);
  const hl = highlightsOf(id);
  const wished = state.wish.has(id);
  return `<main>
    <div class="hero dots" style="background-color:${zooColor(id)};display:flex;align-items:center;justify-content:center">
      ${pic(id, { size: 120 }).replace('loading="lazy"', 'fetchpriority="high"')}
      <button class="icon-btn back" data-action="back" aria-label="もどる">${icon.back}</button>
      ${!r?.photos?.length && z.photoUrl && z.photoCredit ? `<div class="hero-credit">${esc(z.photoCredit)}</div>` : ''}
    </div>
    <div class="sheet page">
      <div class="between" style="align-items:flex-start">
        <div>${zooKind(z) ? `<span class="chip lav" style="margin-bottom:6px">${esc(zooKind(z))}</span>` : ''}<h1 style="font-size:24px">${esc(z.name)}</h1><div class="sub" style="font-weight:500;margin-top:4px">${esc(z.pref)} ${esc(z.city)}${z.opened ? ` · ${esc(z.opened)}年開園` : ''}</div></div>
        ${stampHtml(id, 76)}
      </div>
      ${(() => {
        const f = [];
        if (scaleLabel(z) !== '—') f.push(['規模', `<span style="color:#C25A3A">${esc(z.scale)}</span>`]);
        if (z.areaHa) f.push(['面積', `${esc(z.areaHa)}<small>ha</small>`]);
        if (z.species) f.push(['動物', `約${esc(z.species)}<small>種</small>`]);
        if (z.opened && f.length < 3) f.push(['開園', `${esc(z.opened)}<small>年</small>`]);
        return f.length ? `<div class="facts" style="grid-template-columns:repeat(${f.length},minmax(0,1fr))">${f.map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>` : '';
      })()}
      ${z.feature ? `<p style="margin:0;line-height:1.75">${esc(z.feature)}</p>` : ''}
      ${hl.length ? `<section class="stack"><div class="between"><h2>ここは見て！おすすめ${hl.length}頭</h2>${face('elephant', 34)}</div>
        ${hl.map(h => {
          const tagCls = /激レア|ここだけ/.test(h.tag) ? 'primary' : /日本初|珍しい/.test(h.tag) ? 'mint' : '';
          const inner = `<div class="thumb" style="background:none">${animalBadge(h.animal, 52)}</div>
            <div class="grow"><div class="row" style="gap:6px"><span class="title">${esc(h.animal)}</span>${h.tag ? `<span class="chip ${tagCls}">${esc(h.tag)}</span>` : ''}</div><div class="desc">${esc(h.text)}</div></div>`;
          return h.animalId ? `<a class="list-item" href="#/animal/${encodeURIComponent(h.animalId)}">${inner}${icon.chevron}</a>` : `<div class="list-item">${inner}</div>`;
        }).join('')}</section>` : ''}
      ${z.url ? `<a class="list-item" href="${esc(z.url)}" target="_blank" rel="noopener"><div class="grow"><div class="title">公式サイト</div><div class="desc">開園時間・休園日・料金は公式サイトで確認</div></div>${icon.chevron}</a>` : ''}
      <div class="row">
        <button class="icon-btn" style="width:56px;height:56px;border-radius:28px" data-action="wish" data-id="${esc(id)}" aria-pressed="${wished}" aria-label="行きたいリストに${wished ? '入っています' : '入れる'}">${icon.heart(wished)}</button>
        ${r ? `<a class="btn block" href="#/album/${encodeURIComponent(id)}">この日のアルバムを見る</a>` : `<a class="btn block" href="#/record/${encodeURIComponent(id)}">ここに来た！記録する</a>`}
      </div>
    </div>
  </main>`;
}

function viewZukan() {
  const hls = state.data?.highlights || [];
  const zoosOf = (id) => [...new Set(hls.filter(h => h.animalId === id).map(h => h.zooId))];
  const list = (state.data?.animals || []).map(a => ({ a, zs: zoosOf(a.id) }))
    .map(x => ({ ...x, met: x.zs.some(isVisited) }))
    .sort((x, y) => (Number(y.a.rarity) || 0) - (Number(x.a.rarity) || 0) || String(x.a.name).localeCompare(String(y.a.name), 'ja'));
  const met = list.filter(x => x.met).length;
  const f = state.zukanFilter || 'all';
  const shown = list.filter(x => f === 'all' || (f === 'met' ? x.met : !x.met));
  const groups = [[5, '★5 激レア'], [4, '★4 なかなか会えない'], [3, '★3 ちょっとレア'], [2, '★2 人気者'], [1, '★1 なじみの動物']];
  const card = ({ a, zs, met }) => `<a class="zk ${met ? 'met' : ''}" href="#/animal/${encodeURIComponent(a.id)}">
      ${animalBadge(a.name, 76)}${met ? '<span class="zk-met">会った</span>' : ''}
      <span class="zk-name">${esc(a.name)}</span><span class="zk-sub">会える園 ${zs.length}</span></a>`;
  const seg = (key, label) => `<button data-action="zukan-filter" data-value="${key}" aria-pressed="${f === key}">${label}</button>`;
  return `<main class="page top">
    <div class="between"><h1>どうぶつ図鑑</h1><div><span style="font-size:22px;font-weight:800">${met}</span><span class="sub"> / ${list.length}種 会った</span></div></div>
    <div class="bar mint"><span style="width:${list.length ? (met / list.length) * 100 : 0}%"></span></div>
    <div class="seg" role="group" aria-label="しぼりこみ">${seg('all', 'すべて')}${seg('met', '会った')}${seg('todo', 'まだ')}</div>
    ${groups.map(([r, label]) => {
      const g = shown.filter(x => (Number(x.a.rarity) || 1) === r);
      return g.length ? `<section class="stack-lg"><h2 style="font-size:17px">${label}<span class="sub" style="margin-left:6px">${g.length}種</span></h2><div class="zk-grid">${g.map(card).join('')}</div></section>` : '';
    }).join('') || '<div class="empty-state">まだありません</div>'}
  </main>${nav('zukan')}`;
}

function viewAnimal(id) {
  const a = animalById(id);
  if (!a) return viewNotFound();
  const zs = (state.data.highlights || []).filter(h => h.animalId === id).map(h => zooById(h.zooId)).filter(Boolean);
  return `<main class="page top">
    <div class="row">${backBtn()}<span class="sub">どうぶつ図鑑</span></div>
    <div class="dots" style="height:200px;border-radius:24px;background-color:${PASTELS[hashIndex(a.id, 5)]};display:flex;align-items:center;justify-content:center;overflow:hidden">
      ${a.photoUrl ? `<img src="${esc(a.photoUrl)}" alt="${esc(a.name)}" decoding="async" fetchpriority="high" style="width:100%;height:100%;object-fit:cover">` : animalBadge(a.name, 120)}
    </div>
    ${a.photoCredit ? `<div class="credit">${esc(a.photoCredit)}</div>` : ''}
    <div class="between" style="align-items:flex-end">
      <div><h1>${esc(a.name)}</h1><div class="sub" style="font-weight:500">${esc(a.en)} · ${esc(a.family)}</div></div>
      <div class="stack" style="align-items:flex-end;gap:4px"><span class="chip primary">レア度 ${'★'.repeat(Number(a.rarity) || 0)}</span>${a.iucn ? `<span class="sub">${esc(a.iucn)}</span>` : ''}</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
      <div class="card tight"><div class="sub">すんでいる所</div><div style="font-weight:800">${esc(a.habitat || '—')}</div></div>
      <div class="card tight"><div class="sub">会える園</div><div style="font-weight:800">${zs.length}園</div></div>
    </div>
    <p style="margin:0;line-height:1.75">${esc(a.description)}</p>
    <section class="stack"><h3>会える動物園</h3>${zs.map(z => zooRow(z)).join('')}</section>
  </main>${nav('zukan')}`;
}

function viewRoute(id) {
  const routes = routesList();
  const r = routes.find(x => x.id === id) || routes[0];
  if (!r) return viewNotFound();
  const done = r.stops.filter(s => isVisited(s.zooId)).length;
  const nextIdx = r.stops.findIndex(s => !isVisited(s.zooId));
  return `<main class="page top">
    <div class="row">${backBtn('#/home')}<span class="sub">巡るルート</span></div>
    ${routes.length > 1 ? `<div class="chip-scroll" role="group" aria-label="ルートをえらぶ">${routes.map(x => `<a class="chip ${x.id === r.id ? 'primary' : ''}" href="#/route/${encodeURIComponent(x.id)}" ${x.id === r.id ? 'aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}</div>` : ''}
    <div class="between"><div><h1 style="font-size:24px">${esc(r.title)}</h1><div class="sub" style="font-weight:500">${esc(r.summary)}</div></div>${face('penguin', 44)}</div>
    <div class="row"><div class="bar" style="flex:1"><span style="width:${(done / r.stops.length) * 100}%"></span></div><b>${done} / ${r.stops.length}</b></div>
    <div class="timeline">${r.stops.map((s, i) => {
      const z = zooById(s.zooId);
      if (!z) return '';
      const isDone = isVisited(z.id), isNext = i === nextIdx;
      return `<div class="stop ${isNext ? 'is-next' : ''}">
        <div class="dot ${isDone ? 'done' : isNext ? 'next' : ''}">${isDone ? icon.check : i + 1}</div>
        <a class="list-item" href="#/zoo/${encodeURIComponent(z.id)}"><div class="grow"><div class="title" style="font-size:14px">${esc(z.name)}</div><div class="desc">${esc(z.pref)} ${esc(z.city)}</div></div>
        ${isDone ? '<span class="chip primary">スタンプ済み</span>' : isNext ? '<span class="chip" style="background:#C25A3A;color:#FFF">つぎはここ</span>' : '<span class="chip">まだ</span>'}</a></div>`;
    }).join('')}</div>
  </main>${nav('home')}`;
}

function viewRecord(zooId) {
  if (!state.draft || state.draft.route !== location.hash) {
    const prev = zooId ? state.records.get(zooId) : null;
    state.draft = {
      route: location.hash,
      zooId: zooId || '',
      date: prev?.date || today(),
      memo: prev?.memo || '',
      photos: prev ? prev.photos.map(p => ({ ...p })) : [],
    };
  }
  const d = state.draft;
  const existing = zooId && d.zooId === zooId ? state.records.get(zooId) : null;
  const z = zooById(d.zooId);
  const options = sortZoos(zoos());
  return `<main class="page top">
    <div class="between"><button class="btn ghost small" data-action="back">やめる</button><h3>${existing ? '記録をなおす' : 'きょうのおでかけ'}</h3><span style="width:72px"></span></div>
    <div class="card row">
      <div class="thumb" style="background:#E3F2EC;color:#2F7A62">${icon.pin}</div>
      <div class="grow" style="flex:1;min-width:0">
        <label class="sr" for="zoo-select">動物園</label>
        <select id="zoo-select" class="input" style="border:0;padding:4px 0;font-weight:800;font-size:16px">
          <option value="">動物園をえらぶ</option>
          ${options.map(o => `<option value="${esc(o.id)}" ${o.id === d.zooId ? 'selected' : ''}>${esc(o.name)}${distanceKm(o) != null ? `（${fmtKm(distanceKm(o))}）` : ''}${isVisited(o.id) && o.id !== zooId ? '・記録あり' : ''}</option>`).join('')}
        </select>
      </div>
      <button class="btn ghost small" data-action="nearest">近くの園</button>
    </div>
    ${z && isVisited(z.id) && !existing ? '<div class="chip primary" style="white-space:normal">この園はもう記録があります。保存すると上書きされます</div>' : ''}
    <label class="field"><span>行った日</span><input id="date" type="date" class="input" value="${esc(d.date)}"></label>
    <div class="field"><span>写真をえらぶ <small class="muted">1枚目がカバーになります</small></span>
      <div class="photos-grid">
        ${d.photos.map((p, i) => `<div class="ph"><img src="${blobUrl(p.blob)}" alt="写真${i + 1}">${i === 0 ? '<span class="badge">カバー</span>' : ''}<button class="x" data-action="remove-photo" data-index="${i}" aria-label="写真${i + 1}をはずす">×</button></div>`).join('')}
        <label class="add"><input id="photo-input" type="file" accept="image/*" multiple class="sr">＋ 追加</label>
      </div>
    </div>
    <label class="field"><span>ひとこと</span><textarea id="memo" class="textarea" placeholder="見た動物、楽しかったこと">${esc(d.memo)}</textarea><small class="muted">記録は1園につき1つ。あとから書きかえられます</small></label>
    <button class="btn block" data-action="save-record" ${d.zooId ? '' : 'disabled'}>${icon.rally}${existing ? '保存する' : 'スタンプを押す！'}</button>
  </main>`;
}

function viewStamp(zooId) {
  const z = zooById(zooId);
  if (!z) return viewNotFound();
  const r = state.records.get(zooId);
  const c = stampColor(zooId);
  const count = state.records.size;
  const conf = Array.from({ length: 10 }, (_, i) => {
    const colors = ['#9ED6C4', '#B8B2E3', '#F2C36B', '#FFFFFF'];
    return `<span class="confetti" style="left:${(i * 37) % 92 + 4}%;top:${(i * 53) % 40 + 8}%;width:${i % 2 ? 8 : 12}px;height:${i % 2 ? 18 : 12}px;background:${colors[i % 4]};transform:rotate(${i * 33}deg)"></span>`;
  }).join('');
  return `<main class="celebrate">${conf}
    <div class="sub" style="color:#9A4A30;letter-spacing:0.1em;font-size:14px">きょうのスタンプ</div>
    <div class="stamp big-stamp press" style="color:${c}">
      <span class="p" style="font-size:13px;letter-spacing:0.2em">${esc(z.pref)}</span>
      ${stampFace(zooFaceKind(zooId) || zooAnimal(zooId), c, 76)}
      <span class="n" style="font-size:24px">${esc(shortName(z))}</span>
      <span class="d" style="font-size:12px">${esc(fmtDate(r?.date))}</span>
    </div>
    <h1 style="margin-top:12px">スタンプゲット！</h1>
    <div style="font-weight:700;color:#6B4A40">${esc(z.name)} · ${count}こ目のスタンプ</div>
    <div class="row" style="justify-content:center">${face('lion', 52)}${face('elephant', 56)}${face('giraffe', 52)}</div>
    <div class="stack" style="width:100%;margin-top:auto">
      <a class="btn block" href="#/album/${encodeURIComponent(zooId)}">この日のアルバムを見る</a>
      <a class="btn block ghost" href="#/home">ホームにもどる</a>
    </div>
  </main>`;
}

function viewAlbum(zooId) {
  const z = zooById(zooId);
  const r = state.records.get(zooId);
  if (!z || !r) return viewNotFound();
  const tapes = ['rgba(242,195,107,0.85)', 'rgba(158,214,196,0.9)', 'rgba(245,180,155,0.85)', 'rgba(184,178,227,0.9)'];
  const photos = r.photos || [];
  return `<main class="page top" style="background:#FBF6EE">
    <div class="row">${backBtn()}<div><div class="sub">${esc(fmtDate(r.date))} · ${esc(z.name)}</div><h1 style="font-size:24px">この日のアルバム</h1></div></div>
    <div class="album" id="album">
      <div style="position:absolute;left:-8px;top:-18px;transform:rotate(-12deg)">${face('lion', 50)}</div>
      <div style="text-align:center;font-size:20px;font-weight:800">${esc(shortName(z))}のおもいで</div>
      <div class="polaroids">
        ${photos.length ? photos.map((p, i) => `<div class="polaroid" style="transform:rotate(${[-3, 2, -1, 3, -2, 1][i % 6]}deg)"><span class="tape" style="background:${tapes[i % 4]};transform:rotate(${[-4, 5, -3, 4][i % 4]}deg)"></span><img src="${blobUrl(p.blob)}" alt="写真${i + 1}"></div>`).join('') : (r.photosPending ? '<div class="empty-state">写真を読み込んでいます…</div>' : '<div class="empty-state">写真はまだありません</div>')}
      </div>
      ${r.memo ? `<p style="margin:4px 8px 0;line-height:1.7">${esc(r.memo)}</p>` : ''}
      <div class="row" style="justify-content:flex-end;margin-top:8px">${stampHtml(zooId, 68)}</div>
    </div>
    <button class="btn block" data-action="save-album" data-id="${esc(zooId)}" ${photos.length ? '' : 'disabled'}>しゃしんを保存する</button>
    <div class="row" style="justify-content:center;gap:20px">
      <a class="sub" style="color:#2F7A62;padding:8px" href="#/record/${encodeURIComponent(zooId)}">記録をなおす</a>
      <button class="sub" style="color:#9A4429;padding:8px;border:0;background:none" data-action="delete-record" data-id="${esc(zooId)}">記録を消す</button>
    </div>
    ${r.synced ? '<div class="credit" style="text-align:center">みんなの記録に保存済み</div>' : api.enabled ? '<div class="credit" style="text-align:center">まだ送れていません（つながると自動で送ります）</div>' : '<div class="credit" style="text-align:center">この端末だけの記録です（設定から家族とつなげられます）</div>'}
  </main>${nav('home')}`;
}

function viewRally() {
  const prefs = visitedPrefs();
  const visited = state.records.size;
  const total = totalZoos();
  const scales = ['特大', '大', '中', '小'];
  const by = scales.map(s => ({ s, all: zoos().filter(z => z.scale === s).length, done: zoos().filter(z => z.scale === s && isVisited(z.id)).length }));
  const unk = zoos().filter(z => !scales.includes(z.scale));
  if (unk.length) by.push({ s: '調査中', all: unk.length, done: unk.filter(z => isVisited(z.id)).length });
  const rare = zoos().filter(z => isVisited(z.id) && highlightsOf(z.id).some(h => /激レア|ここだけ/.test(h.tag))).length;
  const regions = [...new Set(zoos().map(z => z.region))];
  const doneRegions = regions.filter(rg => { const l = zoos().filter(z => z.region === rg); return l.length && l.every(z => isVisited(z.id)); });
  const badge = (ok, label, progress, kind) => `<div class="badge-item ${ok ? '' : 'locked'}"><div class="ring" style="${ok ? 'background:#F8E3DA;border-color:#E98E6E' : ''}">${ok ? face(kind, 40) : progress}</div>${label}</div>`;
  return `<main class="page top">
    <h1>制覇の記録</h1>
    <section class="card stack-lg">
      <div class="between"><div class="sub">47都道府県スタンプラリー</div><div><span style="font-size:24px;font-weight:800">${prefs.size}</span><span class="sub"> / 47 · あと${47 - prefs.size}</span></div></div>
      <div style="display:flex;justify-content:center">${japanMap(prefs, { width: 320 })}</div>
      <div class="credit" style="text-align:right">${MAP_CREDIT}</div>
    </section>
    <section class="card stack-lg">
      <div class="between"><div class="sub">全国の動物園</div><div><span style="font-size:24px;font-weight:800">${visited}</span><span class="sub"> / ${total}園</span></div></div>
      <div class="bar mint"><span style="width:${Math.min(100, (visited / total) * 100)}%"></span></div>
      <div style="display:grid;grid-template-columns:repeat(${by.length},minmax(0,1fr));gap:6px;text-align:center">${by.map(b => `<div style="background:var(--bg);border-radius:12px;padding:8px 0"><div class="sub">${b.s}</div><b>${b.done}</b><small class="muted">/${b.all}</small></div>`).join('')}</div>
    </section>
    <section class="stack-lg"><h2>称号</h2><div class="badges">
      ${badge(visited >= 1, 'はじめの<br>一歩', `${visited}/1`, 'lion')}
      ${badge(visited >= 10, '10園<br>たっせい', `${visited}/10`, 'penguin')}
      ${badge(rare >= 3, '珍獣<br>ハンター', `${rare}/3`, 'giraffe')}
      ${badge(doneRegions.length > 0, doneRegions.length ? `${esc(doneRegions[0])}<br>制覇` : '地方<br>制覇', '0', 'elephant')}
    </div></section>
    <section class="stack-lg"><h2>スタンプ帳</h2>
      ${regions.map(rg => {
        const l = zoos().filter(z => z.region === rg);
        const d = l.filter(z => isVisited(z.id)).length;
        return `<details class="rg" ${d ? 'open' : ''}><summary><span>${esc(rg)}</span><span class="sub">${d} / ${l.length}園</span></summary>
          <div class="stamp-grid">${l.map(z => `<a class="cell" href="#/zoo/${encodeURIComponent(z.id)}">${stampHtml(z.id, 84)}<span class="name">${esc(shortName(z))}</span></a>`).join('')}</div></details>`;
      }).join('')}
    </section>
  </main>${nav('rally')}`;
}

function viewSettings() {
  const unsynced = [...state.records.values()].filter(r => !r.synced).length;
  const last = sync.last ? new Date(sync.last) : null;
  const shared = IS_GAS || api.enabled;
  const share = shared ? `<section class="card stack-lg">
      <h3>みんなの記録（家族で共有）</h3>
      <p class="muted" style="margin:0">記録と写真はGoogleドライブに保存され、つながっている端末・ブラウザ・タブで同じ記録が見られます。開いたときと1分ごとに自動で読み込みます。</p>
      <div class="muted">記録：${state.records.size}園${unsynced ? ` · まだ送れていない記録：${unsynced}件` : ''}${last ? ` · 最終同期 ${last.getHours()}:${String(last.getMinutes()).padStart(2, '0')}` : ''}${sync.error ? `<br><span style="color:#C25A3A">同期できませんでした：${esc(sync.error)}</span>` : ''}</div>
      <button class="btn block" data-action="sync-now">今すぐ同期する</button>
      ${IS_GAS ? '' : `<button class="btn block ghost" data-action="invite">家族を招待する（リンクを送る）</button>
      <p class="credit" style="margin:0">招待リンクを開いた人は、記録を見たり付けたりできます。家族など信頼できる人だけに送ってください。</p>`}
    </section>` : `<section class="card stack">
      <h3>みんなの記録（家族で共有）</h3>
      <p class="muted" style="margin:0">いまの記録はこのブラウザの中だけにあります。家族から届いた<strong>招待リンク</strong>を開くと、同じ記録が見られるようになります。この端末の記録も、つながったときにみんなの記録へ送られます。</p>
      <p class="credit" style="margin:0">ホーム画面に追加したアプリで使っているときは、リンクを長押しでコピーして、ここに貼り付けてください。</p>
      <label class="field"><span>招待リンクを貼り付け</span><input id="join-input" class="input" type="url" autocomplete="off" placeholder="https://…#/join/…"></label>
      <button class="btn block" data-action="join-paste">つなぐ</button>
    </section>`;
  return `<main class="page top">
    <div class="row">${backBtn('#/home')}<h1 style="font-size:24px">設定</h1></div>
    ${share}
    <section class="card stack">
      <h3>データ</h3>
      <div class="muted">園のデータ：${zoos().length}園（${esc(state.data?.version || '')}版）</div>
      <button class="btn block ghost" data-action="reload-data" ${settings.apiUrl || IS_GAS ? '' : 'disabled'}>園のデータを読み直す</button>
    </section>
    ${IS_GAS ? '' : `<details class="card"><summary style="font-weight:800;cursor:pointer">詳しい設定（接続先）</summary><div class="stack-lg" style="margin-top:12px">
      <label class="field"><span>ウェブアプリURL</span><input id="api-url" class="input" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(settings.apiUrl)}"></label>
      <label class="field"><span>合言葉（API_KEY）</span><input id="api-key" class="input" type="password" autocomplete="off" value="${esc(settings.apiKey)}"></label>
      <button class="btn block ghost" data-action="save-settings">保存してつなぐ</button></div></details>`}
    <p class="credit">${MAP_CREDIT}。園の情報は各園の公式サイト・自治体資料・Wikipediaをもとにしています。写真はWikimedia Commonsの自由に使える写真で、撮影者とライセンスを各写真に表示しています。開園時間などは公式サイトで確認してください。</p>
  </main>`;
}

function viewNotFound() {
  return `<main class="page top"><div class="empty-state">${face('penguin', 80)}<p>ページが見つかりませんでした</p><a class="btn" href="#/home">ホームへ</a></div></main>`;
}

// ---------------------------------------------------------------- ルーター
function route() {
  const [, name = 'home', arg] = location.hash.replace(/^#/, '').split('/');
  const id = arg ? decodeURIComponent(arg) : '';
  switch (name) {
    case 'home': return viewHome();
    case 'search': return viewSearch();
    case 'zoo': return viewZoo(id);
    case 'zukan': return viewZukan();
    case 'animal': return viewAnimal(id);
    case 'route': return viewRoute(id);
    case 'record': return viewRecord(id);
    case 'stamp': return viewStamp(id);
    case 'album': return viewAlbum(id);
    case 'rally': return viewRally();
    case 'settings': return viewSettings();
    default: return viewNotFound();
  }
}

function render() {
  if (!state.data) return;
  const keepScroll = render.sameRoute === location.hash;
  const y = window.scrollY;
  try {
    app.innerHTML = route();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<main class="page top"><div class="empty-state">${face('penguin', 80)}<p>表示でエラーが起きました。<br>アプリを開き直すと直ることがあります。</p><button class="btn" data-action="hard-reload">読み込み直す</button></div></main>`;
    return;
  }
  bindInputs();
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  render.sameRoute = location.hash;
  app.querySelector('.chip-scroll [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function bindInputs() {
  const q = document.getElementById('q');
  if (q) {
    // 日本語入力の変換中は再描画しない（変換が切れるため）
    const update = () => { state.q = q.value; document.getElementById('results').innerHTML = searchResults(); };
    q.addEventListener('input', (ev) => { if (!ev.isComposing) update(); });
    q.addEventListener('compositionend', update);
  }
  const sel = document.getElementById('zoo-select');
  if (sel) sel.addEventListener('change', () => { state.draft.zooId = sel.value; render(); });
  const date = document.getElementById('date');
  if (date) date.addEventListener('change', () => { state.draft.date = date.value; });
  const memo = document.getElementById('memo');
  if (memo) memo.addEventListener('input', () => { state.draft.memo = memo.value; });
  const input = document.getElementById('photo-input');
  if (input) input.addEventListener('change', async () => {
    const files = [...input.files];
    if (!files.length) return;
    toast('写真を読み込んでいます…');
    for (const f of files) {
      try { state.draft.photos.push({ blob: await resizeImage(f), name: f.name }); } catch (e) { toast(`${f.name} を読めませんでした`); }
    }
    render();
  });
}

// ---------------------------------------------------------------- 操作
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'back') { ev.preventDefault(); if (history.length > 1 && !el.dataset.href) history.back(); else location.hash = el.dataset.href || '#/home'; }
  if (a === 'go') location.hash = el.dataset.href;
  if (a === 'hard-reload') { localStorage.removeItem('zn-data'); location.reload(); }
  if (a === 'locate') { await locate(); render(); }
  if (a === 'filter') { state.filter = el.dataset.value; render(); }
  if (a === 'region') { state.region = el.dataset.value; render(); }
  if (a === 'zukan-filter') { state.zukanFilter = el.dataset.value; render(); }
  if (a === 'wish') {
    const id = el.dataset.id;
    state.wish.has(id) ? state.wish.delete(id) : state.wish.add(id);
    localStorage.setItem('zn-wish', JSON.stringify([...state.wish]));
    render();
  }
  if (a === 'nearest') {
    const pos = await locate();
    if (pos) {
      const near = sortZoos(zoos())[0];
      if (near) { state.draft.zooId = near.id; toast(`${near.name}（${fmtKm(distanceKm(near))}）`); }
    }
    render();
  }
  if (a === 'remove-photo') { state.draft.photos.splice(Number(el.dataset.index), 1); render(); }
  if (a === 'save-record') await saveRecord();
  if (a === 'delete-record') {
    const id = el.dataset.id;
    if (!confirmDelete()) return;
    await db.remove(id);
    state.records.delete(id);
    if (api.enabled) api.remove(id).catch(() => {});
    notifyTabs();
    toast('記録を消しました');
    location.hash = '#/home';
  }
  if (a === 'save-album') await saveAlbumImage(el.dataset.id);
  if (a === 'save-settings') {
    settings.apiUrl = document.getElementById('api-url').value;
    settings.apiKey = document.getElementById('api-key').value;
    toast('保存しました');
    await refreshData(true);
    await fullSync({ silent: false });
    render();
  }
  if (a === 'reload-data') await refreshData(true);
  if (a === 'sync-all') await syncAll();
  if (a === 'restore') await restoreFromDrive();
  if (a === 'join-paste') {
    const v = (document.getElementById('join-input')?.value || '').trim();
    const key = v.includes('#/join/') ? v.split('#/join/')[1] : v;
    if (!key) { toast('招待リンクを貼り付けてください'); return; }
    await joinWithKey(key);
  }
  if (a === 'sync-now') { toast('同期しています…'); await fullSync({ silent: false }); if (!sync.error) toast('同期しました'); render(); }
  if (a === 'invite') {
    const url = `${location.origin}${location.pathname}#/join/${encodeURIComponent(settings.apiKey)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'ZOOLOG', text: 'ZOOLOGでいっしょに動物園の記録をつけよう。このリンクを開くと同じ記録が見られます。', url });
      else { await navigator.clipboard.writeText(url); toast('招待リンクをコピーしました'); }
    } catch (e) { if (e.name !== 'AbortError') { await navigator.clipboard?.writeText(url).catch(() => {}); toast('招待リンクをコピーしました'); } }
  }
});

// 記録を消すときだけ確認する（ブラウザ標準の確認ではなく2回押し）
let pendingDelete = 0;
function confirmDelete() {
  const now = Date.now();
  if (now - pendingDelete < 4000) { pendingDelete = 0; return true; }
  pendingDelete = now;
  toast('もう一度押すと記録を消します');
  return false;
}

async function saveRecord() {
  const d = state.draft;
  if (!d?.zooId) { toast('動物園をえらんでください'); return; }
  const prev = state.records.get(d.zooId);
  const record = {
    zooId: d.zooId,
    date: d.date || today(),
    memo: d.memo || '',
    photos: d.photos.map(p => ({ blob: p.blob, name: p.name || '' })),
    synced: false,
    driveIds: prev?.driveIds,
    serverUpdatedAt: prev?.serverUpdatedAt,
    createdAt: prev?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await db.put(record);
  state.records.set(d.zooId, record);
  state.draft = null;
  location.hash = prev ? `#/album/${encodeURIComponent(d.zooId)}` : `#/stamp/${encodeURIComponent(d.zooId)}`;
  notifyTabs();
  if (api.enabled) fullSync().then(() => { if (state.records.get(d.zooId)?.synced) toast('みんなの記録に保存しました'); });
}

async function postApi(body) {
  const res = await fetch(settings.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },  // プリフライトを避ける
    body: JSON.stringify({ key: settings.apiKey, ...body }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'error');
  return json;
}

async function syncRecord(record, silent = false) {
  try {
    const photos = [];
    for (let i = 0; i < record.photos.length; i++) {
      photos.push({ name: `${record.zooId}-${i + 1}.jpg`, mime: 'image/jpeg', base64: await blobToBase64(record.photos[i].blob) });
    }
    const json = await api.save({ recordId: record.zooId, zooId: record.zooId, date: record.date, memo: record.memo }, photos);
    if (!json.ok) throw new Error(json.error || 'error');
    record.synced = true;
    record.driveIds = json.photoIds;
    record.serverUpdatedAt = undefined;  // 次の読み込みでサーバーの更新日時を覚え直す
    await db.put(record);
    return true;
  } catch (e) {
    if (!silent) toast(`ドライブに保存できませんでした：${e.message}`);
    return false;
  }
}

async function syncAll() {
  const list = [...state.records.values()].filter(r => !r.synced);
  let ok = 0;
  for (const r of list) if (await syncRecord(r)) ok++;
  toast(`${ok}件をドライブに保存しました`);
  render();
}

// ---------------------------------------------------------------- みんなで同じ記録を見る（同期）
// タブどうし：同じ端末の別タブに「記録が変わった」と知らせる
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('zoolog') : null;
function notifyTabs() { bc?.postMessage('records'); }
bc?.addEventListener('message', async (e) => {
  if (e.data !== 'records') return;
  await loadRecords();
  if (!location.hash.startsWith('#/record')) render();
});

const splitIds = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map(s => String(s).trim()).filter(Boolean);
// サーバーの記録の「版」：保存のたびに写真のファイルIDが変わるので、ID・日付・ひとことで見分ける
const memoOf = (sv) => String(sv?.memo ?? sv?.text ?? '');
const svRev = (sv) => (sv ? [splitIds(sv.photoIds).join(','), String(sv.date || ''), memoOf(sv)].join('|') : '');
const sameIds = (x, y) => splitIds(x).join(',') === splitIds(y).join(',');

async function downloadPhotos(ids) {
  const out = [];
  for (const id of ids) {
    try { const pr = await api.photo(id); if (pr.ok) out.push({ blob: base64ToBlob(pr.base64, pr.mime), name: pr.name }); } catch (e) { /* 次へ */ }
  }
  return out;
}

// 同じ園の記録が、この端末とほかの端末の両方にあるときは、写真とひとことを合わせる
async function mergeFromServer(rec, sv) {
  const ids = splitIds(sv.photoIds);
  const theirs = await downloadPhotos(ids);
  rec.photos = [...theirs, ...(rec.photos || [])];
  const m1 = memoOf(sv).trim(), m2 = String(rec.memo || '').trim();
  rec.memo = m1 && m2 && m1 !== m2 ? `${m1}\n${m2}` : (m2 || m1);
  const d1 = String(sv.date || ''), d2 = String(rec.date || '');
  rec.date = d1 && d2 ? (d1 < d2 ? d1 : d2) : (d2 || d1);
  rec.mergedFrom = svRev(sv);  // 同じ内容を二重に合わせないように
  await db.put(rec);
}

async function loadPendingPhotos(rec) {
  rec.photos = await downloadPhotos(splitIds(rec.driveIds));
  rec.photosPending = false;
  await db.put(rec);
  state.records.set(rec.zooId, rec);
  notifyTabs();
  if (!location.hash.startsWith('#/record')) render();
}

const sync = { running: null, last: 0, error: '' };
async function fullSync({ silent = true } = {}) {
  if (!api.enabled) return;
  if (sync.running) return sync.running;
  const job = async () => {
    try {
      const pull = async () => {
        const json = await api.records();
        if (!json.ok) throw new Error(json.error || 'error');
        const rows = json.records.filter(r => r.zooId);
        return { rows, byZoo: new Map(rows.map(r => [r.zooId, r])) };
      };
      let { rows, byZoo } = await pull();
      let changed = false;

      // 1) この端末だけにある記録・変更を送る
      const dirty = [...state.records.values()].filter(r => !r.synced);
      for (const rec of dirty) {
        const sv = byZoo.get(rec.zooId);
        const su = svRev(sv);
        if (sv && !sameIds(rec.driveIds, sv.photoIds) && su !== rec.serverUpdatedAt && su !== rec.mergedFrom) await mergeFromServer(rec, sv);
        if (await syncRecord(rec, true)) changed = true;
      }
      if (dirty.length) ({ rows, byZoo } = await pull());

      // 2) ほかの端末で付けた記録・直した記録を取り込む
      const pending = [];
      for (const sv of rows) {
        const loc = state.records.get(sv.zooId);
        const su = svRev(sv);
        if (loc && !loc.synced) continue;
        if (loc && loc.serverUpdatedAt === su) continue;
        if (loc && sameIds(loc.driveIds, sv.photoIds) && loc.date === String(sv.date || '') && (loc.memo || '') === memoOf(sv)) {
          loc.serverUpdatedAt = su; await db.put(loc); continue;
        }
        const ids = splitIds(sv.photoIds);
        const keep = loc && sameIds(loc.driveIds, ids) && loc.photos?.length ? loc.photos : null;
        const rec = {
          zooId: sv.zooId, date: String(sv.date || ''), memo: memoOf(sv), photos: keep || [],
          driveIds: ids, synced: true, serverUpdatedAt: su, photosPending: !keep && ids.length > 0,
          createdAt: loc?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
        };
        await db.put(rec);
        state.records.set(rec.zooId, rec);
        if (rec.photosPending) pending.push(rec);
        changed = true;
      }

      // 3) ほかの端末で消された記録を消す
      for (const loc of [...state.records.values()]) {
        if (loc.synced && loc.serverUpdatedAt !== undefined && !byZoo.has(loc.zooId)) {
          await db.remove(loc.zooId); state.records.delete(loc.zooId); changed = true;
        }
      }
      sync.last = Date.now(); sync.error = '';
      if (changed) { notifyTabs(); if (!location.hash.startsWith('#/record')) render(); }
      for (const rec of pending) await loadPendingPhotos(rec);
    } catch (e) {
      sync.error = e.message;
      if (!silent) toast(`みんなの記録と同期できませんでした：${e.message}`);
    } finally {
      sync.running = null;
    }
  };
  // 同じ端末のほかのタブと同時に同期しないように順番待ちする
  sync.running = navigator.locks ? navigator.locks.request('zoolog-sync', job) : job();
  return sync.running;
}

// 画面に戻ったとき・1分ごとに、ほかの人の記録を取り込む
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - sync.last > 15000) fullSync(); });
setInterval(() => { if (document.visibilityState === 'visible') fullSync(); }, 60000);

// 家族の招待リンク（#/join/合言葉）を開いたとき
async function joinWithKey(key) {
  settings.apiKey = decodeURIComponent(key);
  history.replaceState(null, '', location.pathname + location.search + '#/home');
  toast('みんなの記録につなぎました。読み込んでいます…');
  render();
  await fullSync({ silent: false });
  if (!sync.error) toast(`みんなの記録：${state.records.size}園`);
}

async function restoreFromDrive(silent = false) {
  try {
    if (!silent) toast('ドライブから読み込んでいます…');
    const json = await api.records();
    if (!json.ok) throw new Error(json.error);
    let n = 0;
    for (const row of json.records) {
      if (!row.zooId || state.records.has(row.zooId)) continue;
      const ids = String(row.photoIds || '').split(',').filter(Boolean);
      const photos = [];
      for (const id of ids) {
        const pr = await api.photo(id);
        if (pr.ok) photos.push({ blob: base64ToBlob(pr.base64, pr.mime), name: pr.name });
      }
      const rec = { zooId: row.zooId, date: String(row.date || ''), memo: row.memo || '', photos, synced: true, driveIds: ids, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      await db.put(rec);
      state.records.set(rec.zooId, rec);
      n++;
    }
    if (!silent || n) toast(`${n}件の記録をドライブから読み込みました`);
    if (n) render();
  } catch (e) {
    if (!silent) toast(`復元できませんでした：${e.message}`);
  }
}

// アルバムを1枚の画像にして保存・共有
async function saveAlbumImage(zooId) {
  const z = zooById(zooId), r = state.records.get(zooId);
  if (!z || !r?.photos?.length) return;
  await document.fonts?.ready;
  const W = 1080, H = 1350, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const font = (w, s) => `${w} ${s}px 'M PLUS Rounded 1c', sans-serif`;
  ctx.fillStyle = '#FBF6EE'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FFF6EA'; roundRect(ctx, 48, 48, W - 96, H - 96, 40); ctx.fill();
  ctx.fillStyle = '#34304A'; ctx.textAlign = 'center';
  ctx.font = font(800, 60); ctx.fillText(`${shortName(z)}のおもいで`, W / 2, 170);
  ctx.font = font(700, 34); ctx.fillStyle = '#6E6981'; ctx.fillText(`${fmtDate(r.date)} · ${z.name}`, W / 2, 225);
  const ph = r.photos.slice(0, 6);
  const cols = ph.length <= 2 ? ph.length : ph.length === 4 ? 2 : 3;
  const rows = Math.ceil(ph.length / cols);
  const cell = cols === 3 ? 290 : cols === 2 ? 400 : 620;
  const gap = 40, gridW = cols * cell + (cols - 1) * gap;
  const top = 290, tapes = ['rgba(242,195,107,0.85)', 'rgba(158,214,196,0.9)', 'rgba(245,180,155,0.85)', 'rgba(184,178,227,0.9)'];
  for (let i = 0; i < ph.length; i++) {
    const bmp = await createImageBitmap(ph[i].blob);
    const c = i % cols, rw = Math.floor(i / cols);
    const x = (W - gridW) / 2 + c * (cell + gap), y = top + rw * (cell + 70 + gap);
    ctx.save();
    ctx.translate(x + cell / 2, y + cell / 2);
    ctx.rotate(([-3, 2, -1, 3, -2, 1][i] * Math.PI) / 180);
    ctx.shadowColor = 'rgba(52,48,74,0.18)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-cell / 2 - 14, -cell / 2 - 14, cell + 28, cell + 60);
    ctx.shadowColor = 'transparent';
    const s = Math.max(cell / bmp.width, cell / bmp.height);
    const sw = cell / s, sh = cell / s;
    ctx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, -cell / 2, -cell / 2, cell, cell);
    ctx.fillStyle = tapes[i % 4]; ctx.rotate(0.06); ctx.fillRect(-55, -cell / 2 - 34, 110, 36);
    ctx.restore();
  }
  // スタンプ
  const sc = stampColor(zooId), cx = W - 200, cy = Math.min(H - 190, top + rows * (cell + 70 + gap) + 60);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.17);
  ctx.strokeStyle = sc; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = sc; ctx.textAlign = 'center';
  ctx.font = font(700, 22); ctx.fillText(z.pref, 0, -40);
  ctx.font = font(800, 40); ctx.fillText(shortName(z), 0, 15);
  ctx.font = font(700, 22); ctx.fillText(fmtDate(r.date), 0, 55);
  ctx.restore();
  ctx.fillStyle = '#6E6981'; ctx.font = font(700, 26); ctx.textAlign = 'left'; ctx.fillText('ZOOLOG', 96, H - 96);

  const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.9));
  const file = new File([blob], `${z.id}-${r.date}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: `${z.name}のおもいで` }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------------------------------------------------------------- 起動
window.addEventListener('hashchange', () => {
  const join = location.hash.match(/^#\/join\/(.+)$/);
  if (join) { joinWithKey(join[1]); return; }
  if (!location.hash.startsWith('#/record')) state.draft = null;
  render();
});

(async function start() {
  if (!location.hash) location.hash = '#/home';
  const join = location.hash.match(/^#\/join\/(.+)$/);
  if (join) { settings.apiKey = decodeURIComponent(join[1]); history.replaceState(null, '', location.pathname + location.search + '#/home'); }
  await Promise.all([loadData(), loadRecords()]);
  render();
  if (IS_GAS) {
    // 別の端末で付けた記録を取り込み、この端末で未保存の記録を送る
    await restoreFromDrive(true);
    const pending = [...state.records.values()].filter(r => !r.synced);
    for (const r of pending) await syncRecord(r);
  } else if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.ready.then(() => setTimeout(prefetchPhotos, 2500));
  }
  if (!IS_GAS && api.enabled) {
    if (join) toast('みんなの記録につなぎました。読み込んでいます…');
    await fullSync({ silent: !join });
    if (join && !sync.error) toast(`みんなの記録：${state.records.size}園`);
  }
})();
