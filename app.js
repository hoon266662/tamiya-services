'use strict';
const categories={
 doctors:['الأطباء','دكاترة وعيادات ومراكز طبية','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
 pharmacies:['الصيدليات','صيدليات طامية وباقي مراكز الفيوم','M7 20a5 5 0 0 1-3-8l8-8a5 5 0 0 1 8 7l-8 8a5 5 0 0 1-5 1ZM8 8l8 8'],
 crafts:['الصنايعية','الحرفيين وخدمات الصيانة','M13.5 6.5 17 3a5 5 0 0 1 .5 6L8 18.5A2.5 2.5 0 0 1 4.5 15l9.5-9.5M4 20h.01'],
 shops:['المحلات والأنشطة التجارية','محلات الأكل والتسوق والخدمات','M3 8h18l-2-5H5zM4 8v12h16V8M9 20v-7h6v7'],
 transport:['المواصلات','خطوط السير والمواقف','M4 17V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10H4Zm0-6h16M7 17v3m10-3v3M8 14h.01M16 14h.01'],
 education:['المدرسين والتعليم','مدرسين ودروس خصوصية حسب المادة والمنطقة','M2 9l10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m3 0v6'],
 jobs:['الوظائف','فرص الشغل المتاحة','M3 7h18v13H3zM8 7V4h8v3M3 12l9 3 9-3M12 13v3'],
 ads:['الإعلانات المبوبة','إعلانات الخدمات والبيع والشراء','M4 10v5h4l9 3V7l-9 3H4ZM8 15l1.5 5h3L11 16m9-7 2-1m-2 8 2 1'],
 housing:['عقارات','إيجار وبيع الشقق والمحلات','M3 11l9-7 9 7M5 10v10h14V10m-9 10v-6h4v6'],
 public:['الخدمات الحكومية والمجتمعية','جهات ومكاتب الخدمات العامة','M3 8l9-4 9 4M5 9h14M6 10v7m4-7v7m4-7v7m4-7v7M4 18h16M3 21h18'],
 events:['الفعاليات والمناسبات','قاعات وتصوير وتجهيز المناسبات','M12 3v7m-3-3h6M5 13v7h14v-7H5Zm2-3h10v3H7zM3 20h18'],
 sport:['رياضة ولياقة','ملاعب ونوادي وصالات تدريب','M7 8v8m10-8v8M3 10v4m18-4v4M3 12h4m10 0h4M7 12h10'],
 produce:['أسعار الخضروات والفاكهة','سجّل سعر الصنف وتاريخ السعر','M14 6c-2-4 1-5 4-4-1 3-2 4-4 4ZM12 8c-2-2-8-2-8 4 0 3 2 8 5 8 1 0 2-1 3-1s2 1 3 1c3 0 5-5 5-8 0-6-6-6-8-4Zm0 0V4'],
 market:['متابعة الأسعار والسوق','سجّل أسعار المنتجات والخدمات وقارن تواريخها','M3 20h18M5 17v-4h3v4m3 0v-7h3v7m3 0v-10h3v10M4 9l5-3 4 1 6-4']
};
const $=id=>document.getElementById(id), listKey='tamiya-services-edits-v1', pinKey='tamiya-services-pin-v1';
const native=window.TamiyaLocal;
let source=[], edits=Object.create(null), rows=[], ready=false, cat='', q='', town='طامية', type='', limit=24, unlocked=false, routeInitialized=false, attempts=0, busy=false;
const fields={name:160,kind:160,town:100,address:320,hours:320,phone:40,second:40};
const prices=key=>key==='produce'||key==='market';
const priceValue=v=>String(v??'').trim().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٫,]/g,'.');
const priceSeeds={produce:['طماطم','بطاطس','بصل','فلفل','خيار','بامية','فراولة','برتقال'],market:['فراخ','لحمة','بيض','أرز','سكر','زيت']};
function cairoDate(timestamp){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(timestamp));return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
function displayDate(iso){return new Intl.DateTimeFormat('ar-EG',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));}
function validDate(s){if(typeof s!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;}
const todayCairo=()=>cairoDate(Date.now());
function validatePrice(row){const price=priceValue(row.price);if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(price)||typeof row.unit!=='string'||!row.unit.trim()||row.unit.length>25||typeof row.note!=='string'||row.note.length>250)throw Error('invalid price');let date=row.date,time=row.time;if(!date&&typeof time==='string')date=cairoDate(time);if(!validDate(date)||date>todayCairo())throw Error('invalid date');if(typeof time!=='string'||!/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(time)||Number.isNaN(new Date(time).getTime()))time='';return {cat:row.cat,name:row.name.trim(),price:Number(price),date,time,unit:row.unit.trim(),note:row.note.trim()};}
const toPrice=n=>new Intl.NumberFormat('ar-EG',{style:'currency',currency:'EGP',maximumFractionDigits:2}).format(n);
const number=n=>new Intl.NumberFormat('ar-EG').format(n);
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function icon(key){const node=document.createElementNS('http://www.w3.org/2000/svg','svg');node.setAttribute('viewBox','0 0 24 24');node.setAttribute('aria-hidden','true');const path=document.createElementNS(node.namespaceURI,'path');path.setAttribute('d',categories[key]?.[2]||'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v7H3zM14 15h7v7h-7z');node.append(path);return node;}
function glyph(key){const g=el('span',undefined,'glyph');g.append(icon(key));return g;}
function normalize(v){return String(v??'').normalize('NFKC').toLowerCase().replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
function dial(raw){const p=String(raw||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[\s\-().]/g,'');return /^\+?\d{5,16}$/.test(p)?p:'';}
function wa(value){if(/^01[0125]\d{8}$/.test(value))return '2'+value;if(/^\+?201[0125]\d{8}$/.test(value))return value.replace(/^\+/,'');if(/^00201[0125]\d{8}$/.test(value))return value.slice(2);return '';}
function option(value,title){return new Option(title,value);}
function anchor(href,text,cls,external){const a=el('a',text,cls);a.href=href;if(external){a.target=native?'_self':'_blank';a.rel='noopener noreferrer';}return a;}
function store(key,value){localStorage.setItem(key,JSON.stringify(value));}
function load(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function message(text,ok=false){$('adminError').textContent=text;$('adminError').classList.toggle('ok',ok);}
function validCat(v){return Object.prototype.hasOwnProperty.call(categories,v);}
function validateLocal(v){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('invalid');
 const clean=Object.create(null);
 const original=new Set(source.map(x=>x.id));
 const entries=Object.entries(v);if(entries.length>1500)throw Error('oversize');
 for(const [id,x] of entries){
  if(!/^(?:custom-[a-z0-9-]{20,50}|[a-z]+-[0-9a-f]{16})$/.test(id)||(!id.startsWith('custom-')&&!original.has(id))||!x||typeof x!=='object')throw Error('invalid item');
  if(x.hidden===true){if(original.has(id))clean[id]={hidden:true};continue;}
  if(!validCat(x.cat)||typeof x.name!=='string'||!x.name.trim())throw Error('invalid item');
  if(prices(x.cat)){if(x.name.length>160)throw Error('invalid product');clean[id]=validatePrice(x);continue;}
  const rec={cat:x.cat};for(const [k,max] of Object.entries(fields)){const val=x[k]??'';if(typeof val!=='string'||val.length>max)throw Error('invalid field');rec[k]=val.trim();}
  for(const k of ['phone','second'])if(rec[k]&&!dial(rec[k]))throw Error('invalid phone');
  if(x.photo!==undefined&&x.photo!==''){if(typeof x.photo!=='string'||x.photo.length>65000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x.photo))throw Error('invalid photo');rec.photo=x.photo;}
  clean[id]=rec;
 }
 return clean;
}
function applyEdits(){
 const now=new Map(source.map(x=>[x.id,x]));
 for(const [id,e] of Object.entries(edits)){
  if(e.hidden){now.delete(id);continue;}
  now.set(id,{...e,id,source:'تعديل على الجهاز',confidence:'غير مؤكد'});
 }
 rows=[...now.values()].map(r=>({...r,search:normalize([r.name,r.kind,r.town,r.address,r.phone,r.second,r.unit,r.note,categories[r.cat][0]].join(' '))}));
}
function replaceEdits(value){const clean=validateLocal(value);store(listKey,clean);edits=clean;applyEdits();render();refreshPick();}
function route(){
 const next=location.hash.slice(1);const nextCat=validCat(next)?next:'';
 if(!routeInitialized||nextCat!==cat){cat=nextCat;q='';$('q').value='';town='طامية';type='';limit=24;if(routeInitialized)window.scrollTo(0,0);}
 routeInitialized=true;render();
}
function render(){
 if(!ready)return;
 const scoped=cat?rows.filter(r=>r.cat===cat):rows;const showResults=Boolean(cat||q.trim());
 $('homeIntro').hidden=showResults;$('adCallout').hidden=cat!=='ads';$('contacts').hidden=showResults&&cat!=='ads';$('catCount').textContent=number(Object.keys(categories).length)+' قسم';
 for(const [key,id] of [['','dockHome'],['doctors','dockHealth'],['education','dockTeach'],['ads','dockAds']]){const a=$(id);if(key===cat)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 $('crumb').hidden=!cat;$('heading').hidden=!cat;$('categories').hidden=showResults;$('results').hidden=!showResults;
 if(cat){$('current').textContent=categories[cat][0];$('sectionTitle').textContent=categories[cat][0];$('sectionDesc').textContent=categories[cat][1];$('heading').className='section-head cat-'+cat;$('sectionIcon').replaceChildren(icon(cat));}
 $('tileGrid').replaceChildren(...Object.keys(categories).map(key=>{
  const n=rows.filter(r=>r.cat===key).length;
  const t=anchor('#'+key,undefined,'tile cat-'+key);const sub=el('span',undefined,'tile-text');sub.append(el('strong',categories[key][0]),el('small',prices(key)?'أسعار السوق المحلي':n?number(n)+' مدخل':'لسه بتتضاف'));t.append(glyph(key),sub);return t;
 }));
 if(!showResults)return;
 $('filters').hidden=!cat||!scoped.length||prices(cat);
 if(cat&&scoped.length&&!prices(cat)){
  const towns=[...new Set(scoped.map(x=>x.town).filter(Boolean))];towns.sort((a,b)=>(a==='طامية'?-1:b==='طامية'?1:a.localeCompare(b,'ar')));
  if(town&&!towns.includes(town))town='';
  $('town').replaceChildren(option('','كل المراكز'),...towns.map(v=>option(v,v)));$('town').value=town;
  const kinds=[...new Set(scoped.filter(x=>!town||x.town===town).map(x=>x.kind).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  if(type&&!kinds.includes(type))type='';$('kindLabel').hidden=kinds.length<2;
  $('kind').replaceChildren(option('','كل التصنيفات'),...kinds.map(v=>option(v,v)));$('kind').value=type;
 }
 $('priceSummary').hidden=!prices(cat);$('priceTable').hidden=!prices(cat);
 const tokens=normalize(q).split(' ').filter(Boolean);
 const found=scoped.filter(r=>(!cat||prices(cat)||(!town||r.town===town)&&(!type||r.kind===type))&&tokens.every(word=>r.search.includes(word)));if(prices(cat))found.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||''));
 $('resultsTitle').textContent=cat&&!q.trim()?'الدليل':'نتائج البحث';$('count').textContent=found.length?number(found.length)+' نتيجة':'';
 $('cards').replaceChildren(...(prices(cat)?[]:found.slice(0,limit).map(card)));if(prices(cat))renderPrices(found.slice(0,limit),scoped);$('more').hidden=found.length<=limit;
 $('empty').hidden=found.length>0;
 if(!found.length){
  if(!scoped.length&&cat){$('empty').replaceChildren(glyph(cat),el('h3','لسه بتتضاف'),el('p',prices(cat)?'مفيش أصناف ظاهرة في القسم ده.':'مفيش بيانات منشورة في القسم ده لحد دلوقتي.'));}
  else {const parts=[glyph(cat),el('h3','مفيش نتائج'),el('p','جرّب اسم أو كلمة تانية، أو وسّع الاختيارات.')];if(cat&&(town||type)){const b=el('button','عرض كل المراكز والتصنيفات','primary');b.type='button';b.onclick=()=>{town='';type='';render();};parts.push(b);}$('empty').replaceChildren(...parts);}
 }
}
function renderPrices(shown,all){
 const dated=all.filter(r=>r.date).sort((a,b)=>b.date.localeCompare(a.date)||(b.time||'').localeCompare(a.time||''));
 $('priceUpdated').textContent=dated.length?'آخر تحديث: '+displayDate(dated[0].date):'آخر تحديث: في انتظار أول أسعار';
 const tbl=el('table');const head=el('thead');const h=el('tr');for(const text of ['الصنف','الوحدة','السعر','التاريخ']){const th=el('th',text);th.scope='col';h.append(th);}head.append(h);tbl.append(head);
 const body=el('tbody');for(const r of shown){const tr=el('tr');const item=el('th',r.name);item.scope='row';if(r.note)item.append(el('small',r.note));tr.append(item,el('td',r.unit||'—'),el('td',r.price==null?'لسه ما اتسجّلش':toPrice(r.price),r.price==null?'price-unset':'price-live'),el('td',r.date?displayDate(r.date):'—'));body.append(tr);}tbl.append(body);$('priceTable').replaceChildren(tbl);$('priceTable').hidden=!shown.length;
}
function card(r){
 const c=el('article',undefined,'card');const head=el('div',undefined,'card-head');const person=el('div',undefined,'person');const avatar=el('span',undefined,'avatar');avatar.setAttribute('aria-hidden','true');if(r.photo){const image=el('img');image.alt='';image.src=r.photo;avatar.append(image);}else{const n=r.name.replace(/^(?:دكتورة|دكتور|د\.)\s*/,'').trim();avatar.textContent=Array.from(n)[0]||'•';}const title=el('div');title.append(el('h3',r.name));if(r.kind)title.append(el('p',r.kind,'kind'));person.append(avatar,title);head.append(person);
 if(r.town)head.append(el('span',r.town,'town'));c.append(head);
 if(r.address)c.append(el('p',r.address,'meta'));
 if(r.hours)c.append(el('p','المواعيد: '+r.hours,'meta'));
 const nums=[...new Set([r.phone,r.second].map(dial).filter(Boolean))];
 if(nums.length){const p=el('p',undefined,'phones');p.append(document.createTextNode('التليفون: '));nums.forEach((n,i)=>{if(i)p.append(document.createTextNode(' / '));const b=el('bdi',n);b.dir='ltr';p.append(b);});c.append(p);}else c.append(el('p','رقم الاتصال مش متاح','phones'));
 if(r.confidence||r.source)c.append(el('p',[r.confidence,r.source].filter(Boolean).join(' · '),'conf'));
 const actions=el('div',undefined,'actions');nums.forEach((n,i)=>actions.append(anchor('tel:'+n,i?'اتصال إضافي':'اتصال','call')));
 const mobile=nums.map(wa).find(Boolean);if(mobile)actions.append(anchor('https://wa.me/'+mobile,'واتساب','wa',true));
 const text=[r.name,r.kind,r.town,r.address,nums.length?'التليفون: '+nums.join(' / '):'','من دليل «خدمات مركز طامية في مكان واحد»'].filter(Boolean).join('\n');
 actions.append(anchor('https://wa.me/?text='+encodeURIComponent(text),'مشاركة واتساب','share',true));c.append(actions);return c;
}
async function verifier(password,salt){
 const bytes=Uint8Array.from(salt);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const result=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes,iterations:600000,hash:'SHA-256'},key,256);
 return [...new Uint8Array(result)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
function refreshPick(){
 const current=$('pick').value;
 $('pick').replaceChildren(option('','إضافة مدخل جديد'),...rows.map(x=>option(x.id,x.name+' · '+categories[x.cat][0])));
 if(rows.some(x=>x.id===current))$('pick').value=current;
}
function fillForm(){
 const selected=rows.find(x=>x.id===$('pick').value);const form=$('entryForm');
 $('formCat').value=selected?.cat||cat||'doctors';for(const k of Object.keys(fields))form.elements.namedItem(k).value=selected?.[k]||'';
 for(const k of ['price','unit','note','date'])form.elements.namedItem(k).value=selected?.[k]??'';syncPriceFields();
 $('hideEntry').hidden=!selected;$('profileFile').value='';$('removePhoto').hidden=!selected?.photo;photoDraft=selected?.photo||'';
}
const tapWindow=3000, tapNeeded=7;
let tapTimes=[], tapTimer=0, pinAttempts=0, pinLockUntil=0, gateState='entry';
const recKey='tamiya-services-recovery-v1', recAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeRecoveryCode(){const bytes=crypto.getRandomValues(new Uint8Array(16));const s=[...bytes].map(n=>recAlphabet[n%32]).join('');return s.slice(0,4)+'-'+s.slice(4,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16);}
const normalizeCode=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function showPinFields(show){$('pinForm').hidden=!show;$('recoveryView').hidden=show;}
function clearGate(){for(const id of ['pin','pinConfirm','recoveryInput'])$(id).value='';for(const id of ['pinError','recoveryError'])$(id).textContent='';$('pinResetPanel').hidden=true;}
function pinMode(){
 const stored=load(pinKey);gateState=stored?'entry':'setup';
 $('gateTitle').textContent=stored?'دخول الإدارة':'رقم سري للإدارة';
 $('gateNote').textContent=stored?'اكتب الرقم السري اللي عملته على الجهاز ده.':'اختار رقم من ٤ أرقام وافتكره. بعد الحفظ هيظهرلك كود استرجاع تحتفظ بيه.';
 $('pinLabel').textContent=stored?'الرقم السري (٤ أرقام)':'الرقم الجديد (٤ أرقام)';
 $('pinConfirmLabel').hidden=stored;$('pinConfirm').hidden=stored;$('pinConfirm').required=!stored;
 $('pinBtn').textContent=stored?'دخول':'حفظ الرقم';
 $('pinReset').parentElement.hidden=!stored;
 clearGate();showPinFields(true);
}
function renewMode(){
 gateState='renew';
 $('gateTitle').textContent='رقم سري جديد';
 $('gateNote').textContent='تمام، الكود صح. اكتب رقم سري جديد للإدارة، وبياناتك وتعديلاتك هتفضل زي ما هي.';
 $('pinLabel').textContent='الرقم الجديد (٤ أرقام)';
 $('pinConfirmLabel').hidden=false;$('pinConfirm').hidden=false;$('pinConfirm').required=true;
 $('pinBtn').textContent='حفظ وفتح الإدارة';$('pinReset').parentElement.hidden=true;
 clearGate();showPinFields(true);$('pin').focus();
}
function openGate(){if(!ready)return;pinMode();if(!$('gate').open)$('gate').showModal();$('pin').focus();}
function openAdmin(){unlocked=true;message('');$('editArea').hidden=false;refreshPick();$('pick').value='';fillForm();if(!$('admin').open)$('admin').showModal();}
function showRecovery(code){
 $('recoveryCode').textContent=code;
 $('recoveryWa').href='https://wa.me/201000314562?text='+encodeURIComponent('كود استرجاع إدارة تطبيق «خدمات مركز طامية في مكان واحد»: '+code+' — احتفظ بالرسالة دي، الكود بيشتغل على نفس الموبايل بس.');
 $('gateTitle').textContent='كود الاسترجاع';
 $('gateNote').textContent='ده كود الاسترجاع بتاعك، وهيتعرض مرة واحدة بس. ابعته لنفسك على واتساب أو انسخه واحفظه في مكان آمن.';
 showPinFields(false);$('recoveryError').textContent='';
}
$('brand').onclick=e=>{e.preventDefault();const now=Date.now();tapTimes=tapTimes.filter(t=>now-t<tapWindow);tapTimes.push(now);clearTimeout(tapTimer);
 if(tapTimes.length>=tapNeeded){tapTimes=[];openGate();return;}
 tapTimer=setTimeout(()=>{if(!tapTimes.length)return;tapTimes=[];if(location.hash)location.hash='';},450);
};
$('gate').addEventListener('close',clearGate);
$('pinReset').onclick=()=>{$('pinResetPanel').hidden=false;$('recoveryError').textContent='';$('recoveryInput').focus();};
$('pinResetCancel').onclick=()=>{$('pinResetPanel').hidden=true;};
$('recoveryDone').onclick=()=>{if(!$('gate').open)return;$('gate').close();openAdmin();};
$('recoveryCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('recoveryCode').textContent);$('recoveryError').textContent='اتنسخ. حافظ عليه.';}catch{$('recoveryError').textContent='انسخه بإيدك واحفظه.';}};
$('recoveryUse').onclick=async()=>{
 if(busy||!$('gate').open)return;
 const saved=load(recKey);
 if(!saved){$('recoveryError').textContent='مفيش كود استرجاع محفوظ على الجهاز ده.';return;}
 const code=normalizeCode($('recoveryInput').value);
 if(code.length!==16){$('recoveryError').textContent='اكتب الكود كامل (١٦ حرف ورقم).';return;}
 if(!window.crypto?.subtle){$('recoveryError').textContent='الاسترجاع محتاج تطبيق أندرويد أو رابط آمن.';return;}
 busy=true;$('recoveryUse').disabled=true;
 try{
  if(await verifier(code,saved.salt)!==saved.hash){$('recoveryError').textContent='الكود مش صح.';return;}
  renewMode();
 }catch{$('recoveryError').textContent='مقدرناش نتحقق من الكود.';}
 finally{busy=false;$('recoveryUse').disabled=false;}
};
$('pinResetGo').onclick=()=>{
 if(!window.confirm('هيتمسح الرقم السري وكود الاسترجاع وكل التعديلات المحفوظة على الجهاز ده. متأكد؟'))return;
 localStorage.removeItem(pinKey);localStorage.removeItem(recKey);localStorage.removeItem(listKey);edits={};applyEdits();render();refreshPick();pinAttempts=0;pinLockUntil=0;pinMode();$('pinError').textContent='اتمسح. اعيّن رقم جديد للإدارة.';
};
$('pinForm').onsubmit=async e=>{
 e.preventDefault();if(busy||!$('gate').open)return;
 if(Date.now()<pinLockUntil){$('pinError').textContent='استنى شوية وبعدين جرّب تاني.';return;}
 if(!window.crypto?.subtle){$('pinError').textContent='الإدارة محتاجة تطبيق أندرويد أو رابط آمن.';return;}
 const pin=$('pin').value.trim();
 if(!/^\d{4}$/.test(pin)){$('pinError').textContent='الرقم لازم ٤ أرقام.';return;}
 busy=true;$('pinBtn').disabled=true;
 try{
  if(gateState==='entry'){
   const saved=load(pinKey);
   if(!saved||await verifier(pin,saved.salt)!==saved.hash){
    pinAttempts++;
    if(pinAttempts>=5){pinLockUntil=Date.now()+30000;pinAttempts=0;$('pinError').textContent='٥ محاولات غلط. استنى ٣٠ ثانية وجرّب تاني.';}
    else $('pinError').textContent='الرقم مش صح. جرّب تاني.';
    return;
   }
   pinAttempts=0;$('gate').close();openAdmin();return;
  }
  if(pin!==$('pinConfirm').value.trim()){$('pinError').textContent='الرقمين مش زي بعض.';return;}
  const salt=[...crypto.getRandomValues(new Uint8Array(16))];store(pinKey,{salt,hash:await verifier(pin,salt)});
  pinAttempts=0;
  if(gateState==='setup'){
   const code=makeRecoveryCode();const rs=[...crypto.getRandomValues(new Uint8Array(16))];store(recKey,{salt:rs,hash:await verifier(normalizeCode(code),rs)});showRecovery(code);
  }else{$('gate').close();openAdmin();}
 }catch{$('pinError').textContent='مقدرناش نحفظ الرقم على الجهاز ده.';}
 finally{$('pin').value='';$('pinConfirm').value='';$('pinBtn').disabled=false;busy=false;}
};
$('admin').addEventListener('close',()=>{unlocked=false;$('entryForm').reset();});
$('formCat').replaceChildren(...Object.keys(categories).map(k=>option(k,categories[k][0])));
function syncPriceFields(){const isPrice=prices($('formCat').value);for(const field of $('entryForm').querySelectorAll('.standard-field'))field.hidden=isPrice;for(const id of ['priceField','unitField','dateField','dateHint','notesField'])$(id).hidden=!isPrice;const dateInput=$('entryForm').elements.namedItem('date');dateInput.max=todayCairo();if(isPrice&&!dateInput.value)dateInput.value=todayCairo();for(const k of ['price','unit'])$('entryForm').elements.namedItem(k).required=isPrice;$('entryNameLabel').textContent=isPrice?'اسم الصنف أو المنتج':'الاسم';const selected=rows.find(x=>x.id===$('pick').value);$('removePhoto').hidden=isPrice||!selected?.photo;}
$('formCat').onchange=syncPriceFields;
$('pick').onchange=()=>{message('');fillForm();};
let photoDraft='';
$('removePhoto').onclick=()=>{photoDraft='';$('profileFile').value='';$('removePhoto').hidden=true;message('الصورة هتتشال بعد الحفظ.',true);};
$('entryForm').onsubmit=async e=>{
 e.preventDefault();if(!unlocked)return;
 const form=e.currentTarget, selectedId=$('pick').value;const v={cat:$('formCat').value};for(const k of Object.keys(fields))v[k]=form.elements.namedItem(k).value.trim();
 if(!v.name){message('اكتب اسم المدخل.');return;}
 if(prices(v.cat)){let record;try{record=validatePrice({cat:v.cat,name:v.name,price:form.elements.namedItem('price').value,date:form.elements.namedItem('date').value,time:new Date().toISOString(),unit:form.elements.namedItem('unit').value,note:form.elements.namedItem('note').value});}catch(err){message(err&&err.message==='invalid date'?'راجع تاريخ السوق: لازم تاريخ صحيح، ومش في المستقبل.':'راجع الوحدة والسعر. اكتب السعر كرقم مثل ٢٥ أو ٢٥٫٥٠.');return;}const key=selectedId||('custom-'+[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join(''));try{replaceEdits({...edits,[key]:record});$('pick').value=key;fillForm();message('اتحفظ السعر على الجهاز بس.',true);}catch{message('مقدرناش نحفظ السعر.');}return;}
 if(['phone','second'].some(k=>v[k]&&!dial(v[k]))){message('اكتب رقم تليفون واحد صحيح في كل خانة.');return;}
 const uploaded=$('profileFile').files?.[0];
 if(uploaded){try{if(uploaded.size>5000000||!['image/jpeg','image/png','image/webp'].includes(uploaded.type))throw Error('image');const image=await createImageBitmap(uploaded);const canvas=document.createElement('canvas');const side=Math.min(image.width,image.height);canvas.width=canvas.height=196;canvas.getContext('2d').drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,196,196);image.close();const data=canvas.toDataURL('image/jpeg',.78);if(!unlocked||$('pick').value!==selectedId)return;v.photo=data;}catch{message('اختار صورة JPG أو PNG أو WebP أقل من ٥ ميجا.');return;}}else if(photoDraft)v.photo=photoDraft;
 const id=selectedId||('custom-'+[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join(''));
 try{replaceEdits({...edits,[id]:v});$('pick').value=id;fillForm();message('اتحفظ على الجهاز بس.',true);}catch{message('مقدرناش نحفظ التعديل.');}
};
$('hideEntry').onclick=()=>{
 const id=$('pick').value;if(!unlocked||!id||!window.confirm('تخفي المدخل ده من الدليل على الجهاز؟'))return;
 const updated={...edits};if(id.startsWith('custom-'))delete updated[id];else updated[id]={hidden:true};
 try{replaceEdits(updated);$('pick').value='';fillForm();message('اتخفى من الدليل على الجهاز.',true);}catch{message('مقدرناش نحفظ التعديل.');}
};
$('backup').onclick=()=>{
 if(!unlocked)return;
 const json=JSON.stringify({version:1,edits},null,2);
 if(native){native.exportEdits(json);return;}
 const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=anchor(url,'');a.download='tamiya-local-edits.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
$('importFile').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!unlocked||!file)return;
 if(file.size>2100000){message('ملف النسخة الاحتياطية حجمه كبير.');return;}
 try{const data=JSON.parse(await file.text());if(!unlocked)return;if(data.version!==1)throw Error('invalid');const checked=validateLocal(data.edits);
 if(!window.confirm('الاستيراد هيستبدل كل التعديلات المحفوظة على الجهاز. تكمّل؟'))return;
 replaceEdits(checked);$('pick').value='';fillForm();message('النسخة اتحفظت على الجهاز.',true);}catch{message('الملف مش نسخة تعديلات صالحة.');}
};
$('q').oninput=e=>{q=e.target.value;limit=24;render();};$('town').onchange=e=>{town=e.target.value;type='';limit=24;render();};$('kind').onchange=e=>{type=e.target.value;limit=24;render();};$('more').onclick=()=>{const old=$('cards').children.length;limit+=24;render();const next=$('cards').children[old];if(next){next.tabIndex=-1;next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});}};
window.addEventListener('hashchange',route);
let installPrompt;
if(!native){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});
 $('install').onclick=async()=>{if(!installPrompt)return;const p=installPrompt;installPrompt=null;$('install').hidden=true;await p.prompt();};
 window.addEventListener('appinstalled',()=>{$('install').hidden=true;});
 if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='الدليل جاهز للتصفح من غير نت.';}).catch(()=>{$('offline').textContent='افتح الدليل على رابط آمن لتفعّل التصفح من غير نت.';});
}else{$('offline').textContent='الدليل موجود على موبايلك وبيشتغل من غير نت.';document.querySelectorAll('footer a,.contact-links a').forEach(a=>a.target='_self');}
fetch('./data.json').then(r=>{if(!r.ok)throw Error('data');return r.json();}).then(data=>{
 source=[...data,...Object.entries(priceSeeds).flatMap(([cat,names])=>names.map((name,i)=>({id:cat+'-'+(i+1).toString(16).padStart(16,'0'),cat,name,price:null,unit:'',note:'',date:'',time:''})))];try{edits=validateLocal(load(listKey)||{});}catch{edits={};}
 applyEdits();ready=true;$('loading').hidden=true;route();
}).catch(()=>{$('loading').textContent='مقدرناش نفتح بيانات الدليل. جرّب تفتح التطبيق تاني.';});
const notices=[['doctors','تصفّح الأطباء والعيادات'],['education','مكان للدروس والمدرّسين'],['produce','أسعار الخضروات والفاكهة'],['ads','صاحب خدمة؟ ابعت إعلانك للمراجعة']];
let noticeIndex=0, pausedNotice=matchMedia('(prefers-reduced-motion: reduce)').matches;
function showNotice(){const [key,text]=notices[noticeIndex];$('noticeLink').href='#'+key;$('noticeLink').textContent=text;$('noticePause').setAttribute('aria-pressed',String(pausedNotice));$('noticePause').setAttribute('aria-label',pausedNotice?'تشغيل تبديل الاختصارات':'إيقاف تبديل الاختصارات');$('noticePause').textContent=pausedNotice?'▷':'Ⅱ';}
function stepNotice(){noticeIndex=(noticeIndex+1)%notices.length;showNotice();}
$('noticePause').onclick=()=>{pausedNotice=!pausedNotice;showNotice();};$('noticeNext').onclick=stepNotice;
window.setInterval(()=>{if(!pausedNotice&&!document.hidden&&!$('homeIntro').hidden&&!$('homeIntro').contains(document.activeElement)&&!$('homeIntro').matches(':hover'))stepNotice();},5200);showNotice();
$('composeAd').onclick=()=>{$('adStatus').replaceChildren();$('adDialog').showModal();};
$('adForm').onsubmit=e=>{
 e.preventDefault();const v=new FormData(e.currentTarget);const values=['adTitle','adType','adArea','adText'].map(k=>String(v.get(k)||'').trim());
 if(values.some(x=>!x)){$('adStatus').textContent='كمّل بيانات الإعلان الأول.';return;}
 const text=['اقتراح إعلان لخدمات مركز طامية','العنوان: '+values[0],'النوع: '+values[1],'المنطقة: '+values[2],'التفاصيل: '+values[3]].join('\n');
 const a=anchor('https://wa.me/201000314562?text='+encodeURIComponent(text),'فتح الرسالة في واتساب',undefined,true);
 $('adStatus').replaceChildren(a);a.click();
};
const splash=$('welcome'), audio=$('recitation'), watchKey='tamiya-welcome-muted';
let muted=load(watchKey)===true, hideWelcome;
function setMute(){audio.muted=muted;$('welcomeMute').setAttribute('aria-pressed',String(muted));$('welcomeMute').textContent=muted?'إلغاء الكتم':'كتم الصوت';}
function showAudioState(playing){$('welcomeAudio').textContent=playing?'إيقاف التلاوة':'تشغيل التلاوة';}
function closeWelcome(){if(splash.open)splash.close();}
function scheduleClose(ms){clearTimeout(hideWelcome);hideWelcome=setTimeout(closeWelcome,ms);}
$('skipWelcome').onclick=closeWelcome;
$('welcomeMute').onclick=()=>{muted=!muted;try{store(watchKey,muted);}catch{}setMute();};
$('welcomeAudio').onclick=()=>{if(audio.paused){audio.play().catch(()=>{});}else{audio.pause();scheduleClose(10000);}};
audio.addEventListener('play',()=>{showAudioState(true);scheduleClose(12000);});audio.addEventListener('pause',()=>showAudioState(false));audio.addEventListener('ended',closeWelcome);
splash.addEventListener('close',()=>{clearTimeout(hideWelcome);audio.pause();try{audio.currentTime=0;}catch{}});
setMute();
try{splash.showModal();scheduleClose(8500);if(!muted)audio.play().catch(()=>showAudioState(false));}catch{}
