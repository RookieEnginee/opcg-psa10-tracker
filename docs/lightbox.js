// 點卡圖放大檢視（各頁共用）。卡圖外層是 <span class="ci" data-name data-url data-p10 data-p9 data-raw>
{
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe = u => /^https:\/\/(cdn\.)?snkrdunk\.com\//.test(u || '') ? u : null;
const usd = v => v === '' || v == null ? null : '$' + Number(v).toLocaleString('en-US');

const style = document.createElement('style');
style.textContent = `
.ci{cursor:zoom-in}
#lb{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(4,12,18,.86)}
#lb.on{display:flex}
#lb .box{position:relative;display:flex;gap:24px;align-items:center;max-width:min(860px,100%);max-height:100%;padding:22px;border-radius:3px;color:#2b1d0f;color-scheme:light;
  background:#eedfbd var(--paper-tex,none);box-shadow:inset 0 0 50px rgba(120,80,30,.35),0 20px 60px rgba(0,0,0,.6);animation:lbin .18s ease-out}
@keyframes lbin{from{transform:scale(.96);opacity:0}}
#lb .big{flex:none;width:min(360px,calc((100vh - 120px) * 5 / 7));border:3px solid #2b1d0f;background:#d9c697}
#lb .info{min-width:220px;display:flex;flex-direction:column;gap:12px}
#lb h3{margin:0;font:900 20px/1.35 "Noto Serif TC",serif;letter-spacing:.02em}
#lb dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 16px;align-items:baseline;border-top:2px solid #2b1d0f;padding-top:10px}
#lb dt{font:700 13px "Noto Serif TC",serif;color:#5b4630}
#lb dd{margin:0;font:22px "Rye","Noto Serif TC",serif;text-align:right;font-variant-numeric:tabular-nums}
#lb dd.n{font:14px "Noto Sans TC",sans-serif;color:#8a7354}
#lb .go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border:2px solid #8c1d12;border-radius:3px;background:#b02a1c;color:#fff4e0;font:700 15px "Noto Serif TC",serif;text-decoration:none;box-shadow:0 3px 0 #8c1d12}
#lb .go:hover{background:#c13322}
#lb .x{position:absolute;top:-14px;right:-14px;width:44px;height:44px;border-radius:50%;border:2px solid #2b1d0f;background:#eedfbd;color:#2b1d0f;font:700 22px/1 serif;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,.4)}
#lb .nav{position:absolute;top:50%;width:44px;height:64px;margin-top:-32px;border:0;background:rgba(238,223,189,.15);color:#eedfbd;font:700 28px serif;cursor:pointer;border-radius:3px}
#lb .nav:hover{background:rgba(238,223,189,.3)}
#lb .prev{left:12px}#lb .next{right:12px}
#lb .hint{font-size:12px;color:#8a7354}
@media(max-width:640px){#lb .box{flex-direction:column;gap:14px;padding:16px;max-height:calc(100vh - 40px);overflow:auto}#lb .big{width:min(78vw,calc((100vh - 300px) * 5 / 7))}#lb .info{min-width:0;width:100%}#lb .nav{display:none}#lb .hint{display:none}}
@media(prefers-reduced-motion:reduce){#lb .box{animation:none}}`;
document.head.appendChild(style);

const lb = document.createElement('div');
lb.id = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', '卡片放大檢視');
lb.innerHTML = '<button type="button" class="nav prev" aria-label="上一張">‹</button><div class="box"></div><button type="button" class="nav next" aria-label="下一張">›</button>';
document.body.appendChild(lb);
const box = lb.querySelector('.box');
let list = [], idx = 0, lastFocus = null;

function show(i) {
  idx = (i + list.length) % list.length;
  const el = list[idx], img = el.querySelector('img'), d = el.dataset;
  const name = d.name || img?.alt || '';
  const url = safe(d.url) || safe(el.closest('a')?.href);
  const rows = [['PSA10', d.p10], ['PSA9', d.p9], ['未鑑定', d.raw]].filter(([, v]) => v !== undefined);
  box.innerHTML = `<button type="button" class="x" aria-label="關閉">×</button>
    <span class="ci big"><img src="${esc(img?.src)}" alt="${esc(name)}" referrerpolicy="no-referrer"></span>
    <div class="info"><h3>${esc(name)}</h3>
      ${rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${k}</dt>${usd(v) ? `<dd>${esc(usd(v))}${k === '未鑑定' && d.rawg ? ` <small style="font:700 13px serif">(${esc(d.rawg)})</small>` : ''}</dd>` : '<dd class="n">目前無在架</dd>'}`).join('')}</dl>` : ''}
      ${url ? `<a class="go" href="${esc(url)}" target="_blank" rel="noopener">到 SNKRDUNK 查看</a>` : ''}
      <span class="hint">← → 切換・Esc 關閉</span></div>`;
  lb.querySelectorAll('.nav').forEach(b => b.hidden = list.length < 2);
  box.querySelector('.x').focus();
}
function open(el) {
  list = [...document.querySelectorAll('main .ci, #lists .ci')].filter(x => x.offsetParent && !x.closest('#lb'));
  idx = Math.max(0, list.indexOf(el));
  lastFocus = document.activeElement;
  lb.classList.add('on'); document.documentElement.style.overflow = 'hidden';
  show(idx);
}
function close() {
  lb.classList.remove('on'); document.documentElement.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
document.addEventListener('click', e => {
  const ci = e.target.closest('.ci');
  if (ci && !ci.closest('#lb')) { e.preventDefault(); e.stopPropagation(); open(ci); return }
  if (!lb.classList.contains('on')) return;
  if (e.target.closest('#lb .x') || e.target === lb) close();
  else if (e.target.closest('#lb .prev')) show(idx - 1);
  else if (e.target.closest('#lb .next')) show(idx + 1);
}, true);
document.addEventListener('keydown', e => {
  if (!lb.classList.contains('on')) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('ci')) { e.preventDefault(); open(e.target) }
    return;
  }
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowLeft') show(idx - 1);
  else if (e.key === 'ArrowRight') show(idx + 1);
  else if (e.key === 'Tab') { const f = [...lb.querySelectorAll('button:not([hidden]),a')]; if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus() } } }
});
}
