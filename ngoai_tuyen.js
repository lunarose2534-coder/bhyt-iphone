// Giữ toàn bộ vỏ ứng dụng trong máy để mở được khi không có mạng. BAN và TEP do dung_vo.py điền.
const BAN = "7add5634ebf8109a", TEP = ["./", "bieu_tuong_180.png", "bieu_tuong_512.png", "index.html", "kho.js", "kieu.css", "may.js", "py/banh.json", "py/et_xmlfile-2.0.0-py3-none-any.whl", "py/lxml-6.1.3-cp314-cp314-pyemscripten_2026_0_wasm32.whl", "py/openpyxl-3.1.5-py2.py3-none-any.whl", "py/pyodide-lock.json", "py/pyodide.asm.mjs", "py/pyodide.asm.wasm", "py/pyodide.mjs", "py/pypdf-6.21.4-py3-none-any.whl", "py/python_docx-1.2.0-py3-none-any.whl", "py/python_stdlib.zip", "py/typing_extensions-4.15.0-py3-none-any.whl", "ung_dung.js", "ung_dung.webmanifest", "xem.html"];
self.addEventListener('install', e => e.waitUntil(caches.open(BAN).then(k => k.addAll(TEP.map(t => new Request(t, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(c => Promise.all(c.filter(x => x !== BAN).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(BAN).then(k => k.match(e.request, {ignoreSearch: true})).then(c => c || fetch(e.request)));
});
