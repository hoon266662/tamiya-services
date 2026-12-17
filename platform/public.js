// الصفحات العامة: دليل الأنشطة المنشورة، صفحة مستقلة لكل نشاط، والقرى والخرائط.
// مفيش أي صلاحيات جديدة هنا: الزائر بيقرأ من القاعدة بالـ RLS، فبيشوف المنشور بس.

export function makePublicViews(ctx) {
  const { esc, select, photoUrl, render, toast } = ctx;
  const getCategories = ctx.getCategories || (() => []);
  const getVillages = ctx.getVillages || (() => []);

  const FIELDS = 'id,name_ar,specialty,address_text,phone,whatsapp,hours_text,description,category_id,village_id,lat,lng';
  let cache = null;
  let term = '';

  const digits = (p) => String(p || '').replace(/[^\d]/g, '');
  function waNumber(p) {
    let d = digits(p);
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('0')) d = '20' + d.slice(1);
    return d;
  }
  const catOf = (id) => getCategories().find((c) => String(c.id) === String(id)) || {};
  const vilOf = (id) => getVillages().find((v) => String(v.id) === String(id)) || {};

  function mapsUrl(b) {
    if (b.lat != null && b.lng != null) return `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`;
    const q = [b.name_ar, b.address_text, vilOf(b.village_id).name_ar, 'مركز طامية', 'الفيوم'].filter(Boolean).join(' ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }
  const villageMapsUrl = (v) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name_ar, 'مركز طامية', 'الفيوم'].filter(Boolean).join(' '))}`;

  async function loadPublished() {
    if (cache) return cache;
    const rows = await select('businesses', `select=${FIELDS}&status=eq.published&order=name_ar&limit=500`);
    cache = rows || [];
    return cache;
  }
  function resetCache() { cache = null; }

  const empty = (msg) => `<div class="card"><p class="meta">${esc(msg)}</p></div>`;

  function card(b) {
    const cat = catOf(b.category_id);
    const vil = vilOf(b.village_id);
    return `<div class="item">
      <h3><a class="item-link" href="#/b/${esc(b.id)}">${esc(b.name_ar)}</a></h3>
      <p class="meta">${esc(cat.name_ar || '')}${vil.name_ar ? ' · ' + esc(vil.name_ar) : ''}${b.specialty ? ' · ' + esc(b.specialty) : ''}</p>
      ${b.address_text ? `<p class="meta">${esc(b.address_text)}</p>` : ''}
      <div class="actions">
        <a class="ghost small" href="#/b/${esc(b.id)}">التفاصيل</a>
        ${b.phone ? `<a class="ghost small" href="tel:${esc(digits(b.phone))}">اتصال</a>` : ''}
        <a class="ghost small" href="${esc(mapsUrl(b))}" target="_blank" rel="noopener">الخريطة</a>
      </div>
    </div>`;
  }

  // ---------------- الدليل ----------------
  async function viewDirectory(params) {
    const rows = await loadPublished();
    const cats = getCategories().filter((c) => c.is_active !== false);
    const vils = getVillages().filter((v) => v.is_active !== false);
    const cat = params.get('cat') || '';
    const vil = params.get('village') || '';
    const href = (nextCat, nextVil) => {
      const q = new URLSearchParams();
      if (nextCat) q.set('cat', nextCat);
      if (nextVil) q.set('village', nextVil);
      const s = q.toString();
      return `#/dir${s ? '?' + s : ''}`;
    };

    render(`
      <section class="hero">
        <h1>دليل خدمات مركز طامية</h1>
        <p class="meta">${rows.length} نشاط منشور · ${vils.length} قرية ومنطقة</p>
        <input id="q" type="search" class="searchbox" placeholder="دوّر باسم النشاط أو التخصص أو العنوان" value="${esc(term)}" aria-label="بحث">
      </section>
      <div class="chips" role="group" aria-label="الأقسام">
        <a class="chip-link" href="${href('', vil)}" aria-current="${!cat}">كل الأقسام</a>
        ${cats.map((c) => `<a class="chip-link" href="${href(c.slug, vil)}" aria-current="${cat === c.slug}">${esc(c.name_ar)}</a>`).join('')}
      </div>
      <div class="chips" role="group" aria-label="القرى والمناطق">
        <a class="chip-link" href="${href(cat, '')}" aria-current="${!vil}">كل القرى</a>
        ${vils.map((v) => `<a class="chip-link" href="${href(cat, v.id)}" aria-current="${String(v.id) === String(vil)}">${esc(v.name_ar)}</a>`).join('')}
      </div>
      <p class="meta" id="count"></p>
      <div class="list" id="results"></div>
      <p class="note">الدليل بيعرض الأنشطة اللي اعتمدتها الإدارة بس. لو عندك نشاط، <a href="#/signup">افتح حساب صاحب نشاط</a> وضيفه.</p>
    `);

    const apply = () => {
      const t = term.trim();
      const filtered = rows.filter((b) => {
        if (cat && (catOf(b.category_id).slug || '') !== cat) return false;
        if (vil && String(b.village_id) !== String(vil)) return false;
        if (!t) return true;
        const hay = [b.name_ar, b.specialty, b.address_text, b.description,
          catOf(b.category_id).name_ar, vilOf(b.village_id).name_ar].filter(Boolean).join(' ');
        return hay.includes(t);
      });
      document.getElementById('count').textContent = filtered.length ? `${filtered.length} نتيجة` : '';
      document.getElementById('results').innerHTML = filtered.length
        ? filtered.map(card).join('')
        : empty(rows.length
          ? 'مفيش نتايج مطابقة. جرّب كلمة تانية أو شيل الفلاتر.'
          : 'الدليل لسه فاضي. الأنشطة هتظهر هنا أول ما الإدارة تعتمدها.');
    };
    document.getElementById('q').oninput = (e) => { term = e.target.value; apply(); };
    apply();
  }

  // ---------------- صفحة النشاط ----------------
  async function viewBusinessPublic(id) {
    const rows = id ? await select('businesses', `select=*&id=eq.${encodeURIComponent(id)}`) : [];
    if (!rows.length) {
      render(`<h1>النشاط مش متاح</h1><p class="meta">ممكن يكون لسه ما اتنشرش أو اتشال من الدليل.</p>
        <div class="actions"><a class="ghost" href="#/dir">رجوع للدليل</a></div>`);
      return;
    }
    const b = rows[0];
    const cat = catOf(b.category_id);
    const vil = vilOf(b.village_id);
    const wa = waNumber(b.whatsapp || b.phone);
    const photos = [];
    try {
      const ps = await select('business_photos', `select=storage_path&business_id=eq.${b.id}&status=eq.approved&order=sort_order&limit=12`);
      for (const p of (ps || [])) {
        const u = await photoUrl(p.storage_path);
        if (u) photos.push(u);
      }
    } catch { /* الزائر مش مسموح له يفتح الصور دلوقتي */ }

    render(`
      <a class="back" href="#/dir">→ الدليل</a>
      <section class="biz-head">
        <h1>${esc(b.name_ar)}</h1>
        <p class="meta">${esc(cat.name_ar || '')}${vil.name_ar ? ' · ' + esc(vil.name_ar) : ''}</p>
        ${b.specialty ? `<p class="biz-spec">${esc(b.specialty)}</p>` : ''}
      </section>
      <div class="actions">
        ${b.phone ? `<a class="primary" href="tel:${esc(digits(b.phone))}">اتصال</a>` : ''}
        ${wa ? `<a class="ghost" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a>` : ''}
        <a class="ghost" href="${esc(mapsUrl(b))}" target="_blank" rel="noopener">الخريطة</a>
        <button class="ghost" type="button" id="shareBtn">شارك</button>
      </div>
      <div class="card">
        ${b.address_text ? `<p><strong>العنوان:</strong> ${esc(b.address_text)}</p>` : ''}
        ${b.hours_text ? `<p><strong>المواعيد:</strong> ${esc(b.hours_text)}</p>` : ''}
        ${b.description ? `<p>${esc(b.description)}</p>` : ''}
        ${!b.address_text && !b.hours_text && !b.description ? '<p class="meta">مفيش تفاصيل إضافية.</p>' : ''}
        ${b.phone ? `<p class="meta">تليفون: <span dir="ltr">${esc(b.phone)}</span></p>` : ''}
      </div>
      ${photos.length ? `<h2>صور</h2><div class="photos">${photos.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}
      <h2>كمان في ${esc(vil.name_ar || 'المركز')}</h2>
      <div class="list" id="more"></div>
    `);

    const more = (await loadPublished())
      .filter((x) => x.id !== b.id && (String(x.village_id) === String(b.village_id) || x.category_id === b.category_id))
      .slice(0, 6);
    document.getElementById('more').innerHTML = more.length
      ? more.map(card).join('')
      : empty('مفيش أنشطة تانية منشورة قريبة.');

    const btn = document.getElementById('shareBtn');
    if (btn) {
      btn.onclick = async () => {
        const url = location.href;
        const text = `${b.name_ar} — دليل خدمات مركز طامية`;
        try {
          if (navigator.share) { await navigator.share({ title: b.name_ar, text, url }); return; }
          await navigator.clipboard.writeText(url);
          toast('اللينك اتنسخ.');
        } catch { /* المستخدم قفل المشاركة */ }
      };
    }
  }

  // ---------------- القرى والخرائط ----------------
  async function viewVillages() {
    const rows = await loadPublished();
    const vils = getVillages().filter((v) => v.is_active !== false);
    render(`
      <a class="back" href="#/dir">→ الدليل</a>
      <h1>القرى والمناطق</h1>
      <p class="meta">كل قرية ومنطقة في المركز، وعدد الأنشطة المنشورة فيها.</p>
      <div class="grid">
        ${vils.map((v) => {
          const items = rows.filter((b) => String(b.village_id) === String(v.id));
          const byCat = {};
          for (const b of items) {
            const n = catOf(b.category_id).name_ar || 'أخرى';
            byCat[n] = (byCat[n] || 0) + 1;
          }
          return `<div class="vcard">
            <h2>${esc(v.name_ar)}</h2>
            <p class="meta">${items.length} نشاط منشور</p>
            <p class="meta">${Object.entries(byCat).map(([n, c]) => `${esc(n)} (${c})`).join(' · ') || 'لسه مفيش أنشطة منشورة'}</p>
            <div class="actions">
              <a class="ghost small" href="#/v/${esc(String(v.id))}">افتح القرية</a>
              <a class="ghost small" href="${esc(villageMapsUrl(v))}" target="_blank" rel="noopener">الخريطة</a>
            </div>
          </div>`;
        }).join('')}
      </div>`);
  }

  async function viewVillage(id) {
    const v = getVillages().find((x) => String(x.id) === String(id));
    if (!v) {
      render(`<h1>القرية مش موجودة</h1><div class="actions"><a class="ghost" href="#/villages">رجوع للقرى</a></div>`);
      return;
    }
    const rows = (await loadPublished()).filter((b) => String(b.village_id) === String(v.id));
    const groups = {};
    for (const b of rows) {
      const k = catOf(b.category_id).name_ar || 'أخرى';
      (groups[k] = groups[k] || []).push(b);
    }
    render(`
      <a class="back" href="#/villages">→ القرى</a>
      <h1>${esc(v.name_ar)}</h1>
      <p class="meta">${rows.length} نشاط منشور</p>
      <div class="actions">
        <a class="ghost" href="${esc(villageMapsUrl(v))}" target="_blank" rel="noopener">خريطة ${esc(v.name_ar)}</a>
        <a class="ghost" href="#/dir?village=${esc(String(v.id))}">كل نشاط في ${esc(v.name_ar)}</a>
      </div>
      ${Object.entries(groups).map(([n, list]) => `<h2>${esc(n)}</h2><div class="list">${list.map(card).join('')}</div>`).join('')
        || '<div class="card"><p class="meta">لسه مفيش أنشطة منشورة في القرية دي.</p></div>'}
    `);
  }

  function route(parts, params) {
    const [head, second] = parts;
    if (!parts.length) return viewDirectory(params);
    if (head === 'dir') return viewDirectory(params);
    if (head === 'b') return viewBusinessPublic(second);
    if (head === 'villages') return viewVillages();
    if (head === 'v') return viewVillage(second);
    return false;
  }

  return { route, resetCache };
}
