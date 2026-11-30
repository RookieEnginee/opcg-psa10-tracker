// 會員功能：Google 登入、已擁有／待買清單。各頁面共用。
{
const cfg = window.OPCG_SUPABASE || {};
const enabled = !!(cfg.url && cfg.anonKey && window.supabase);
const listeners = new Set();
const items = new Map();          // card_id -> { owned: row|null, wishlist: row|null }
const catalog = new Map();        // card_id -> { name, img }（各頁面登記，加入收藏時一併存進資料庫）
let sb = null, user = null, profile = null;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const emit = () => { for (const f of listeners) { try { f() } catch (e) { console.error(e) } } renderBar() };
const toast = msg => {
  let t = document.getElementById('m-toast');
  if (!t) { t = document.createElement('div'); t.id = 'm-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t) }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200);
};

async function loadAll() {
  items.clear(); profile = null;
  if (!user) return;
  const [p, c] = await Promise.all([
    sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    sb.from('collection').select('*').limit(5000),
  ]);
  profile = p.data || null;
  for (const r of c.data || []) {
    const e = items.get(r.card_id) || { owned: null, wishlist: null };
    e[r.status] = r; items.set(r.card_id, e);
  }
}

const M = window.Member = {
  enabled,
  get user() { return user },
  get profile() { return profile },
  items,
  on(f) { listeners.add(f); return () => listeners.delete(f) },
  has(id, status) { return !!items.get(String(id))?.[status] },
  register(list) { for (const c of list || []) if (c && c.id) catalog.set(String(c.id), { name: c.name, img: c.img }) },
  catalog,
  async signIn() {
    if (!enabled) return toast('會員功能尚未設定完成');
    await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
  },
  async signOut() { await sb.auth.signOut(); },
  async toggle(id, status) {
    id = String(id);
    if (!user) { toast('請先登入會員'); return M.signIn() }
    const e = items.get(id) || { owned: null, wishlist: null };
    if (e[status]) {
      const { error } = await sb.from('collection').delete().match({ user_id: user.id, card_id: id, status });
      if (error) return toast('操作失敗：' + error.message);
      e[status] = null;
      toast(status === 'owned' ? '已從「已擁有」移除' : '已從待買清單移除');
    } else {
      const meta = catalog.get(id) || {};
      const img = /^https:\/\/cdn\.snkrdunk\.com\//.test(meta.img || '') ? meta.img.slice(0, 500) : null;
      const { data, error } = await sb.from('collection').insert({ card_id: id, status, card_name: meta.name ? String(meta.name).slice(0, 200) : null, card_img: img }).select().single();
      if (error) return toast('操作失敗：' + error.message);
      e[status] = data;
      toast(status === 'owned' ? '已加入「已擁有」' : '已加入待買清單');
    }
    items.set(id, e); emit();
    if (window.gtag) gtag('event', e[status] ? 'collection_add' : 'collection_remove', { list: status });
  },
  // 批次操作（一次一個請求，最後只重畫一次）
  async removeMany(ids, status, quiet) {
    ids = [...new Set(ids.map(String))];
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const { error } = await sb.from('collection').delete().eq('user_id', user.id).eq('status', status).in('card_id', chunk);
      if (error) { toast('移除失敗：' + error.message); emit(); return false }
      for (const id of chunk) { const e = items.get(id); if (e) e[status] = null }
    }
    emit(); if (!quiet) toast(`已移除 ${ids.length} 張`); return true;
  },
  async updateMany(ids, status, patch) {
    ids = [...new Set(ids.map(String))];
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await sb.from('collection').update(patch).eq('user_id', user.id).eq('status', status).in('card_id', ids.slice(i, i + 200)).select();
      if (error) { toast('儲存失敗：' + error.message); emit(); return false }
      for (const r of data || []) { const e = items.get(r.card_id); if (e) e[status] = r }
    }
    emit(); toast(`已更新 ${ids.length} 張`); return true;
  },
  async moveToOwned(ids) {
    ids = [...new Set(ids.map(String))].filter(id => items.get(id)?.wishlist);
    const rows = ids.filter(id => !items.get(id).owned).map(id => {
      const w = items.get(id).wishlist;
      return { card_id: id, status: 'owned', grade: w.grade, qty: w.qty, note: w.note, card_name: w.card_name, card_img: w.card_img };
    });
    if (rows.length) {
      const { data, error } = await sb.from('collection').insert(rows).select();
      if (error) { toast('操作失敗：' + error.message); return false }
      for (const r of data || []) items.get(r.card_id).owned = r;
    }
    const ok = await M.removeMany(ids, 'wishlist', true);
    if (ok) toast(`已把 ${ids.length} 張移到「已擁有」`);
    return ok;
  },
  async update(id, status, patch) {
    id = String(id);
    const { data, error } = await sb.from('collection').update(patch).match({ user_id: user.id, card_id: id, status }).select().single();
    if (error) { toast('儲存失敗：' + error.message); return false }
    items.get(id)[status] = data; emit(); return true;
  },
  async saveProfile(patch) {
    const { data, error } = await sb.from('profiles').upsert({ id: user.id, ...patch }).select().single();
    if (error) { toast('儲存失敗：' + error.message); return false }
    profile = data; emit(); toast('已儲存個人資料'); return true;
  },
  // 卡片上的兩顆按鈕
  buttons(id) {
    if (!enabled) return '';
    const o = M.has(id, 'owned'), w = M.has(id, 'wishlist');
    return `<span class="m-btns"><button type="button" class="m-b${o ? ' on' : ''}" data-mcard="${esc(id)}" data-mstatus="owned" aria-pressed="${o}">${o ? '✓ 已擁有' : '＋ 已擁有'}</button>` +
      `<button type="button" class="m-b w${w ? ' on' : ''}" data-mcard="${esc(id)}" data-mstatus="wishlist" aria-pressed="${w}">${w ? '★ 待買' : '☆ 待買'}</button></span>`;
  },
  badges(id) {
    const o = M.has(id, 'owned'), w = M.has(id, 'wishlist');
    return (o ? '<span class="m-badge">已擁有</span>' : '') + (w ? '<span class="m-badge w">待買</span>' : '');
  },
  toast,
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-mcard]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  b.disabled = true;
  M.toggle(b.dataset.mcard, b.dataset.mstatus).finally(() => { b.disabled = false });
});

