// Soát một tờ điều trị đọc từ ảnh. Chỗ nào máy chưa chắc thì hiện mảnh ảnh để bác sĩ nhìn lại; mọi chữ khác sửa được ngay trong ô, có ảnh của cả ô để so.
import {$, hien, tao, nut, chonMot, manh} from './ve.js';

const O = [['dien_bien', 'Diễn biến'], ['y_lenh', 'Y lệnh']], NET_VUA = .28, NHIEU = 14, CHU_NHO = .0145;          // nét dưới mức này thì hay sai; nhiều chỗ chưa chắc hơn mức này thì chụp lại nhanh hơn là soát; chữ thấp hơn mức này (so với bề ngang ảnh) thì hay sai dấu
export const NET_KEM = .24;          // dưới mức này thì không dùng được
const lucNao = m => `lúc ${m.gio} ngày ${m.ngay.slice(0, 5)}`;

// Những khung cần cắt từ ảnh; ``dat`` nhận mảnh đã cắt
const khungO = m => O.flatMap(([t]) => [...m[t].nghi.map(n => [n.canh, 'chu', b => { n.manh = b; }]), ...(m[t].khung ? [[m[t].khung, 'o', b => { m[t].manh = b; }]] : [])]);
export const khungCan = r => [...r.chan_doan.nghi.map(n => [n.canh, 'chu', b => { n.manh = b; }]),
  ...r.muc.flatMap(m => [...m.khung_gio.map((k, i) => [k, 'chu', b => { (m.manh_gio ||= [])[i] = b; }]), ...khungO(m), ...(m.noi ? khungO(m.noi) : [])])];

// Một ô chữ sửa được, kèm danh sách chỗ cần nhìn lại. Sửa ở chỗ cần xem hay sửa thẳng trong ô thì bên kia đổi theo.
// ``xem``: {them(phần tử), bo(phần tử)} đếm những chỗ còn phải nhìn.
function oChu(ten, du, xem, goiY) {
  let chu = du.chu;
  const o = tao('textarea', {'aria-label': ten, rows: 1, value: chu, autocomplete: 'off', spellcheck: false, placeholder: goiY || ''}), cho = du.nghi.map(n => ({n, a: n.o[0], b: n.o[1]}));
  const gian = () => { o.style.height = 'auto'; o.style.height = o.scrollHeight + 2 + 'px'; }, phang = s => s.replace(/\n/g, ' ');
  const ve = x => { x.quanh.replaceChildren((x.a > 20 ? '…' : '') + phang(chu.slice(Math.max(0, x.a - 20), x.a)), tao('b', {textContent: phang(chu.slice(x.a, x.b)) || '␣'}), phang(chu.slice(x.b, x.b + 16)) + (chu.length > x.b + 16 ? '…' : '')); };
  const thay = (x, moi) => {
    const lech = moi.length - (x.b - x.a); chu = chu.slice(0, x.a) + moi + chu.slice(x.b);
    for (const y of cho) if (y !== x && y.a >= x.b) { y.a += lech; y.b += lech; }
    x.b = x.a + moi.length; o.value = chu; gian(); cho.forEach(ve); roi(x);
  };
  const roi = x => { xem.bo(x.li); x.li.classList.add('da_xem'); };
  for (const x of cho) {
    const cu = chu.slice(x.a, x.b), dai = cu.length > 22;
    x.quanh = tao('p', {className: 'quanh'});
    x.nhap = !dai && tao('input', {value: cu, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'done', 'aria-label': `Chữ ở chỗ này, ${ten.toLowerCase()}`, oninput: e => thay(x, e.target.value), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }});
    x.li = tao('li', {className: 'co'}, manh(x.n.manh, 'manh'), x.quanh, tao('p', {className: 'ly_do', textContent: x.n.co + (dai ? ' Sai thì sửa trong ô bên dưới.' : '')}),
      tao('div', {className: 'hai_nut'}, x.nhap, ...x.n.khac.filter(k => k !== cu).slice(0, 2).map(k => nut(k, 'goi_y', () => { if (x.nhap) x.nhap.value = k; thay(x, k); })), nut('Đúng rồi', '', () => roi(x))));
    ve(x); xem.them(x.li);
  }
  o.oninput = () => {
    const moi = o.value, ngan = Math.min(chu.length, moi.length); let d = 0, c = 0;
    while (d < ngan && chu[d] === moi[d]) d++;
    while (c < ngan - d && chu[chu.length - 1 - c] === moi[moi.length - 1 - c]) c++;
    const het = chu.length - c, lech = moi.length - chu.length; chu = moi;
    for (const x of cho) {
      if (x.a >= het) { x.a += lech; x.b += lech; }
      else if (x.b > d) { x.a = Math.min(x.a, d); x.b = Math.max(x.a, x.b + lech); if (x.nhap) x.nhap.value = chu.slice(x.a, x.b); roi(x); }
      ve(x);
    }
    gian();
  };
  return {
    gian, lay: () => chu.trim(),
    khung: tao('div', {className: 'o_chu'}, tao('h3', {textContent: ten + (cho.length ? `, cần xem lại ${cho.length} chỗ` : '')}), cho.length > 0 && tao('ul', {className: 'ds_nghi'}, ...cho.map(x => x.li)), o,
      du.manh && tao('details', {}, tao('summary', {textContent: 'Xem ảnh để so'}), manh(du.manh, 'ca_o'))),
  };
}

