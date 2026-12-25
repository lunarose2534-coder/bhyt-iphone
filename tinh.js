// Các mục tính riêng. Ô nhập, cách tính, câu chữ và số trang nguồn đều do phần mềm trong gói đưa ra; tệp này chỉ vẽ, gửi số đi và hiện kết quả.
// Một chỉ số nhập ở mục này thì mục khác cũng thấy. Số chỉ nằm trong bộ nhớ, đóng ứng dụng là mất.
import {tao, nut, chonMot} from './ve.js';

export function moTinh({hoi, trang, tom, khiChup, khiSua, khiXoa, khiNap, veRa}) {
  let mau = null, vi = 'dang_mo', the = null, muc = null, lan = 0, hen = 0, dangTinh = Promise.resolve(), oKq, oRa, nutXoa, hang = {};          // the: thẻ đang mở, muc: mục đang mở trong thẻ ấy
  const gt = {}, conDangMo = {};           // gt: {khóa ô: {so, don_vi} hoặc {chon}, thêm anh: mã phiếu chụp đã cho ra số này, luc: giờ của phiếu ấy}
  const coGi = k => !!(gt[k]?.so || gt[k]?.chon);
  const khoa = m => m.nhom.flatMap(n => n.o), tim = k => mau.muc.find(m => m.khoa === k);
  const chon = k => gt[k]?.chon ?? mau.o[k].san;
  const coSo = () => Object.keys(gt).some(coGi);

  // ---------------------------------------------------------------- ô nhập
  function dat(k, g) {
    gt[k] = {...g, anh: gt[k]?.anh};         // số gõ lại vẫn thuộc phiếu cũ, để bệnh án từ ảnh sửa theo
    khiSua(k, {...g, anh: gt[k].anh || (k === 'loai_mau' ? gt.ph?.anh : undefined)});
    hang[k]?.classList.remove('tu_anh');
    anHien(); tinh();
  }
  function oSo(k, o) {
    const g = gt[k] || {}, id = 'o_' + k;
    const dv = o.don_vi.length > 1 ? tao('select', {className: 'dv', 'aria-label': 'Đơn vị của ' + o.ten}, ...o.don_vi.map(d => tao('option', {value: d, textContent: d}))) : tao('span', {className: 'dv', textContent: o.don_vi[0]});
    const nhap = tao('input', {id, inputMode: 'decimal', autocomplete: 'off', enterKeyHint: 'done', value: g.so || '', 'aria-describedby': 'sai_' + k});
    if (dv.options) dv.value = o.don_vi.includes(g.don_vi) ? g.don_vi : o.don_vi[0];
    const gui = () => dat(k, {so: nhap.value.trim(), don_vi: dv.options ? dv.value : o.don_vi[0]});
    nhap.oninput = gui; nhap.onkeydown = e => { if (e.key === 'Enter') nhap.blur(); };
    if (dv.options) dv.onchange = gui;
    return tao('div', {className: 'o' + (g.luc && g.so ? ' tu_anh' : '') + (o.don_vi.some(d => d.length > 8) ? ' rong' : '')}, tao('label', {htmlFor: id, textContent: o.ten}), nhap, dv, o.phu && tao('small', {textContent: o.phu}), tao('p', {className: 'sai', id: 'sai_' + k, hidden: true}));
  }
  function oChon(k, o) {
    const dang = chon(k), it = o.cac.length <= 3 && o.cac.every(c => c.ten.length < 20);
    const c = it ? chonMot(o.cac, dang, v => dat(k, {chon: v}), {ten: o.ten, giu: !!o.san})
      : tao('select', {className: 'day', 'aria-label': o.ten, onchange: e => dat(k, {chon: e.target.value})}, tao('option', {value: '', textContent: 'Chọn'}), ...o.cac.map(x => tao('option', {value: x.gt, textContent: x.ten, selected: x.gt === dang})));
    return tao('div', {className: 'o doc'}, tao('span', {className: 'nhan', textContent: o.ten}), c, o.phu && tao('small', {textContent: o.phu}));
  }
  function anHien() {
    for (const [k, [kia, tri]] of Object.entries(mau.kem)) if (hang[k]) hang[k].hidden = chon(kia) !== tri;
    nutXoa.hidden = !coSo();
  }

  // ---------------------------------------------------------------- kết quả
  const dong = h => tao('li', {className: h.muc || ''}, tao('span', {textContent: h.ten}), tao('b', {textContent: h.tri}), h.phu && tao('small', {textContent: h.phu}));
  function veKq(r) {
    for (const k in hang) { const p = hang[k].querySelector('.sai'); if (p) { p.textContent = r.sai[k] || ''; p.hidden = !r.sai[k]; } }
    oKq.replaceChildren(...[
      r.dau && tao('div', {className: 'ket ' + (r.dau.muc || ''), role: 'status'}, tao('b', {textContent: r.dau.chu}), r.dau.phu && tao('span', {textContent: r.dau.phu})),
      ...r.canh_bao.map(c => tao('p', {className: 'canh', textContent: c})),
      r.thieu.length > 0 && tao('p', {className: 'thieu'}, 'Còn thiếu: ', ...r.thieu.map(t => t.o ? nut(t.ten, '', () => toi(t.o)) : t.ten + ' ')),
      khacGio() && tao('p', {className: 'nhe', textContent: khacGio()}),
      ...r.khoi.map(b => tao('section', {}, tao('h3', {textContent: b.ten}), b.cau ? tao('ul', {className: 'cau'}, ...b.cau.map(c => tao('li', {textContent: c}))) : tao('ul', {className: 'bang ' + (b.kieu || '')}, ...b.hang.map(dong)))),
      r.nguon.length > 0 && tao('details', {}, tao('summary', {textContent: 'Nguồn'}), tao('ul', {className: 'cau'}, ...r.nguon.map(c => tao('li', {textContent: c})))),
      r.ghi_chu && tao('p', {className: 'nhe', textContent: r.ghi_chu}),
    ].filter(Boolean));
    oKq.hidden = !oKq.childElementCount; thieu = r.thieu; veTom(r.dau);
  }
  // Số của mục này lấy từ các phiếu khác giờ thì nói rõ, vì phần lớn phép tính cần số đo cùng một lúc.
  function khacGio() {
    const luc = new Map();
    for (const k of khoa(tim(muc))) if (gt[k]?.luc && coGi(k) && !hang[k].hidden) luc.set(gt[k].luc, [...luc.get(gt[k].luc) || [], mau.o[k].ten]);
    return luc.size > 1 ? 'Số lấy từ phiếu khác giờ. ' + [...luc].map(([l, ten]) => `${l}: ${ten.join(', ')}.`).join(' ') : '';
  }
  // Đưa tới một ô cần điền
  function toi(k) {
    const h = hang[k]; if (!h) return;
    h.scrollIntoView({behavior: 'smooth', block: 'center'}); h.classList.add('can'); setTimeout(() => h.classList.remove('can'), 2500);
    h.querySelector('input')?.focus({preventScroll: true});
  }
  // Kết quả nằm dưới các ô nhập, nên khi chưa cuộn tới thì nhắc lại dòng chính ở ngay trên các thẻ.
  let trongMan = false, dauNay = null, thieu = [];
  const mat = new IntersectionObserver(([x]) => { trongMan = x.isIntersecting; veTom(dauNay); }, {rootMargin: '0px 0px -120px'});
  function veTom(dau) { dauNay = dau; tom.hidden = !dau || trongMan || trang.hidden; if (dau) { tom.className = 'ket ' + (dau.muc || ''); tom.textContent = dau.chu; } }
  const xemKetQua = () => oKq?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const denKetQua = () => !dauNay && thieu[0]?.o ? toi(thieu[0].o) : xemKetQua();          // chưa tính được vì thiếu số thì đưa tới đúng ô thiếu
  tom.onclick = xemKetQua;
  function tinh(cho = 300) {
    clearTimeout(hen);
    const nay = ++lan, ten = muc, du = {};
    for (const k of khoa(tim(ten))) { const o = mau.o[k]; if (coGi(k)) du[k] = gt[k]; else if (o.san) du[k] = {chon: o.san}; }
    if (!khoa(tim(ten)).some(coGi)) { oKq.hidden = true; thieu = []; veTom(null); return Promise.resolve(); }
    return dangTinh = new Promise(xong => {
      hen = setTimeout(async () => {
        const cham = setTimeout(() => { if (nay === lan && oKq.hidden) { oKq.replaceChildren(tao('p', {className: 'nhe', textContent: 'Đang tính…', role: 'status'})); oKq.hidden = false; } }, 500);
        try { const r = await hoi('tinh', {muc: ten, gt: du}); if (nay === lan) veKq(r); }
        catch (e) { if (nay === lan) { oKq.replaceChildren(tao('p', {className: 'canh', textContent: 'Chưa tính được: ' + e.message})); oKq.hidden = false; } }
        clearTimeout(cham); xong();
      }, cho);
    });
  }

  // ---------------------------------------------------------------- vẽ trang
  function xoa() { for (const k in gt) delete gt[k]; if (mau && the) ve(); }
  function ve() {
    const m = tim(muc), anhEm = m.cha ? mau.muc.filter(x => x.cha === m.cha) : [];
    hang = {}; oKq = tao('section', {className: 'kq', hidden: true}); oRa = tao('div', {className: 'ra_nen'});
    nutXoa = nut('Xóa số', 'chu', khiXoa);
    trang.replaceChildren(...[
      tao('header', {}, tao('h1', {textContent: m.cha ? mau.cha[m.cha] : m.ten}), nutXoa),
      anhEm.length > 0 && chonMot(anhEm.map(x => ({gt: x.khoa, ten: x.ten})), muc, k => { muc = conDangMo[m.cha] = k; ve(); }, {ten: mau.cha[m.cha], giu: true}),
      tao('p', {className: 'nhe', textContent: m.mo_ta}),
      m.chup && tao('div', {className: 'chup'}, nut('Chụp ảnh', 'chinh', () => khiChup('may_anh')), nut('Chọn ảnh', '', () => khiChup('thu_vien')), tao('small', {textContent: m.chup})),
      ...m.nhom.map(n => tao('section', {className: 'khoi'}, tao('h2', {textContent: n.ten}), ...n.o.map(k => hang[k] = (mau.o[k].kieu === 'so' ? oSo : oChon)(k, mau.o[k])))),
      oKq, oRa,
    ].filter(Boolean));
    mat.disconnect(); trongMan = false; thieu = []; veTom(null); mat.observe(oKq);
    anHien(); veRa(oRa);
    return tinh(0);
  }
  function veVang() {
    const cau = {dang_mo: 'Đang chuẩn bị phần mềm, khoảng nửa phút…', chua_co: 'Chưa có phần mềm trong máy.', cu: 'Cần nạp bản phần mềm mới để dùng mục này.'}[vi];
    veTom(null);
    trang.replaceChildren(tao('header', {}, tao('h1', {textContent: {khi_mau: 'Khí máu', thang_diem: 'Thang điểm', bom_tiem: 'Bơm tiêm điện'}[the]})),
      tao('section', {className: 'khoi'}, tao('p', {textContent: cau}), vi !== 'dang_mo' && nut('Chọn tệp phần mềm', 'chinh', khiNap)));
  }

  return {
    // mẫu ô nhập đọc từ gói; null kèm lý do khi chưa dùng được
    nap(m, lyDo) { mau = m; vi = lyDo; if (the && !trang.hidden) this.mo(the); },
    // ``ten`` là một mục hoặc tên chung của một nhóm mục
    mo(ten) {
      the = ten;
      if (!mau) return veVang();
      muc = tim(ten) ? ten : conDangMo[ten] ||= mau.muc.find(m => m.cha === ten).khoa;
      return ve();
    },
    // số đã soát từ một phiếu chụp → điền vào mọi mục có ô ấy
    dien(so, anh, luc) {
      for (const s of so) for (const k of mau.mot_mau[s.khoa] || []) delete gt[k];
      for (const s of so) if (mau.o[s.khoa]) gt[s.khoa] = {...(s.chon ? {chon: s.chon} : {so: s.so, don_vi: s.don_vi}), anh, luc};
      for (const {o, khoang, dat: [k, v]} of mau.keo_theo) { const x = parseFloat(so.find(s => s.khoa === o)?.so?.replace(',', '.')); if (khoang.some(([a, b]) => x > a && x <= b)) gt[k] = {chon: v, anh, luc}; }
      if (the && !trang.hidden) this.mo(the);
    },
    datTuoi(so) { gt.tuoi = {so, don_vi: 'năm'}; },
    coAnh: id => Object.values(gt).some(g => g.anh === id),
    tomTat: () => Object.keys(gt).filter(k => gt[k].so).slice(0, 5).map(k => `${mau.o[k].ten} ${gt[k].so}`).join(', '),
    coSo, xoa, lay: k => gt[k], xong: () => Promise.race([dangTinh, new Promise(ok => setTimeout(ok, 5000))]), veRa: () => oRa && veRa(oRa), denKetQua,
  };
}