function renderBar() {
  const el = document.getElementById('member');
  if (!el) return;
  if (!enabled) { el.innerHTML = ''; return }
  if (!user) { el.innerHTML = '<button type="button" class="m-login" id="m-login">登入</button>'; return }
  const name = profile?.display_name || user.email;
  const av = profile?.avatar_url && /^https:\/\//.test(profile.avatar_url) ? `<img src="${esc(profile.avatar_url)}" alt="" referrerpolicy="no-referrer">` : `<i class="m-ini">${esc((name || '?').trim().charAt(0).toUpperCase())}</i>`;
  el.innerHTML = `<a class="m-me" href="account.html">${av}<span>${esc(name)}</span></a>`;
}
document.addEventListener('click', e => { if (e.target.closest('#m-login')) M.signIn() });

const style = document.createElement('style');
style.textContent = `
#member{display:flex;align-items:center}
.m-login,.m-me{font:700 14px "Noto Serif TC",serif;letter-spacing:.06em;min-height:40px;padding:0 16px;border-radius:3px;border:2px solid #8c1d12;background:#b02a1c;color:#fff4e0;cursor:pointer;display:inline-flex;align-items:center;gap:8px;text-decoration:none;white-space:nowrap;box-shadow:0 3px 0 #8c1d12}
.m-login:hover{background:#c13322}
.m-me{background:transparent;border-color:#8a6534;color:#eedfbd;box-shadow:none;padding:0 12px 0 4px}
.m-me:hover{border-color:#e0ab3f}
.m-me img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid #e0ab3f}
.m-ini{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#e0ab3f;color:#2b1d0f;font-style:normal;font-weight:900}
.m-me span{max-width:8em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m-btns{display:flex;gap:6px;flex-wrap:wrap}
.m-b{font:700 13px "Noto Serif TC",serif;min-height:36px;padding:0 10px;border-radius:2px;border:1px solid #8a7354;background:transparent;color:#5b4630;cursor:pointer;white-space:nowrap}
.m-b:hover{border-color:#2b1d0f;color:#2b1d0f}
.m-b.on{background:#2f7d4f;border-color:#235e3b;color:#f3ead2}
.m-b.w.on{background:#e0ab3f;border-color:#a77a22;color:#2b1d0f}
.m-b:disabled{opacity:.6}
.m-badge{display:inline-block;font:700 12px "Noto Serif TC",serif;letter-spacing:.08em;padding:0 6px;border:2px solid #2f7d4f;color:#2f7d4f;background:rgba(238,223,189,.9);border-radius:2px;margin-left:6px;white-space:nowrap;transform:rotate(-3deg)}
.m-badge.w{border-color:#b02a1c;color:#b02a1c}
#m-toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);background:#eedfbd;color:#2b1d0f;border:2px solid #2b1d0f;padding:8px 18px;border-radius:3px;font:700 14px "Noto Serif TC",serif;opacity:0;pointer-events:none;transition:.2s;z-index:50;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#m-toast.on{opacity:1;transform:translate(-50%,0)}
@media(max-width:720px){.m-me span{display:none}.m-me{padding:0 4px}.m-login{padding:0 12px}}
@media(prefers-reduced-motion:reduce){#m-toast{transition:none}}`;
document.head.appendChild(style);

M.ready = (async () => {
  if (!enabled) { renderBar(); return }
  sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  M.client = sb;
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  await loadAll(); emit();
  sb.auth.onAuthStateChange(async (ev, session) => {
    const nu = session?.user || null;
    if ((nu?.id || null) === (user?.id || null)) return;
    user = nu; await loadAll(); emit();
  });
})().catch(e => { console.error(e); renderBar() });
}
