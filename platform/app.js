import {
  SB, signIn, signUp, signOut, me, getSession, myProfile, userId, userEmail,
  select, insert, update, remove, uploadPhoto, photoUrl,
  isStaff, canApprove, canEdit, canTaxonomy, canPhotos,
} from './sb.js';
import { makePublicViews } from './public.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const toastEl = document.getElementById('toast');

let profile = null;
let categories = [];
let villages = [];
let toastTimer = null;

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function toast(msg, ms = 3200) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

function render(html) { app.innerHTML = html; window.scrollTo(0, 0); }

// المسار اللي التطبيق متثبت عليه: /platform/ على GitHub Pages، أو / محليًا.
const BASE = (() => {
  const i = location.pathname.indexOf('/platform/');
  return i >= 0 ? location.pathname.slice(0, i) + '/platform/' : '/';
})();

// روابط قديمة بالهاش بتفضل شغالة، والجديد بقى مسار نضيف: /platform/b/<id>
function pathToHash() {
  if (location.hash && location.hash.length > 1) return location.hash;
  const rel = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : '';
  return '#/' + rel.replace(/\/+$/, '');
}

function hashToPath(hash) {
  return BASE + hash.replace(/^#\/?/, '');
}

// 404.html بيحفظ المسار المطلوب قبل ما يحوّل، وهنا بنرجّعه في شريط العنوان.
try {
  const saved = sessionStorage.getItem('tamiya-spa-path');
  if (saved) {
    sessionStorage.removeItem('tamiya-spa-path');
    if (saved.startsWith(BASE) && !saved.slice(BASE.length).startsWith('#')) {
      history.replaceState({}, '', saved);
    }
  }
} catch { /* التخزين مقفول في المتصفح */ }

function go(hash) {
  const url = hashToPath(hash);
  if (!location.hash && location.pathname === url) { route(); return; }
  history.pushState({}, '', url);
  route();
}

const publicViews = makePublicViews({
  esc, select, photoUrl, render, toast,
  getCategories: () => categories,
  getVillages: () => villages,
});

const STATUS_AR = { draft: 'مسودة', pending: 'قيد المراجعة', published: 'منشور', rejected: 'مرفوض', hidden: 'مخفي' };
const statusChip = (s) => `<span class="chip ${esc(s)}">${esc(STATUS_AR[s] || s)}</span>`;
const FLAG_AR = {
  dup_phone: 'رقم مكرر', dup_name: 'اسم مكرر', no_phone: 'من غير تليفون', no_address: 'من غير عنوان',
  no_phone_no_address: 'من غير تليفون ولا عنوان', no_hours: 'من غير مواعيد', unverified: 'غير مؤكد',
  outside_tamiya: 'خارج طامية',
};

async function loadLookups() {
  const [c, v] = await Promise.all([
    select('categories', 'select=id,slug,name_ar,sort_order,is_active&order=sort_order'),
    select('villages', 'select=id,name_ar,sort_order,is_active&order=sort_order'),
  ]);
  categories = c || [];
  villages = v || [];
}

function navFor() {
  const bits = ['<a href="#/dir">الدليل</a>'];
  if (profile) {
    bits.push('<a href="#/owner">نشاطي</a>');
    if (isStaff(profile)) bits.push('<a href="#/admin">الإدارة</a>');
    bits.push(`<button id="navOut" type="button">خروج</button>`);
  } else {
    bits.push('<a href="#/login">دخول</a>');
  }
  nav.innerHTML = bits.join('');
  const out = document.getElementById('navOut');
  if (out) out.onclick = async () => { signOut(); profile = null; go('#/login'); };
}

// ---------------- تسجيل الدخول ----------------
function viewLogin() {
  render(`
    <h1>دخول المنصة</h1>
    <div class="card">
      <p class="note">دي منصة أصحاب الأنشطة وإدارة الدليل. التصفح العام للدليل لسه على التطبيق المنشور.</p>
      <form id="loginForm">
        <label for="email">الإيميل</label>
        <input id="email" type="email" autocomplete="username" required dir="ltr">
        <label for="password">كلمة السر</label>
        <input id="password" type="password" autocomplete="current-password" required dir="ltr">
        <p class="error" id="loginError"></p>
        <div class="actions">
          <button class="primary" type="submit" id="loginBtn">دخول</button>
          <button class="ghost" type="button" id="toSignup">معنديش حساب</button>
        </div>
      </form>
    </div>`);
  document.getElementById('toSignup').onclick = () => go('#/signup');
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const err = document.getElementById('loginError');
    err.textContent = '';
    btn.disabled = true;
    try {
      await signIn(document.getElementById('email').value.trim(), document.getElementById('password').value);
      profile = await myProfile();
      await afterLogin();
    } catch (ex) {
      err.textContent = /Invalid login/i.test(ex.message) ? 'الإيميل أو كلمة السر مش صح.' : ex.message;
    } finally { btn.disabled = false; }
  };
}

