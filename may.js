// Luồng riêng chạy Python ngay trong máy. Nạp xong thì khóa mọi đường gọi mạng rồi mới nhận hồ sơ.
import {loadPyodide} from './py/pyodide.mjs';

let py, cau;
const bao = (loai, them = {}, chuyen = []) => postMessage({loai, ...them}, chuyen);

function khoaMang() {
  const cam = () => { throw new Error('MANG_BI_CHAN'); };
  for (const ten of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts'])
    if (ten in self) Object.defineProperty(self, ten, {value: cam, writable: false, configurable: false});
}

async function moMay(goi) {
  py = await loadPyodide({indexURL: new URL('./py/', import.meta.url).href, env: {HOME: '/nha', PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1'}, stdout() {}, stderr() {}});
  await py.loadPackage('lxml', {messageCallback() {}});
  for (const ten of await (await fetch('./py/banh.json')).json())
    py.unpackArchive(await (await fetch('./py/' + ten)).arrayBuffer(), 'wheel');
  khoaMang();
  for (const t of ['/nha', '/vao', '/ra']) py.FS.mkdirTree(t);
  py.FS.writeFile('/goi.zip', new Uint8Array(goi), {canOwn: true});  // dùng thẳng vùng nhớ này, không chép thêm một bản
  cau = py.runPython(`
import hashlib, json, os, zipfile
os.chdir('/nha')
def mo_goi():
    with zipfile.ZipFile('/goi.zip') as z:
        ghi = json.loads(z.read('GOI.json'))
        if ghi.get('dinh_dang') != 'bhyt-iphone-goi/1':
            raise ValueError('GOI_SAI_DINH_DANG')
        if sorted(ghi['tep']) != sorted(n for n in z.namelist() if n != 'GOI.json'):
            raise ValueError('GOI_THIEU_HOAC_THUA_TEP')
        for ten, sha in ghi['tep'].items():
            phan = ten.split('/')
            if phan[0] not in ('phan_mem', 'nha') or '..' in phan or '' in phan:
                raise ValueError('GOI_SAI_DUONG_DAN')
            raw = z.read(ten)
            if hashlib.sha256(raw).hexdigest() != sha:
                raise ValueError('GOI_SAI_MA_BAM')
            os.makedirs('/' + '/'.join(phan[:-1]), exist_ok=True)
            with open('/' + ten, 'wb') as f:
                f.write(raw)
    os.remove('/goi.zip')
    return ghi['ban'], '; '.join(ghi.get('thieu', []))
ban, thieu = mo_goi()
import sys
sys.path[:0] = ['/phan_mem/ios/python']
import bhyt_iphone, chay_thu_toan_bo
def chay(bao):
    return json.dumps(bhyt_iphone.chay('/vao', '/ra', lambda t: bao(json.dumps(t))), ensure_ascii=False)
{'ban': ban, 'thieu': thieu, 'chay': chay, 'don': lambda: bhyt_iphone.don('/vao', '/ra')}
`);
  bao('san_sang', {ban: cau.get('ban'), thieu: cau.get('thieu')});
}

function raHoSo(tep) {
  cau.get('don')();
  for (const {duong, noi_dung} of tep) {
    const d = '/vao/' + duong;
    py.FS.mkdirTree(d.slice(0, d.lastIndexOf('/')));
    py.FS.writeFile(d, new Uint8Array(noi_dung));
  }
  try {
    const kq = JSON.parse(cau.get('chay')(t => bao('tien_do', {tin: JSON.parse(t)})));
    if (!kq.ok) return bao('khong_chay', {loi: kq.loi});
    const kem = kq.tep.map(ten => ({ten, noi_dung: py.FS.readFile(kq.thu_muc + '/' + ten).buffer}));
    bao('xong', {luot: kq.luot, ban: kq.ban, ho_so: kq.ho_so, html: kq.bao_cao, kem}, kem.map(k => k.noi_dung));
  } finally {
    cau.get('don')();
  }
}

self.onmessage = async ({data}) => {
  try {
    if (data.viec === 'mo') await moMay(data.goi);
    else raHoSo(data.tep);
  } catch (e) {
    bao(data.viec === 'mo' ? 'khong_mo' : 'khong_chay', {loi: String(e && e.message || e).trim().split('\n').pop()});
  }
};