// ``nguoi``: {tuoi, gioi, chan_doan} đang có; ``dangCo``: mô tả người bệnh đang giữ khi phải hỏi ảnh này của ai. Tuổi hay giới trên ảnh lệch với người đang giữ thì cũng hỏi.
// → {khac, tuoi, gioi, chan_doan, muc: [...]}
export function soatTo(r, {nguoi, dangCo, thu, tong, khiChupLai, thieuBo}) {
  return new Promise(ok => {
    const moTa = [nguoi.tuoi && nguoi.tuoi + ' tuổi', nguoi.gioi?.toLowerCase()].filter(Boolean).join(', '), lech = !dangCo && moTa && [r.tuoi && nguoi.tuoi && r.tuoi !== nguoi.tuoi && `tuổi trên ảnh là ${r.tuoi}`, r.gioi && nguoi.gioi && r.gioi !== nguoi.gioi && `giới trên ảnh là ${r.gioi.toLowerCase()}`].filter(Boolean).join(', ');
    if (lech) dangCo = moTa;
    const cu = dangCo ? {} : nguoi, tt = {cung: dangCo ? '' : 'cung', gioi: r.gioi || cu.gioi || ''}, cuoi = $('soat_dung'), phan = [], conCd = new Set();
    const con = () => [...conCd, ...phan.flatMap(p => p.con())], dem = () => {          // những chỗ bác sĩ còn phải nhìn
      const n = con().length + !tt.cung, dung = phan.filter(p => !p.bo).length;
      cuoi.textContent = !tt.cung ? 'Chọn người bệnh ở trên' : n ? `Còn ${n} chỗ cần xem` : dung ? `Đưa ${dung} lần ghi vào bệnh án` : 'Không có lần ghi nào để dùng';
      cuoi.classList.toggle('cho', n > 0); cuoi.disabled = !n && !dung;
    }, vao = tap => ({them: li => { tap.add(li); }, bo: li => { tap.delete(li); dem(); }});

    // ---------------------------------------------------------------- người bệnh
    const tuoi = tao('input', {id: 'to_tuoi', inputMode: 'decimal', autocomplete: 'off', enterKeyHint: 'done', value: r.tuoi || cu.tuoi || ''}), oGioi = chonMot([{gt: 'Nam', ten: 'Nam'}, {gt: 'Nữ', ten: 'Nữ'}], tt.gioi, v => { tt.gioi = v; }, {ten: 'Giới'});
    const cd = oChu('Chẩn đoán', r.chan_doan, vao(conCd), cu.chan_doan ? 'Ảnh này không ghi, giữ chẩn đoán đang có' : 'Chưa thấy trên ảnh');
    const giuCd = cu.chan_doan && r.chan_doan.chu && cu.chan_doan.trim() !== r.chan_doan.chu && tao('p', {className: 'nhe', textContent: 'Bệnh án đang ghi: ' + cu.chan_doan});
    const nguoiNao = dangCo && tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Ảnh này của ai?'}), tao('p', {textContent: `Ứng dụng đang giữ số của một người bệnh: ${dangCo}.${lech ? ` Nhưng ${lech}.` : ''}`}),
      chonMot([{gt: 'cung', ten: 'Cùng người bệnh'}, {gt: 'khac', ten: 'Người bệnh khác'}], '', v => {
        tt.cung = v; if (v === 'cung') { tuoi.value ||= nguoi.tuoi || ''; if (!tt.gioi) oGioi.dat(tt.gioi = nguoi.gioi || ''); } phan.forEach(p => p.datNoi()); dem();
      }, {ten: 'Ảnh này của ai', giu: true}), tao('p', {className: 'nhe', textContent: 'Chọn «Người bệnh khác» thì bệnh án đang ghép dở được xóa trước khi thêm tờ này.'}));

    // ---------------------------------------------------------------- từng lần ghi
    const chiKy = r.muc[0]?.noi && !O.some(([t]) => r.muc[0][t].chu) ? r.muc.shift() : null;          // đầu trang chỉ còn chữ ký của lần ghi ở trang trước
    const veMuc = (m, i) => {
      // ``kieu``: 'tiep' là phần tiếp của lần ghi ``noi`` ở ảnh trước, 'rieng' là lần ghi riêng, rỗng là bác sĩ chưa chọn. Mỗi kiểu có hai ô chữ riêng, vì phần tiếp đã bỏ các hàng trùng.
      const tap = {hoi: new Set(), gio: new Set(), tiep: new Set(), rieng: new Set()}, p = {bo: false}, oChuCua = {}, choO = tao('div'); let noi, kieu;
      p.con = () => p.bo ? [] : kieu ? [...(kieu === 'rieng' ? tap.gio : []), ...tap[kieu]] : [...tap.hoi];
      const ngay = tao('input', {type: 'date', 'aria-label': 'Ngày ghi', value: m.ngay.split('/').reverse().join('-')}), gio = tao('input', {type: 'time', 'aria-label': 'Giờ ghi', value: m.gio});
      const co = m.tiep ? ['Không thấy ngày giờ của phần này trên ảnh. Ghi vào, hoặc bỏ phần này.'] : [...m.co_gio, ...(m.ngay && new Date(m.ngay.split('/').reverse().join('-')) > Date.now() ? ['Ngày này chưa tới, xem lại.'] : [])];
      const du = () => ngay.value && gio.value, roi = () => { if (!du()) return (ngay.value ? gio : ngay).focus(); oGio.classList.add('da_xem'); vao(tap.gio).bo(oGio); };
      const oGio = tao('div', {className: 'o doc' + (co.length ? ' co' : '')}, tao('span', {className: 'nhan', textContent: 'Ngày giờ ghi'}), m.manh_gio && tao('div', {className: 'cac_manh'}, ...m.manh_gio.map(b => manh(b, 'manh'))), tao('div', {className: 'hai_nut'}, ngay, gio),
        co.length > 0 && tao('p', {className: 'ly_do', textContent: co.join(' ')}), co.length > 0 && !m.tiep && nut('Đúng rồi', 'ly_do', roi));
      ngay.oninput = gio.oninput = () => { if (du()) roi(); else { tap.gio.add(oGio); dem(); } };
      if (co.length) tap.gio.add(oGio);
      const datKieu = k => {
        kieu = k; oGio.hidden = k !== 'rieng'; oBs.hidden = !k; const nguon = k === 'tiep' ? noi : m;
        choO.replaceChildren(...(k ? oChuCua[k] ||= O.filter(([t]) => nguon[t].chu).map(([t, ten]) => [t, oChu(ten, nguon[t], vao(tap[k]))]) : []).map(([, x]) => x.khung)); p.gian(); dem();
      };
      p.gian = () => { if (kieu) oChuCua[kieu].forEach(([, x]) => x.gian()); };
      const hoiTiep = m.noi && tao('div', {className: 'o doc co'}, tao('p', {className: 'ly_do', textContent: 'Phần đầu ảnh không có đủ ngày giờ. Nó thuộc lần ghi nào?'}),
        chonMot([{gt: 'tiep', ten: 'Tiếp phần ' + lucNao(m.noi)}, {gt: 'rieng', ten: 'Lần ghi khác'}], '', v => { hoiTiep.classList.add('da_xem'); datKieu(v); }, {ten: 'Phần này thuộc lần ghi nào', giu: true}));
      const bs = tao('input', {id: 'bs_' + i, className: 'trai', autocomplete: 'off', spellcheck: false, value: m.bac_si}), nutBs = m.bs_khac && nut(`Lần ghi khác viết «${m.bs_khac}». Dùng tên này`, 'goi_y', () => { bs.value = m.bs_khac; nutBs.remove(); }),
        oBs = tao('div', {className: 'o doc'}, tao('label', {htmlFor: 'bs_' + i, textContent: 'Bác sĩ ghi'}), bs, nutBs), than = tao('div', {}, hoiTiep, oGio, choO, oBs);
      const viSao = tao('p', {className: 'nhe'}), nutBo = nut('', 'chu', () => { datBo(!p.bo); p.gian(); dem(); }), datBo = (bo, chu = '') => {
        p.bo = than.hidden = bo; viSao.textContent = chu; viSao.hidden = !chu; nutBo.textContent = !bo ? 'Bỏ lần ghi này' : chu ? 'Vẫn dùng phần này' : 'Lấy lại lần ghi này';
      };
      // Chọn «Người bệnh khác» thì không còn gì để nối vào.
      p.datNoi = () => {
        noi = tt.cung === 'khac' ? null : m.noi; if (hoiTiep) hoiTiep.hidden = !noi; tap.hoi.clear(); if (noi) tap.hoi.add(hoiTiep);
        datBo(!!(noi?.da_du || m.bi_cat), noi?.da_du ? `Phần này đã có đủ trong lần ghi ${lucNao(noi)}, nên không dùng lại.` : m.bi_cat ? 'Mép ảnh cắt ngang lần ghi này, chỉ thấy một hai hàng đầu nên không dùng. Chụp thêm phần bên dưới thì sẽ có đủ.' : ''); datKieu(noi ? '' : 'rieng');
      };
      return Object.assign(p, {khung: tao('section', {className: 'khoi'}, tao('h2', {textContent: (r.muc.length > 1 ? `Lần ghi ${i + 1} trên ${r.muc.length}` : 'Lần ghi') + (m.dau_to ? ', đầu tờ số 1' : m.stt ? `, STT ${m.stt}` : '')}), viSao, than, nutBo),
        lay: () => ({id: crypto.randomUUID(), ...(kieu === 'tiep' ? {ngay: noi.ngay, gio: noi.gio, tiep: true, stt: ''} : {ngay: ngay.value.split('-').reverse().join('/'), gio: gio.value, tiep: false, stt: m.stt}), dien_bien: '', y_lenh: '', ...Object.fromEntries(oChuCua[kieu].map(([t, x]) => [t, x.lay()])), bac_si: bs.value.trim()})});
    };
    phan.push(...r.muc.map(veMuc)); phan.forEach(p => p.datNoi());
    const nhieu = con().length > NHIEU, nho = r.co_chu < CHU_NHO, lai = khiChupLai && nut('Chụp lại', 'phu', khiChupLai);
    $('soat_than').replaceChildren(...[
      r.net < NET_VUA ? tao('p', {className: 'canh', textContent: 'Ảnh hơi mờ nên dễ đọc sai. Chụp lại gần hơn, đủ sáng, giữ yên tay thì chắc hơn.'}) : nhieu && tao('p', {className: 'canh', textContent: `Ảnh này có ${con().length} chỗ chưa chắc. Nếu chụp màn hình máy tính, phóng to chữ lên 150 đến 175% rồi chụp lại thì phải xem ít hơn nhiều.`})
        || nho && tao('p', {className: 'canh', textContent: 'Chữ trên ảnh này nhỏ nên có thể sai dấu ở cả chỗ không được đánh dấu. Nếu chụp màn hình máy tính, phóng to chữ lên 150 đến 175% rồi chụp lại. Nếu chụp giấy, đưa máy lại gần hơn.'}),
      thieuBo && tao('p', {className: 'canh', textContent: 'Một trong bốn bộ đọc chữ không chạy được trên máy, nên kết quả kém chắc hơn. So kỹ với ảnh.'}),
      (r.net < NET_VUA || nhieu || nho) && lai, nguoiNao,
      tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Người bệnh'}), tao('div', {className: 'o'}, tao('label', {htmlFor: 'to_tuoi', textContent: 'Tuổi'}), tuoi, tao('span', {className: 'dv', textContent: 'năm'})),
        tao('div', {className: 'o doc'}, tao('span', {className: 'nhan', textContent: 'Giới'}), oGioi), cd.khung, giuCd),
      ...phan.map(p => p.khung),
    ].filter(Boolean));
    $('soat_ten').textContent = tong > 1 ? `Soát tờ ${thu} trên ${tong}` : 'Soát tờ điều trị'; hien('soat_cuoi', true); $('soat_than').scrollTop = 0; cd.gian(); phan.forEach(p => p.gian()); dem();
    cuoi.onclick = () => {
      if (!tt.cung) return $('soat_than').scrollTo({top: 0, behavior: 'smooth'});
      const c = con(); if (c.length) return c.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0].scrollIntoView({behavior: 'smooth', block: 'center'});
      const ky = chiKy && !chiKy.noi.da_du && tt.cung === 'cung' ? [{id: crypto.randomUUID(), ngay: chiKy.noi.ngay, gio: chiKy.noi.gio, tiep: true, stt: '', dien_bien: '', y_lenh: '', bac_si: chiKy.bac_si}] : [];
      ok({khac: tt.cung === 'khac', tuoi: tuoi.value.trim(), gioi: tt.gioi, chan_doan: cd.lay() || cu.chan_doan || '', muc: [...ky, ...phan.filter(p => !p.bo).map(p => p.lay())]});
    };
  });
}