function viewSignup() {
  render(`
    <h1>حساب صاحب نشاط</h1>
    <div class="card">
      <p class="note">الحساب بيتفتح بالإيميل، وبعد التسجيل بنبعت رسالة تأكيد على الإيميل.</p>
      <form id="signupForm">
        <label for="fullName">الاسم</label>
        <input id="fullName" required>
        <label for="email">الإيميل</label>
        <input id="email" type="email" autocomplete="username" required dir="ltr">
        <label for="password">كلمة السر (٨ حروف على الأقل)</label>
        <input id="password" type="password" autocomplete="new-password" minlength="8" required dir="ltr">
        <p class="error" id="signupError"></p>
        <div class="actions">
          <button class="primary" type="submit" id="signupBtn">إنشاء الحساب</button>
          <button class="ghost" type="button" id="toLogin">عندي حساب</button>
        </div>
      </form>
    </div>`);
  document.getElementById('toLogin').onclick = () => go('#/login');
  document.getElementById('signupForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('signupBtn');
    const err = document.getElementById('signupError');
    err.textContent = '';
    btn.disabled = true;
    try {
      const res = await signUp(
        document.getElementById('email').value.trim(),
        document.getElementById('password').value,
        document.getElementById('fullName').value.trim(),
      );
      if (res.confirmed) { profile = await myProfile(); await afterLogin(); }
      else render(`<h1>تأكيد الإيميل</h1><div class="card"><p>بعتنالك رسالة تأكيد على الإيميل. افتح اللينك اللي فيها وبعدين ادخل من صفحة الدخول.</p><div class="actions"><a class="ghost" href="#/login">صفحة الدخول</a></div></div>`);
    } catch (ex) {
      err.textContent = /already registered|already exists/i.test(ex.message) ? 'الإيميل ده متسجل قبل كده.' : ex.message;
    } finally { btn.disabled = false; }
  };
}

async function afterLogin() {
  navFor();
  if (isStaff(profile)) go('#/admin');
  else go('#/owner');
}

// ---------------- صاحب النشاط ----------------
async function viewOwner() {
  const rows = await select('businesses', `select=id,name_ar,status,category_id,village_id,updated_at,rejection_reason&owner_id=eq.${userId()}&order=updated_at.desc`);
  const catName = (id) => (categories.find((c) => c.id === id) || {}).name_ar || '';
  const list = rows.length ? rows.map((b) => `
    <div class="item">
      <h3>${esc(b.name_ar)}</h3>
      <p class="meta">${esc(catName(b.category_id))} · ${statusChip(b.status)}</p>
      ${b.status === 'rejected' && b.rejection_reason ? `<p class="error">سبب الرفض: ${esc(b.rejection_reason)}</p>` : ''}
      <div class="actions">
        <a class="ghost small" href="#/business/${esc(b.id)}">تعديل</a>
      </div>
    </div>`).join('') : '<div class="card"><p class="meta">لسه مضفتش نشاط.</p></div>';
  render(`
    <h1>نشاطي</h1>
    <div class="actions" style="margin-bottom:14px">
      <a class="primary" href="#/business/new" style="text-decoration:none;display:inline-block">+ نشاط جديد</a>
    </div>
    <div class="list">${list}</div>`);
}

