// 端末内の保存（IndexedDB）。記録は1園につき1件、id は園id
const DB_NAME = 'zoonote';
const STORE = 'records';
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('no indexedDB')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'zooId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

// IndexedDB が使えない環境（一部のブラウザ設定など）では、メモリに置くだけにする
const memory = new Map();
let useMemory = false;

function tx(mode, fn) {
  if (useMemory) return Promise.resolve(memFallback(fn));
  return open().catch(() => { useMemory = true; return null; }).then(db => db ? new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const result = fn(store);
    t.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
    t.onerror = () => reject(t.error);
  }) : memFallback(fn));
}

function memFallback(fn) {
  const fake = {
    getAll: () => ({ result: [...memory.values()] }),
    get: (k) => ({ result: memory.get(k) }),
    put: (v) => { memory.set(v.zooId, v); return { result: v.zooId }; },
    delete: (k) => { memory.delete(k); return { result: undefined }; },
  };
  const r = fn(fake);
  return r && 'result' in r ? r.result : r;
}

export const db = {
  all: () => tx('readonly', s => s.getAll()),
  get: (zooId) => tx('readonly', s => s.get(zooId)),
  put: (record) => tx('readwrite', s => s.put(record)),
  remove: (zooId) => tx('readwrite', s => s.delete(zooId)),
};

// 写真を長辺 maxSize に縮めて JPEG にする
export async function resizeImage(file, maxSize = 1600, quality = 0.82) {
  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
}

async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* 下の方法で読む */ }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export function base64ToBlob(b64, mime = 'image/jpeg') {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