// Mở lại một lần ghi đã nằm trong bệnh án để xem, sửa. Ảnh không được giữ nên chỉ còn chữ.
export function suaMuc(t, xong) {
  const ngay = tao('input', {type: 'date', 'aria-label': 'Ngày ghi', value: t.ngay.split('/').reverse().join('-')}), gio = tao('input', {type: 'time', 'aria-label': 'Giờ ghi', value: t.gio}), bs = tao('input', {id: 'bs_sua', className: 'trai', autocomplete: 'off', spellcheck: false, value: t.bac_si || ''});
  const khong = {them() {}, bo() {}}, o = O.map(([k, ten]) => [k, oChu(ten, {chu: t[k] || '', nghi: []}, khong)]), cuoi = $('soat_dung');
  $('soat_than').replaceChildren(tao('section', {className: 'khoi'}, tao('div', {className: 'o doc'}, tao('span', {className: 'nhan', textContent: 'Ngày giờ ghi'}), tao('div', {className: 'hai_nut'}, ngay, gio)), ...o.map(([, x]) => x.khung),
    tao('div', {className: 'o doc'}, tao('label', {htmlFor: 'bs_sua', textContent: 'Bác sĩ ghi'}), bs)));
  $('soat_ten').textContent = 'Sửa lần ghi'; hien('soat_cuoi', true); cuoi.textContent = 'Lưu'; cuoi.classList.remove('cho'); cuoi.disabled = false; $('soat_than').scrollTop = 0; o.forEach(([, x]) => x.gian());
  cuoi.onclick = () => { if (!ngay.value || !gio.value) return (ngay.value ? gio : ngay).focus(); xong({ngay: ngay.value.split('-').reverse().join('/'), gio: gio.value, bac_si: bs.value.trim(), ...Object.fromEntries(o.map(([k, x]) => [k, x.lay()]))}); };
}