function options(list, selected, emptyLabel) {
  return `<option value="">${esc(emptyLabel || '— اختر —')}</option>` + list
    .filter((x) => x.is_active !== false)
    .map((x) => `<option value="${x.id}" ${String(x.id) === String(selected) ? 'selected' : ''}>${esc(x.name_ar)}</option>`)
    .join('');
}

async function viewBusinessForm(id) {
  const isNew = id === 'new';
  let biz = { name_ar: '', specialty: '', address_text: '', phone: '', whatsapp: '', hours_text: '', description: '', category_id: '', village_id: '', status: 'draft' };
  let photos = [];
  if (!isNew) {
    const rows = await select('businesses', `select=*&id=eq.${esc(id)}`);
    if (!rows.length) { render('<h1>النشاط مش موجود</h1>'); return; }
    biz = rows[0];
    photos = await select('business_photos', `select=id,storage_path,status&business_id=eq.${esc(id)}&order=sort_order`);
  }
  const isStaffEditor = isStaff(profile) && canEdit(profile);
  const readOnly = !isNew && !isStaffEditor && !['draft', 'pending', 'rejected'].includes(biz.status);

  render(`
    <h1>${isNew ? 'نشاط جديد' : 'تعديل النشاط'} ${isNew ? '' : statusChip(biz.status)}</h1>
    <div class="card">
      <form id="bizForm">
        <label for="name_ar">الاسم</label>
        <input id="name_ar" value="${esc(biz.name_ar)}" required ${readOnly ? 'disabled' : ''}>
        <div class="row">
          <div>
            <label for="category_id">القسم</label>
            <select id="category_id" ${readOnly ? 'disabled' : ''}>${options(categories, biz.category_id)}</select>
          </div>
          <div>
            <label for="village_id">القرية / المنطقة</label>
            <select id="village_id" ${readOnly ? 'disabled' : ''}>${options(villages, biz.village_id)}</select>
          </div>
        </div>
        <label for="specialty">التخصص</label>
        <input id="specialty" value="${esc(biz.specialty)}" ${readOnly ? 'disabled' : ''}>
        <label for="address_text">العنوان</label>
        <input id="address_text" value="${esc(biz.address_text)}" ${readOnly ? 'disabled' : ''}>
        <div class="row">
          <div>
            <label for="phone">تليفون</label>
            <input id="phone" value="${esc(biz.phone)}" dir="ltr" ${readOnly ? 'disabled' : ''}>
          </div>
          <div>
            <label for="whatsapp">واتساب</label>
            <input id="whatsapp" value="${esc(biz.whatsapp)}" dir="ltr" ${readOnly ? 'disabled' : ''}>
          </div>
        </div>
        <label for="hours_text">المواعيد</label>
        <input id="hours_text" value="${esc(biz.hours_text)}" ${readOnly ? 'disabled' : ''}>
        <label for="description">الوصف</label>
        <textarea id="description" ${readOnly ? 'disabled' : ''}>${esc(biz.description)}</textarea>
        <p class="error" id="bizError"></p>
        <div class="actions">
          ${readOnly ? '' : '<button class="primary" type="submit" id="saveBtn">حفظ</button>'}
          ${!isNew && ['draft', 'rejected'].includes(biz.status) ? '<button class="primary" type="button" id="submitBtn">أرسل للمراجعة</button>' : ''}
          ${isNew ? '' : '<a class="ghost" href="#/owner">رجوع</a>'}
        </div>
      </form>
    </div>
    ${isNew ? '' : `
    <h2>الصور</h2>
    <div class="card">
      <div class="photos" id="photoList">${photos.map((p) => `<div data-path="${esc(p.storage_path)}"><span class="chip ${p.status === 'approved' ? 'published' : 'pending'}">${p.status === 'approved' ? 'مقبولة' : 'قيد المراجعة'}</span></div>`).join('')}</div>
      <label for="photoFile">إضافة صورة</label>
      <input id="photoFile" type="file" accept="image/*">
      <p class="meta">الصور بتظهر للناس بعد مراجعة الإدارة.</p>
    </div>`}
  `);

  for (const node of document.querySelectorAll('#photoList [data-path]')) {
    const url = await photoUrl(node.getAttribute('data-path'));
    if (url) node.insertAdjacentHTML('afterbegin', `<img src="${esc(url)}" alt="">`);
  }

  if (!readOnly) {
    document.getElementById('bizForm').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('saveBtn');
      const err = document.getElementById('bizError');
      err.textContent = '';
      btn.disabled = true;
      const payload = {
        name_ar: document.getElementById('name_ar').value.trim(),
        category_id: Number(document.getElementById('category_id').value) || null,
        village_id: Number(document.getElementById('village_id').value) || null,
        specialty: document.getElementById('specialty').value.trim(),
        address_text: document.getElementById('address_text').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        whatsapp: document.getElementById('whatsapp').value.trim(),
        hours_text: document.getElementById('hours_text').value.trim(),
        description: document.getElementById('description').value.trim(),
      };
      if (!payload.category_id) { err.textContent = 'اختر القسم.'; btn.disabled = false; return; }
      try {
        if (isNew) {
          const [row] = await insert('businesses', [{ ...payload, owner_id: userId(), status: 'draft' }]);
          toast('اتحفظ. تقدر ترفعه للمراجعة من صفحة النشاط.');
          go(`#/business/${row.id}`);
        } else {
          await update('businesses', `id=eq.${esc(id)}`, payload);
          toast('اتحفظ.');
        }
      } catch (ex) { err.textContent = ex.message; }
      finally { btn.disabled = false; }
    };
  }

  const submitBtn = document.getElementById('submitBtn');
  if (submitBtn) {
    submitBtn.onclick = async () => {
      submitBtn.disabled = true;
      try {
        await update('businesses', `id=eq.${esc(id)}`, { status: 'pending' });
        toast('النشاط اترفع للمراجعة.');
        await viewBusinessForm(id);
      } catch (ex) { toast('مقدرناش نرفعه: ' + ex.message); submitBtn.disabled = false; }
    };
  }

  const fileInput = document.getElementById('photoFile');
  if (fileInput) {
    fileInput.onchange = async () => {
      const f = fileInput.files[0];
      if (!f) return;
      fileInput.disabled = true;
      try {
        await uploadPhoto(f, id);
        toast('الصورة اترفعت وقيد المراجعة.');
        await viewBusinessForm(id);
      } catch (ex) { toast('مقدرناش نرفع الصورة: ' + ex.message); fileInput.disabled = false; }
    };
  }
}

