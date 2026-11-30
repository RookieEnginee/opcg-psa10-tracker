// 把「已擁有」或「待買清單」輸出成一張圖片（社團貼文用）。
// 卡圖經 wsrv.nl 轉接取得（SNKRDUNK 的圖片不允許畫進 canvas）。
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = 'opcg-export';
const MAX = 60;
const GN = { PSA10: 'PSA10', PSA9: 'PSA9', raw: '未鑑定' };
const opt = Object.assign({ cur: 'NT$', cols: 4, ref: true, titleOwned: '出售', titleWish: '徵收', note: '', who: '',
  basis: 'grade', pct: 100, round: 10, rates: { 'NT$': 32, 'US$': 1, '¥': 155, 'HK$': 7.8 }, chips: ['卡況近全新', '附卡套卡磚', '可議價'] },
  (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}') } catch (e) { return {} } })());
const save = () => { try { localStorage.setItem(LS, JSON.stringify(opt)) } catch (e) {} };

const style = document.createElement('style');
style.textContent = `
#ex{position:fixed;inset:0;z-index:55;display:none;align-items:flex-start;justify-content:center;padding:20px;background:rgba(4,12,18,.86);overflow:auto}
#ex.on{display:flex}
#ex .exb{position:relative;width:min(1100px,100%);display:grid;grid-template-columns:380px minmax(0,1fr);gap:20px;padding:20px;border-radius:3px;color:#2b1d0f;color-scheme:light;background:#eedfbd var(--paper-tex,none);box-shadow:inset 0 0 50px rgba(120,80,30,.3),0 20px 60px rgba(0,0,0,.6)}
#ex h2{margin:0 0 4px;font:900 22px "Noto Serif TC",serif;letter-spacing:.06em}
#ex .set{display:flex;flex-direction:column;gap:12px}
#ex label{display:flex;flex-direction:column;gap:4px;font:700 13px "Noto Serif TC",serif;color:#5b4630}
#ex .ck{flex-direction:row;align-items:center;gap:8px;min-height:36px;color:#2b1d0f}
#ex textarea{min-height:70px;resize:vertical}
#ex .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#ex .acts{display:flex;flex-direction:column;gap:8px;margin-top:4px}
#ex .acts button{width:100%}
#ex .pv{background:#0a2030;border-radius:3px;padding:10px;min-height:300px;display:grid;place-items:center;overflow:auto;max-height:calc(100vh - 80px)}
#ex .pv canvas{width:100%;height:auto;display:block;box-shadow:0 6px 20px rgba(0,0,0,.5)}
#ex .msg{font-size:13px;color:#8a7354;min-height:1.4em}
#ex .asks{border:1.5px solid #8a7354;border-radius:2px;background:rgba(255,255,255,.2)}
#ex .tool{display:flex;flex-direction:column;gap:8px;padding:10px;border-bottom:1px solid #8a7354;background:rgba(91,70,48,.07)}
#ex .tool .tr{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:700 12px "Noto Serif TC",serif;color:#5b4630}
#ex .tool select,#ex .tool input{min-height:34px;padding:2px 8px;font-size:14px;width:auto}
#ex .tool select{padding-right:26px;background-position:right 8px center}
#ex .tool .w60{width:64px}#ex .tool .w80{width:78px}#ex .tool .grow{flex:1;min-width:120px}
#ex .sb{font:700 13px "Noto Serif TC",serif;min-height:34px;padding:0 10px;border-radius:2px;border:2px solid #8c1d12;background:#b02a1c;color:#fff4e0;cursor:pointer;white-space:nowrap}
#ex .sb.g{border-color:#8a7354;background:transparent;color:#5b4630}
#ex .sb:disabled{opacity:.45;cursor:default}
#ex .chip{font:400 13px "Noto Sans TC",sans-serif;min-height:30px;padding:0 10px;border-radius:2px;border:1px dashed #8a7354;background:#f7eed6;color:#2b1d0f;cursor:pointer}
#ex .chip:hover{border-style:solid;border-color:#b02a1c}
#ex .chipe{width:104px!important}
#ex .lnk{font:700 12px "Noto Serif TC",serif;border:0;background:none;color:#b02a1c;cursor:pointer;min-height:30px;padding:0 4px}
#ex .asks .hd{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #8a7354;font:700 13px "Noto Serif TC",serif;color:#5b4630}
#ex .asks .hd label{flex-direction:row;align-items:center;gap:6px}
#ex .asks .ls{max-height:300px;overflow:auto}
#ex .ask{display:grid;grid-template-columns:22px 30px minmax(0,1fr);gap:4px 8px;align-items:center;padding:8px 10px;border-bottom:1px dashed rgba(91,70,48,.3);font:400 13px "Noto Sans TC",sans-serif;color:#2b1d0f}
#ex .ask.on{background:rgba(224,171,63,.18)}
#ex .ask:last-child{border-bottom:0}
#ex .ask .pk{grid-row:1/3}
#ex .ask .tb{grid-row:1/3;width:30px;height:42px;overflow:hidden;border:1px solid #2b1d0f;background:#d9c697}
#ex .ask .tb img{width:100%;height:100%;object-fit:cover;transform:scale(1.25);display:block}
#ex .ask .nm{line-height:1.3;min-width:0}
#ex .ask .nm b{font-weight:400;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical}
#ex .ask .nm small{display:block;color:#8a7354;font-size:11px}
#ex .ask .ip{grid-column:3;display:flex;gap:6px}
#ex .ask .ip input{min-height:34px;padding:2px 8px;font-size:14px}
#ex .ask .ip .pr{width:96px;flex:none}
#ex .ask .ip .nt{flex:1;min-width:0}
#ex .x{position:absolute;top:-14px;right:-14px;width:44px;height:44px;border-radius:50%;border:2px solid #2b1d0f;background:#eedfbd;color:#2b1d0f;font:700 22px/1 serif;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,.4)}
#ex .busy{color:#eedfbd;font:700 15px "Noto Serif TC",serif}
@media(max-width:800px){#ex{padding:10px}#ex .exb{grid-template-columns:minmax(0,1fr);padding:16px}#ex .x{top:6px;right:6px}#ex .pv{max-height:none}}`;
document.head.appendChild(style);

const ex = document.createElement('div');
ex.id = 'ex'; ex.setAttribute('role', 'dialog'); ex.setAttribute('aria-modal', 'true'); ex.setAttribute('aria-label', '輸出圖片');
document.body.appendChild(ex);

let mode = 'owned', items = [], canvas = null, blob = null, timer = 0;

const rateOf = () => (opt.rates && opt.rates[opt.cur]) || ({ 'NT$': 32, 'US$': 1, '¥': 155, 'HK$': 7.8 })[opt.cur] || 1;
const chipsHtml = () => opt.chips.map((c, i) => `<button type="button" class="chip" data-chip="${i}">${esc(c)}</button>`).join('');
const picked = () => [...ex.querySelectorAll('[data-pk]:checked')].map(b => +b.dataset.pk);
const syncPick = () => {
  const n = picked().length; $('pkN').textContent = n;
  const all = $('pkAll'); all.checked = n === items.length; all.indeterminate = n > 0 && n < items.length;
  ex.querySelectorAll('[data-row]').forEach(r => r.classList.toggle('on', r.querySelector('[data-pk]').checked));
  ['pkFill', 'noteFill', 'noteClr', 'exClr'].forEach(id => { const b = $(id); if (b) b.disabled = !n });
};
function form() {
  const title = mode === 'owned' ? opt.titleOwned : opt.titleWish;
  ex.innerHTML = `<div class="exb"><button type="button" class="x" aria-label="關閉">×</button>
  <div class="set">
    <div><h2>輸出圖片</h2><div class="msg">${mode === 'owned' ? '已擁有' : '待買清單'}・已選 ${items.length} 張${items.length >= MAX ? `（最多 ${MAX} 張）` : ''}<br>勾選卡片後可以一次套用價格或備註</div></div>
    <div class="asks">
      <div class="tool">
        <div class="tr">價格依
          <select id="pkBasis">${[['grade', '該卡等級'], ['p10', 'PSA10'], ['p9', 'PSA9'], ['raw', '未鑑定']].map(([v, t]) => `<option value="${v}"${v === opt.basis ? ' selected' : ''}>${t}</option>`).join('')}</select>市價 ×
          <input class="w60" id="pkPct" type="number" min="1" max="999" value="${esc(opt.pct)}">%</div>
        <div class="tr">匯率 1 US$ =<input class="w80" id="pkRate" type="number" min="0" step="any" value="${esc(rateOf())}"><span id="pkCur">${esc(opt.cur)}</span>・取整到
          <select id="pkRound">${[1, 10, 50, 100, 500].map(n => `<option${n === +opt.round ? ' selected' : ''}>${n}</option>`).join('')}</select>
          <button type="button" class="sb" id="pkFill">套用價格到所選</button></div>
        <div class="tr" id="chips">常用備註：${chipsHtml()}<button type="button" class="lnk" id="chipEdit">編輯</button></div>
        <div class="tr"><input class="grow" id="pkNote" maxlength="200" placeholder="備註文字（可點上面的常用備註）"><button type="button" class="sb" id="noteFill">套用備註到所選</button><button type="button" class="sb g" id="noteClr">清除所選備註</button></div>
        <div class="msg" id="pkMsg" style="min-height:0"></div>
      </div>
      <div class="hd"><label><input type="checkbox" id="pkAll" checked>全選（<span id="pkN">${items.length}</span>／${items.length}）</label><span>${mode === 'owned' ? '想賣價' : '想收價'}・備註</span><button type="button" class="lnk" id="exClr">清空所選價格</button></div>
      <div class="ls">${items.map((it, k) => `<div class="ask on" data-row="${k}"><input type="checkbox" class="pk" data-pk="${k}" checked aria-label="選取 ${esc(it.name)}"><span class="tb"><img src="${esc(/^https:\/\/cdn\.snkrdunk\.com\//.test(it.img || '') ? it.img : '')}" alt="" referrerpolicy="no-referrer"></span><span class="nm"><b>${esc(it.name)}</b><small>${esc(GN[it.grade] || it.grade)}${[['PSA10', it.p10], ['PSA9', it.p9], ['未鑑', it.raw]].map(([g, v]) => v != null ? `・${g} $${Number(v).toLocaleString('en-US')}` : '').join('')}</small></span>
        <span class="ip"><input class="pr" type="number" min="0" step="any" inputmode="decimal" data-k="${k}" value="${it.ask == null ? '' : esc(it.ask)}" placeholder="私訊" aria-label="${esc(it.name)} 價格"><input class="nt" maxlength="200" data-n="${k}" value="${esc(it.note || '')}" placeholder="備註" aria-label="${esc(it.name)} 備註"></span></div>`).join('')}</div></div>
    <label>標題<input id="exTitle" maxlength="20" value="${esc(title)}"></label>
    <div class="row2">
      <label>幣別<select id="exCur">${['NT$', 'US$', '¥', 'HK$'].map(c => `<option${c === opt.cur ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>每列張數<select id="exCols">${[3, 4, 5].map(n => `<option${n === +opt.cols ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <label>名稱／聯絡方式<input id="exWho" maxlength="40" value="${esc(opt.who)}" placeholder="例如 Jerry・私訊詢問"></label>
    <label>整體附註<textarea id="exNote" maxlength="200" placeholder="例如 新竹面交、可議價、運費另計">${esc(opt.note)}</textarea></label>
    <label class="ck"><input type="checkbox" id="exRef"${opt.ref ? ' checked' : ''}>附上 SNKRDUNK 目前在架價參考</label>
    <div class="acts">
      <button type="button" class="btn" id="exDl">下載圖片</button>
      <button type="button" class="btn ghost" id="exCp">複製圖片</button>
      ${navigator.canShare ? '<button type="button" class="btn ghost" id="exSh">分享…</button>' : ''}
    </div>
    <div class="msg" id="exMsg"></div>
  </div>
  <div class="pv" id="exPv"><span class="busy">製作中…</span></div></div>`;
}

const fontsReady = async text => {
  const fams = ['900 60px "Noto Serif TC"', '700 22px "Noto Serif TC"', '40px Rye', '400 18px "Noto Sans TC"'];
  try { await Promise.all(fams.map(f => document.fonts.load(f, text))) } catch (e) {}
};
const loadImg = src => new Promise(res => {
  if (!src) return res(null);
  const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
  im.onload = () => res(im); im.onerror = () => res(null);
  im.src = 'https://wsrv.nl/?url=' + encodeURIComponent(src.replace(/^https?:\/\//, '')) + '&w=600&output=png';
});
const money = v => opt.cur + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
function wrap(ctx, text, maxW, maxLines) {
  // 英文以單字斷行、中文逐字斷行；太長的單字才拆字
  const toks = String(text).match(/[\u2E80-\u9FFF\uF900-\uFFEF]|[^\s\u2E80-\u9FFF\uF900-\uFFEF]+\s*|\s+/g) || [];
  const out = []; let line = '';
  const push = () => { out.push(line.trimEnd()); line = '' };
  for (let t of toks) {
    if (ctx.measureText(line + t.trimEnd()).width <= maxW) { line += t; continue }
    if (line) push();
    while (ctx.measureText(t.trimEnd()).width > maxW) {   // 單字本身比一行還長
      let k = t.length; while (k > 1 && ctx.measureText(t.slice(0, k)).width > maxW) k--;
      out.push(t.slice(0, k)); t = t.slice(k);
    }
    line = t.trimStart();
  }
  if (line) push();
  if (out.length > maxLines) {
    const keep = out.slice(0, maxLines); let last = keep[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    keep[maxLines - 1] = last + '…'; return keep;
  }
  return out;
}
function paper(ctx, W, H) {
  ctx.fillStyle = '#eedfbd'; ctx.fillRect(0, 0, W, H);
  // 紙紋
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < W * H / 260; i++) { ctx.fillStyle = `rgba(110,75,30,${rnd() * .07})`; ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2) }
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
  g.addColorStop(0, 'rgba(120,80,30,0)'); g.addColorStop(1, 'rgba(120,80,30,.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#2b1d0f'; ctx.lineWidth = 4; ctx.strokeRect(18, 18, W - 36, H - 36);
  ctx.lineWidth = 1.5; ctx.strokeRect(28, 28, W - 56, H - 56);
}

async function draw() {
  const W = 1080, pad = 56, gap = 22, cols = +opt.cols;
  const cw = (W - pad * 2 - gap * (cols - 1)) / cols, ih = cw * 1.4;
  const title = (mode === 'owned' ? opt.titleOwned : opt.titleWish) || (mode === 'owned' ? '出售' : '徵收');
  const allText = title + opt.who + opt.note + items.map(i => i.name + i.no + (i.note || '')).join('') + '未鑑定私訊市價張參考共' + opt.cur;
  await fontsReady(allText);
  const imgs = await Promise.all(items.map(i => loadImg(i.img)));

  const meas = document.createElement('canvas').getContext('2d');
  meas.font = '700 19px "Noto Serif TC",serif';
  const nameLines = items.map(i => wrap(meas, i.name, cw - 4, 2));
  meas.font = '400 16px "Noto Sans TC",sans-serif';
  const cardNotes = items.map(i => i.note ? wrap(meas, i.note, cw - 4, 2) : []);
  const noteRows = Math.max(0, ...cardNotes.map(n => n.length));   // 每列都留同樣高度，排版才整齊
  const cellH = ih + 12 + 2 * 26 + 30 + 44 + (opt.ref ? 26 : 0) + (noteRows ? 8 + noteRows * 22 : 0);
  const rows = Math.ceil(items.length / cols);
  meas.font = '400 20px "Noto Sans TC",sans-serif';
  const noteLines = opt.note ? wrap(meas, opt.note, W - pad * 2, 4) : [];
  const headH = 190, footH = 30 + (noteLines.length ? 20 + noteLines.length * 30 : 0) + 70;
  const H = Math.round(headH + rows * cellH + (rows - 1) * 26 + footH);

  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  paper(ctx, W, H);

  // 標題
  ctx.fillStyle = '#2b1d0f'; ctx.textBaseline = 'alphabetic';
  ctx.font = '900 64px "Noto Serif TC",serif'; ctx.fillText(title, pad, 112);
  const d = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  ctx.font = '700 20px "Noto Serif TC",serif'; ctx.fillStyle = '#5b4630';
  ctx.fillText([opt.who, d, `共 ${items.length} 張`].filter(Boolean).join('・'), pad, 150);
  // 右上角印章
  ctx.save(); ctx.translate(W - pad - 120, 92); ctx.rotate(-.12);
  ctx.strokeStyle = '#b02a1c'; ctx.lineWidth = 4; ctx.strokeRect(-110, -38, 220, 70);
  ctx.fillStyle = '#b02a1c'; ctx.font = '38px Rye,serif'; ctx.textAlign = 'center';
  ctx.fillText(mode === 'owned' ? 'FOR SALE' : 'WANTED', 0, 12); ctx.restore();
  ctx.fillStyle = '#2b1d0f'; ctx.fillRect(pad, 172, W - pad * 2, 3);

  // 卡片
  items.forEach((it, k) => {
    const x = pad + (k % cols) * (cw + gap), y = headH + Math.floor(k / cols) * (cellH + 26);
    ctx.fillStyle = '#d9c697'; ctx.fillRect(x, y, cw, ih);
    const im = imgs[k];
    if (im) { const s = im.naturalWidth / 1000; ctx.drawImage(im, 214 * s, 100 * s, 572 * s, 800 * s, x, y, cw, ih) }
    else { ctx.fillStyle = '#5b4630'; ctx.font = '700 18px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(it.no || '無圖片', x + cw / 2, y + ih / 2); ctx.textAlign = 'left' }
    ctx.strokeStyle = '#2b1d0f'; ctx.lineWidth = 3; ctx.strokeRect(x, y, cw, ih);
    if (it.qty > 1) {   // 數量角標
      ctx.fillStyle = '#2b1d0f'; ctx.fillRect(x + cw - 58, y, 58, 34);
      ctx.fillStyle = '#eedfbd'; ctx.font = '700 22px "Noto Sans TC",sans-serif'; ctx.textAlign = 'center'; ctx.fillText('×' + it.qty, x + cw - 29, y + 25); ctx.textAlign = 'left';
    }
    let ty = y + ih + 12 + 21;
    ctx.fillStyle = '#2b1d0f'; ctx.font = '700 19px "Noto Serif TC",serif';
    nameLines[k].forEach((l, i) => ctx.fillText(l, x, ty + i * 26));
    ty += 2 * 26 + 6;
    ctx.fillStyle = '#5b4630'; ctx.font = '400 17px "Noto Sans TC",sans-serif';
    ctx.fillText(GN[it.grade] || it.grade, x, ty);
    ty += 40;
    ctx.fillStyle = '#b02a1c';
    if (it.ask != null) { ctx.font = '34px Rye,serif'; ctx.fillText(money(it.ask), x, ty, cw) }
    else { ctx.font = '900 28px "Noto Serif TC",serif'; ctx.fillText('私訊', x, ty) }
    if (opt.ref) {
      ty += 28; ctx.fillStyle = '#8a7354'; ctx.font = '400 15px "Noto Sans TC",sans-serif';
      ctx.fillText(it.ref != null ? `市價參考 ${GN[it.grade] || ''} US$${Number(it.ref).toLocaleString('en-US')}` : '市價參考：目前無在架', x, ty, cw);
    }
    if (cardNotes[k].length) {   // 每張卡的備註
      ty += 8; ctx.fillStyle = '#2b1d0f'; ctx.font = '400 16px "Noto Sans TC",sans-serif';
      cardNotes[k].forEach((l, i) => ctx.fillText(l, x, ty + 20 + i * 22));
    }
  });

  // 頁尾
  let fy = headH + rows * cellH + (rows - 1) * 26 + 30;
  ctx.fillStyle = '#2b1d0f'; ctx.fillRect(pad, fy - 14, W - pad * 2, 2);
  ctx.font = '400 20px "Noto Sans TC",sans-serif';
  noteLines.forEach((l, i) => ctx.fillText(l, pad, fy + 20 + i * 30));
  fy += noteLines.length ? noteLines.length * 30 + 30 : 10;
  ctx.fillStyle = '#8a7354'; ctx.font = '400 15px "Noto Sans TC",sans-serif';
  ctx.fillText((opt.ref ? '市價為 SNKRDUNK 在架最低價（不含運費），僅供參考。' : '') + 'OPCG 卡價懸賞榜 rookieenginee.github.io/opcg-psa10-tracker', pad, fy + 4);
  const failed = imgs.filter(x => !x).length;
  return { c, failed };
}

async function refresh() {
  const pv = $('exPv'); if (!pv) return;
  blob = null;
  if (!items.length) { pv.innerHTML = '<span class="busy">清單是空的，先加入一些卡片。</span>'; return }
  pv.innerHTML = '<span class="busy">製作中…（第一次載入卡圖會比較久）</span>';
  const my = ++timer;
  const { c, failed } = await draw();
  if (my !== timer) return;
  canvas = c; pv.innerHTML = ''; pv.appendChild(c);
  blob = await new Promise(r => c.toBlob(r, 'image/png'));
  $('exMsg').textContent = failed ? `有 ${failed} 張卡圖載入失敗，改顯示卡號。` : '';
}

function open(m, list) {
  mode = m; items = list.slice(0, MAX);
  form(); ex.classList.add('on'); document.documentElement.style.overflow = 'hidden';
  ex.querySelector('.x').focus(); refresh();
}
function close() { ex.classList.remove('on'); document.documentElement.style.overflow = ''; timer++ }
const fname = () => `opcg-${mode === 'owned' ? 'sale' : 'wanted'}-${new Date().toISOString().slice(0, 10)}.png`;

ex.addEventListener('click', async e => {
  if (e.target === ex || e.target.closest('.x')) return close();
  const msg = $('exMsg');
  const pm = $('pkMsg');
  if (e.target.id === 'exClr') {
    for (const k of picked()) { if (items[k].ask != null) { items[k].ask = null; saveAsk(k, null) } ex.querySelector(`[data-k="${k}"]`).value = '' }
    refresh(); return;
  }
  if (e.target.id === 'pkFill') {
    const pct = Math.max(1, +$('pkPct').value || 100) / 100, rate = +$('pkRate').value || 0, rd = +$('pkRound').value || 1;
    let n = 0, skip = 0;
    for (const k of picked()) {
      const it = items[k];
      const base = opt.basis === 'grade' ? it.ref : it[opt.basis];
      if (base == null || !rate) { skip++; continue }
      const v = Math.max(rd, Math.round(base * pct * rate / rd) * rd);
      it.ask = v; saveAsk(k, v); ex.querySelector(`[data-k="${k}"]`).value = v; n++;
    }
    pm.textContent = `已套用 ${n} 張` + (skip ? `，${skip} 張沒有該等級的市價，保持不變。` : '。');
    refresh(); return;
  }
  const chip = e.target.closest('[data-chip]');
  if (chip && !ex.querySelector('.chipe')) {
    const t = $('pkNote'), w = opt.chips[+chip.dataset.chip];
    t.value = t.value && !t.value.includes(w) ? t.value + '，' + w : (t.value || w); t.focus(); return;
  }
  if (e.target.id === 'chipEdit') {
    const box = $('chips');
    if (ex.querySelector('.chipe')) {   // 儲存
      opt.chips = [...box.querySelectorAll('.chipe')].map((i, k) => i.value.trim().slice(0, 20) || opt.chips[k]); save();
      box.innerHTML = '常用備註：' + chipsHtml() + '<button type="button" class="lnk" id="chipEdit">編輯</button>';
    } else {
      box.innerHTML = '常用備註：' + opt.chips.map(c => `<input class="chipe" maxlength="20" value="${esc(c)}">`).join('') + '<button type="button" class="lnk" id="chipEdit">儲存</button>';
      box.querySelector('.chipe').focus();
    }
    return;
  }
  if (e.target.id === 'noteFill' || e.target.id === 'noteClr') {
    const v = e.target.id === 'noteClr' ? '' : $('pkNote').value.trim().slice(0, 200);
    if (e.target.id === 'noteFill' && !v) { pm.textContent = '請先輸入或點選備註文字。'; return }
    const ks = picked();
    for (const k of ks) { items[k].note = v; saveNote(k, v); ex.querySelector(`[data-n="${k}"]`).value = v }
    pm.textContent = e.target.id === 'noteClr' ? `已清除 ${ks.length} 張的備註。` : `已套用備註到 ${ks.length} 張。`;
    refresh(); return;
  }
  if (e.target.id === 'exDl') {
    if (!blob) return msg.textContent = '圖片還在製作中，請稍候。';
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    msg.textContent = '已下載。';
    if (window.gtag) gtag('event', 'export_image', { method: 'download', list: mode, cards: items.length });
  }
  if (e.target.id === 'exCp') {
    if (!blob) return msg.textContent = '圖片還在製作中，請稍候。';
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); msg.textContent = '已複製，可以直接貼到社團貼文。'; if (window.gtag) gtag('event', 'export_image', { method: 'copy', list: mode, cards: items.length }) }
    catch (err) { msg.textContent = '這個瀏覽器不支援複製圖片，請改用下載。' }
  }
  if (e.target.id === 'exSh') {
    if (!blob) return msg.textContent = '圖片還在製作中，請稍候。';
    const file = new File([blob], fname(), { type: 'image/png' });
    try { if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else msg.textContent = '這個裝置不支援分享圖片，請改用下載。' }
    catch (err) { if (err.name !== 'AbortError') msg.textContent = '分享失敗，請改用下載。' }
  }
});
const saveAsk = (k, v) => {   // 價格存回資料庫，下次打開還在
  const it = items[k]; if (!it || !it.id || !window.Member || !Member.user) return;
  clearTimeout(saveAsk['t' + k]);
  saveAsk['t' + k] = setTimeout(() => Member.update(it.id, mode, { ask_price: v }), 600);
};
const saveNote = (k, v) => {   // 備註存回資料庫（與清單的備註欄位相同）
  const it = items[k]; if (!it || !it.id || !window.Member || !Member.user) return;
  clearTimeout(saveNote['t' + k]);
  saveNote['t' + k] = setTimeout(() => Member.update(it.id, mode, { note: v || null }), 600);
};
const onInput = e => {
  const t = e.target;
  if (t.dataset.pk !== undefined || t.id === 'pkAll') {
    if (t.id === 'pkAll') ex.querySelectorAll('[data-pk]').forEach(b => b.checked = t.checked);
    syncPick(); return;
  }
  if (t.dataset.n !== undefined) {
    const k = +t.dataset.n, v = t.value.slice(0, 200);
    if ((items[k].note || '') === v) return;
    items[k].note = v; saveNote(k, v);
    clearTimeout(onInput.t); onInput.t = setTimeout(refresh, 500); return;
  }
  if (t.id === 'pkBasis') { opt.basis = t.value; save(); return }
  if (t.id === 'pkPct') { opt.pct = Math.max(1, +t.value || 100); save(); return }
  if (t.id === 'pkRound') { opt.round = +t.value; save(); return }
  if (t.id === 'pkRate') { opt.rates = Object.assign({}, opt.rates, { [opt.cur]: +t.value || 0 }); save(); return }
  if (t.id === 'pkNote' || t.classList.contains('chipe')) return;
  if (t.dataset.k !== undefined) {
    const k = +t.dataset.k, v = t.value === '' ? null : Math.max(0, +t.value);
    if (items[k].ask === v) return;
    items[k].ask = v; saveAsk(k, v);
    clearTimeout(onInput.t); onInput.t = setTimeout(refresh, 500); return;
  }
  if (t.id === 'exTitle') opt[mode === 'owned' ? 'titleOwned' : 'titleWish'] = t.value.slice(0, 20);
  else if (t.id === 'exCur') { opt.cur = t.value; $('pkCur').textContent = opt.cur; $('pkRate').value = rateOf() }
  else if (t.id === 'exCols') opt.cols = +t.value;
  else if (t.id === 'exWho') opt.who = t.value.slice(0, 40);
  else if (t.id === 'exNote') opt.note = t.value.slice(0, 200);
  else if (t.id === 'exRef') opt.ref = t.checked;
  else return;
  save(); clearTimeout(onInput.t); onInput.t = setTimeout(refresh, t.tagName === 'INPUT' && t.type !== 'checkbox' || t.tagName === 'TEXTAREA' ? 500 : 0);
};
ex.addEventListener('input', onInput);
ex.addEventListener('change', onInput);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ex.classList.contains('on')) close() });

window.Exporter = { open, get currency() { return opt.cur } };
}
