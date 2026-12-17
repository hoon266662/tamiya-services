// طبقة الاتصال بـ Supabase: تسجيل دخول + REST + تخزين الصور.
// المفتاح ده عام (publishable) وكل الصلاحيات بتتفرض بـ RLS على السيرفر.

export const SB = {
  url: 'https://gacwjzlopqlvszlpuxdc.supabase.co',
  key: 'sb_publishable_SWZRNQDXW8BxqKdtMqY3JA_x8TMXGjv',
};

const SESSION_KEY = 'tamiya-platform-session-v1';

let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { session = null; }

function save(next) {
  session = next;
  if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  else localStorage.removeItem(SESSION_KEY);
}

export function getSession() { return session; }
export function token() { return session && session.access_token; }
export function userId() { return session && session.user && session.user.id; }
export function userEmail() { return session && session.user && session.user.email; }

async function raw(path, { method = 'GET', body, headers = {}, auth = true, isForm = false } = {}) {
  const h = { apikey: SB.key, ...headers };
  if (auth) h.Authorization = `Bearer ${token() || SB.key}`;
  if (body !== undefined && !isForm) h['Content-Type'] = 'application/json';
  const res = await fetch(SB.url + path, {
    method,
    headers: h,
    body: body === undefined ? undefined : (isForm ? body : JSON.stringify(body)),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error_description || data.msg)) || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function refresh() {
  if (!session || !session.refresh_token) throw new Error('انتهت الجلسة');
  const data = await raw('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', body: { refresh_token: session.refresh_token }, auth: false,
  });
  save(data);
  return data;
}

async function withRetry(fn) {
  try { return await fn(); }
  catch (e) {
    if (e.status === 401 && session && session.refresh_token) {
      await refresh();
      return fn();
    }
    throw e;
  }
}

export async function signIn(email, password) {
  const data = await raw('/auth/v1/token?grant_type=password', {
    method: 'POST', body: { email, password }, auth: false,
  });
  const me = await raw('/auth/v1/user', { headers: { Authorization: `Bearer ${data.access_token}` }, auth: false });
  save({ ...data, user: me });
  return me;
}

export async function signUp(email, password, fullName) {
  const data = await raw('/auth/v1/signup', {
    method: 'POST',
    body: { email, password, data: { full_name: fullName || '' } },
    auth: false,
  });
  if (data && data.access_token) {
    const me = await raw('/auth/v1/user', { headers: { Authorization: `Bearer ${data.access_token}` }, auth: false });
    save({ ...data, user: me });
    return { confirmed: true, user: me };
  }
  return { confirmed: false };
}

export function signOut() {
  const t = token();
  save(null);
  if (t) fetch(`${SB.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: SB.key, Authorization: `Bearer ${t}` } }).catch(() => {});
}

export async function me() {
  if (!session) return null;
  return withRetry(async () => {
    const u = await raw('/auth/v1/user');
    save({ ...session, user: u });
    return u;
  });
}

// ---------- REST ----------
export async function select(table, query = '') {
  return withRetry(() => raw(`/rest/v1/${table}${query ? '?' + query : ''}`));
}

export async function insert(table, rows, { prefer = 'return=representation' } = {}) {
  return withRetry(() => raw(`/rest/v1/${table}`, { method: 'POST', body: rows, headers: { Prefer: prefer } }));
}

export async function update(table, query, patch, { prefer = 'return=representation' } = {}) {
  return withRetry(() => raw(`/rest/v1/${table}?${query}`, { method: 'PATCH', body: patch, headers: { Prefer: prefer } }));
}

export async function remove(table, query) {
  return withRetry(() => raw(`/rest/v1/${table}?${query}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }));
}

export async function rpc(fn, args = {}) {
  return withRetry(() => raw(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args }));
}

// ---------- الملف الشخصي ----------
export async function myProfile() {
  if (!userId()) return null;
  const rows = await select('profiles', `select=*&id=eq.${userId()}`);
  return rows[0] || null;
}

export function isStaff(profile) {
  return !!profile && profile.is_active && (profile.role === 'super_admin' || profile.role === 'moderator');
}
export function canApprove(profile) {
  return !!profile && profile.is_active && (profile.role === 'super_admin' || (profile.role === 'moderator' && profile.can_approve));
}
export function canEdit(profile) {
  return !!profile && profile.is_active && (profile.role === 'super_admin' || (profile.role === 'moderator' && profile.can_edit));
}
export function canTaxonomy(profile) {
  return !!profile && profile.is_active && (profile.role === 'super_admin' || (profile.role === 'moderator' && profile.can_manage_taxonomy));
}
export function canPhotos(profile) {
  return !!profile && profile.is_active && (profile.role === 'super_admin' || (profile.role === 'moderator' && profile.can_review_photos));
}

// ---------- التخزين ----------
export async function uploadPhoto(file, businessId) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${userId()}/${businessId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  await withRetry(() => raw(`/storage/v1/object/business-photos/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' },
    body: file,
    isForm: true,
  }));
  await insert('business_photos', [{ business_id: businessId, storage_path: path, status: 'pending' }]);
  return path;
}

export async function photoUrl(path) {
  try {
    const data = await withRetry(() => raw(`/storage/v1/object/sign/business-photos/${path}`, {
      method: 'POST', body: { expiresIn: 3600 },
    }));
    const signed = data && (data.signedURL || data.signedUrl);
    return signed ? `${SB.url}/storage/v1${signed}` : null;
  } catch {
    return null;
  }
}