// ---------------- الإدارة ----------------
function adminTabs(active) {
  const tabs = [
    ['queue', 'طابور المراجعة', '#/admin'],
    ['all', 'كل الأنشطة', '#/admin/all'],
  ];
  if (canTaxonomy(profile)) tabs.push(['taxonomy', 'الأقسام والقرى', '#/admin/taxonomy']);
  if (canPhotos(profile)) tabs.push(['photos', 'مراجعة الصور', '#/admin/photos']);
  if (profile.role === 'super_admin' || profile.can_manage_users) tabs.push(['users', 'المستخدمين', '#/admin/users']);
  if (profile.role === 'super_admin') tabs.push(['log', 'السجل', '#/admin/log']);
  return `<div class="tabs">${tabs.map(([k, label, href]) => `<a href="${href}" aria-selected="${k === active}">${label}</a>`).join('')}</div>`;
}

async function viewAdminQueue() {
  const rows = await select('businesses',
    'select=id,name_ar,status,source,source_confidence,review_flags,review_priority,category_id,village_id,phone,address_text,created_at&status=eq.pending&order=review_priority.asc,created_at.asc&limit=200');
  const catName = (id) => (categories.find((c) => c.id === id) || {}).name_ar || '';
  const vilName = (id) => (villages.find((v) => v.id === id) || {}).name_ar || '';
  const items = rows.length ? rows.map((b) => `
    <div class="item">
      <h3>${esc(b.name_ar)} ${b.review_priority === 1 ? '<span class="chip rejected">أولوية</span>' : ''}</h3>
      <p class="meta">${esc(catName(b.category_id))} · ${esc(vilName(b.village_id))} · ${esc(b.phone || 'من غير تليفون')} · المصدر: ${esc(b.source || '—')}</p>
      <div class="flags">${(b.review_flags || []).map((f) => `<span class="flag">${esc(FLAG_AR[f] || f)}</span>`).join('')}</div>
      <div class="actions">
        ${canApprove(profile) ? `<button class="primary small" data-approve="${esc(b.id)}">اعتماد</button>` : ''}
        ${canApprove(profile) ? `<button class="danger small" data-reject="${esc(b.id)}">رفض</button>` : ''}
        ${canEdit(profile) ? `<a class="ghost small" href="#/business/${esc(b.id)}">تعديل</a>` : ''}
      </div>
    </div>`).join('') : '<div class="card"><p class="meta">مفيش حاجة مستنية المراجعة.</p></div>';

  render(`<h1>الإدارة</h1>${adminTabs('queue')}
    <p class="meta">${rows.length} نشاط قيد المراجعة</p>
    <div class="list">${items}</div>`);

  wireAdminActions();
}

function wireAdminActions() {
  for (const btn of document.querySelectorAll('[data-approve]')) {
    btn.onclick = async () => {
      btn.disabled = true;
      try { await update('businesses', `id=eq.${esc(btn.dataset.approve)}`, { status: 'published' }); toast('اتعتمد ونزل للدليل.'); route(); }
      catch (ex) { toast('مقدرناش نعتمد: ' + ex.message); btn.disabled = false; }
    };
  }
  for (const btn of document.querySelectorAll('[data-reject]')) {
    btn.onclick = async () => {
      const reason = prompt('سبب الرفض (لازم يتكتب):');
      if (!reason) return;
      btn.disabled = true;
      try { await update('businesses', `id=eq.${esc(btn.dataset.reject)}`, { status: 'rejected', rejection_reason: reason }); toast('اترفض مع السبب.'); route(); }
      catch (ex) { toast('مقدرناش نرفض: ' + ex.message); btn.disabled = false; }
    };
  }
}

async function viewAdminAll() {
  const filter = new URLSearchParams(location.hash.split('?')[1] || '').get('status') || '';
  const q = `select=id,name_ar,status,source,category_id,village_id,updated_at&order=updated_at.desc&limit=200${filter ? `&status=eq.${filter}` : ''}`;
  const rows = await select('businesses', q);
  const catName = (id) => (categories.find((c) => c.id === id) || {}).name_ar || '';
  render(`<h1>الإدارة</h1>${adminTabs('all')}
    <div class="tabs">
      ${['', 'pending', 'published', 'rejected', 'hidden', 'draft'].map((s) => `<a href="#/admin/all${s ? '?status=' + s : ''}" aria-selected="${s === filter}">${s ? STATUS_AR[s] : 'الكل'}</a>`).join('')}
    </div>
    <table><thead><tr><th>الاسم</th><th>القسم</th><th>الحالة</th><th>المصدر</th><th></th></tr></thead><tbody>
    ${rows.map((b) => `<tr>
      <td>${esc(b.name_ar)}</td><td>${esc(catName(b.category_id))}</td><td>${statusChip(b.status)}</td>
      <td class="meta">${esc(b.source || '—')}</td>
      <td><a class="ghost small" href="#/business/${esc(b.id)}">تعديل</a>
      ${canApprove(profile) && b.status === 'published' ? `<button class="danger small" data-hide="${esc(b.id)}">إخفاء</button>` : ''}</td>
    </tr>`).join('')}
    </tbody></table>`);
  for (const btn of document.querySelectorAll('[data-hide]')) {
    btn.onclick = async () => {
      btn.disabled = true;
      try { await update('businesses', `id=eq.${esc(btn.dataset.hide)}`, { status: 'hidden' }); toast('اتخفي من الدليل.'); route(); }
      catch (ex) { toast(ex.message); btn.disabled = false; }
    };
  }
}

async function viewTaxonomy() {
  const addCat = `
    <div class="card">
      <h2>إضافة قسم</h2>
      <div class="row">
        <div><label>الاسم</label><input id="catName"></div>
        <div><label>المعرّف بالانجليزي</label><input id="catSlug" dir="ltr"></div>
      </div>
      <div class="actions"><button class="primary small" id="catAdd">إضافة</button></div>
    </div>`;
  const addVil = `
    <div class="card">
      <h2>إضافة قرية / منطقة</h2>
      <div class="row"><div><label>الاسم</label><input id="vilName"></div></div>
      <div class="actions"><button class="primary small" id="vilAdd">إضافة</button></div>
    </div>`;
  render(`<h1>الإدارة</h1>${adminTabs('taxonomy')}
    <div class="card"><h2>الأقسام</h2>
      <table><tbody>${categories.map((c) => `<tr>
        <td>${esc(c.name_ar)}</td><td class="meta">${esc(c.slug)}</td>
        <td><button class="ghost small" data-toggle-cat="${c.id}" data-active="${c.is_active}">${c.is_active ? 'إخفاء' : 'إظهار'}</button></td>
      </tr>`).join('')}</tbody></table>
    </div>
    ${addCat}
    <div class="card"><h2>القرى والمناطق</h2>
      <table><tbody>${villages.map((v) => `<tr>
        <td>${esc(v.name_ar)}</td>
        <td><button class="ghost small" data-toggle-vil="${v.id}" data-active="${v.is_active}">${v.is_active ? 'إخفاء' : 'إظهار'}</button></td>
      </tr>`).join('')}</tbody></table>
    </div>
    ${addVil}`);

  document.getElementById('catAdd').onclick = async () => {
    const name = document.getElementById('catName').value.trim();
    const slug = document.getElementById('catSlug').value.trim().toLowerCase();
    if (!name || !slug) return toast('اكتب الاسم والمعرّف.');
    try { await insert('categories', [{ name_ar: name, slug, sort_order: 200 }]); toast('اتضاف.'); await loadLookups(); route(); }
    catch (ex) { toast(ex.message); }
  };
  document.getElementById('vilAdd').onclick = async () => {
    const name = document.getElementById('vilName').value.trim();
    if (!name) return toast('اكتب الاسم.');
    try { await insert('villages', [{ name_ar: name, sort_order: 200 }]); toast('اتضافت.'); await loadLookups(); route(); }
    catch (ex) { toast(ex.message); }
  };
  for (const b of document.querySelectorAll('[data-toggle-cat]')) {
    b.onclick = async () => {
      try { await update('categories', `id=eq.${b.dataset.toggleCat}`, { is_active: b.dataset.active !== 'true' }); await loadLookups(); route(); }
      catch (ex) { toast(ex.message); }
    };
  }
  for (const b of document.querySelectorAll('[data-toggle-vil]')) {
    b.onclick = async () => {
      try { await update('villages', `id=eq.${b.dataset.toggleVil}`, { is_active: b.dataset.active !== 'true' }); await loadLookups(); route(); }
      catch (ex) { toast(ex.message); }
    };
  }
}

async function viewPhotos() {
  const rows = await select('business_photos', 'select=id,storage_path,status,business_id,created_at&status=eq.pending&order=created_at.asc&limit=100');
  const bizIds = [...new Set(rows.map((r) => r.business_id))];
  const bizRows = bizIds.length ? await select('businesses', `select=id,name_ar&id=in.(${bizIds.map((i) => esc(i)).join(',')})`) : [];
  const bizName = (id) => (bizRows.find((b) => b.id === id) || {}).name_ar || '';
  render(`<h1>الإدارة</h1>${adminTabs('photos')}
    <div class="list">${rows.length ? rows.map((p) => `<div class="item" data-photo="${esc(p.id)}">
      <h3>${esc(bizName(p.business_id))}</h3>
      <div class="photos"></div>
      <div class="actions">
        <button class="primary small" data-approve-photo="${esc(p.id)}">قبول</button>
        <button class="danger small" data-reject-photo="${esc(p.id)}">رفض</button>
      </div>
    </div>`).join('') : '<div class="card"><p class="meta">مفيش صور مستنية.</p></div>'}</div>`);
  for (const node of document.querySelectorAll('[data-photo]')) {
    const path = (rows.find((r) => r.id === node.dataset.photo) || {}).storage_path;
    const url = path ? await photoUrl(path) : null;
    if (url) node.querySelector('.photos').innerHTML = `<img src="${esc(url)}" alt="">`;
  }
  for (const b of document.querySelectorAll('[data-approve-photo]')) {
    b.onclick = async () => {
      try { await update('business_photos', `id=eq.${esc(b.dataset.approvePhoto)}`, { status: 'approved', reviewed_by: userId(), reviewed_at: new Date().toISOString() }); toast('الصورة اتقبلت.'); route(); }
      catch (ex) { toast(ex.message); }
    };
  }
  for (const b of document.querySelectorAll('[data-reject-photo]')) {
    b.onclick = async () => {
      try { await update('business_photos', `id=eq.${esc(b.dataset.rejectPhoto)}`, { status: 'rejected', reviewed_by: userId(), reviewed_at: new Date().toISOString() }); toast('الصورة اترفضت.'); route(); }
      catch (ex) { toast(ex.message); }
    };
  }
}

async function viewUsers() {
  const rows = await select('profiles', 'select=id,full_name,phone,role,can_approve,can_edit,can_manage_taxonomy,can_review_photos,can_manage_users,is_active&order=created_at');
  const isSuper = profile.role === 'super_admin';
  render(`<h1>الإدارة</h1>${adminTabs('users')}
    <p class="note">${isSuper ? 'تقدر تغيّر دور وصلاحيات أي حساب.' : 'بتشوف الحسابات بس، وتغيير الأدوار للمدير الرئيسي.'}</p>
    <table><thead><tr><th>الاسم</th><th>الدور</th><th>الصلاحيات</th></tr></thead><tbody>
    ${rows.map((u) => `<tr>
      <td>${esc(u.full_name || '—')}<div class="meta">${esc(u.id.slice(0, 8))}</div></td>
      <td>${isSuper ? `<select data-role="${esc(u.id)}">
          ${['owner', 'moderator', 'super_admin'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r === 'owner' ? 'صاحب نشاط' : r === 'moderator' ? 'مشرف' : 'مدير رئيسي'}</option>`).join('')}
        </select>` : esc(u.role)}</td>
      <td class="meta">${isSuper && u.role === 'moderator' ? ['can_approve', 'can_edit', 'can_manage_taxonomy', 'can_review_photos', 'can_manage_users']
        .map((k) => `<label style="display:inline-flex;gap:6px;align-items:center;margin-inline-end:10px">
          <input type="checkbox" data-perm="${esc(u.id)}" data-key="${k}" ${u[k] ? 'checked' : ''}> ${k.replace('can_', '')}</label>`).join('') : '—'}</td>
    </tr>`).join('')}
    </tbody></table>`);
  for (const sel of document.querySelectorAll('[data-role]')) {
    sel.onchange = async () => {
      try { await update('profiles', `id=eq.${esc(sel.dataset.role)}`, { role: sel.value }); toast('الدور اتغيّر.'); route(); }
      catch (ex) { toast('مقدرناش: ' + ex.message); }
    };
  }
  for (const cb of document.querySelectorAll('[data-perm]')) {
    cb.onchange = async () => {
      try { await update('profiles', `id=eq.${esc(cb.dataset.perm)}`, { [cb.dataset.key]: cb.checked }); toast('الصلاحية اتغيّرت.'); }
      catch (ex) { toast('مقدرناش: ' + ex.message); cb.checked = !cb.checked; }
    };
  }
}

async function viewLog() {
  const rows = await select('audit_log', 'select=id,actor_id,action,target_id,details,created_at&order=created_at.desc&limit=100');
  render(`<h1>الإدارة</h1>${adminTabs('log')}
    <table><thead><tr><th>الوقت</th><th>العملية</th><th>الهدف</th><th>التفاصيل</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td class="meta">${esc(new Date(r.created_at).toLocaleString('ar-EG'))}</td>
      <td>${esc(r.action)}</td><td class="meta">${esc((r.target_id || '').slice(0, 8))}</td>
      <td class="meta">${esc(JSON.stringify(r.details))}</td></tr>`).join('')}
    </tbody></table>`);
}

// ---------------- الراوتر ----------------
function viewNotFound() {
  render(`<h1>الصفحة مش موجودة</h1><p class="meta">اللينك ممكن يكون قديم أو فيه غلطة.</p>
    <div class="actions"><a class="ghost" href="#/dir">رجوع للدليل</a></div>`);
}

async function route() {
  const hash = pathToHash();
  const [pathPart, queryPart] = hash.slice(1).split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');
  const [head, second] = parts;
  const pub = () => publicViews.route(parts, params);

  if (!getSession()) {
    navFor();
    if (head === 'signup') return viewSignup();
    if (head === 'login') return viewLogin();
    const pubView = pub();
    if (pubView !== false) return pubView;
    return viewNotFound();
  }

  if (!profile) profile = await myProfile();
  navFor();

  if (!parts.length) return go(isStaff(profile) ? '#/admin' : '#/owner');
  if (head === 'login' || head === 'signup') return go('#/');
  { const pubView = pub(); if (pubView !== false) return pubView; }
  if (head === 'owner') return viewOwner();
  if (head === 'business') return viewBusinessForm(second || 'new');
  if (head === 'admin') {
    if (!isStaff(profile)) { render('<h1>مش مسموح</h1><p class="meta">الحساب ده مش من فريق الإدارة.</p>'); return; }
    if (!second) return viewAdminQueue();
    if (second === 'all') return viewAdminAll();
    if (second === 'taxonomy') return canTaxonomy(profile) ? viewTaxonomy() : render('<h1>مش مسموح</h1>');
    if (second === 'photos') return canPhotos(profile) ? viewPhotos() : render('<h1>مش مسموح</h1>');
    if (second === 'users') return viewUsers();
    if (second === 'log') return viewLog();
  }
  return viewNotFound();
}

const routeFailed = (e) => render(`<h1>حصل خطأ</h1><p class="error">${esc(e.message)}</p>`);
window.addEventListener('hashchange', () => { route().catch(routeFailed); });
window.addEventListener('popstate', () => { route().catch(routeFailed); });

// أي لينك داخلي (#/...) بيتحوّل لمسار نضيف من غير ما الصفحة تعيد التحميل
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest ? e.target.closest('a[href^="#/"]') : null;
  if (!a || a.target === '_blank') return;
  e.preventDefault();
  go(a.getAttribute('href'));
});

(async function start() {
  try {
    if (getSession()) { await me(); profile = await myProfile(); }
    await loadLookups();
  } catch (e) {
    console.error(e);
  }
  route().catch((e) => render(`<h1>حصل خطأ</h1><p class="error">${esc(e.message)}</p>`));
})();
