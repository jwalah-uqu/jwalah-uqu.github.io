/* منصة نادي الجوالة — جامعة أم القرى
   تعمل بوضعين:
   - مباشر: إذا كان firebase-config.js فيه apiKey ← Firebase Auth + Firestore (والحماية في firestore.rules)
   - تجريبي: بدون إعدادات ← البيانات في متصفح الزائر فقط (للمعاينة) */
{
// ===================== الإعدادات =====================
// اللجان حسب هيكلة النادي 1448هـ
const COMMITTEES = [
  { id: 'pr',      name: 'لجنة العلاقات العامة' },
  { id: 'quality', name: 'لجنة جودة الحياة والتطوير' },
  { id: 'comp',    name: 'لجنة المسابقات والأنشطة الرياضية' },
  { id: 'hr',      name: 'لجنة التقنية والموارد البشرية' },
  { id: 'media',   name: 'قسم الإعلام والتصميم' },
];
// الهيكل: رئيس النادي + 3 نواب، ولكل لجنة رئيسان ونائبان (طلاب وطالبات معًا)
const LIMITS = { president: 1, vp: 3, leader: 2, deputy: 2, patrol_leader: 1 };
// الأرهط: فرق جانبية بجانب اللجان، لكل رهط قائد
const PATROLS = [
  { id: 'makkah', name: 'رهط مكة', g: 'm' }, { id: 'qimma', name: 'رهط القمة', g: 'm' }, { id: 'jood', name: 'رهط الجود', g: 'm' },
  { id: 'himma', name: 'رهط همة', g: 'f' }, { id: 'nukhba', name: 'رهط النخبة', g: 'f' }, { id: 'aoun', name: 'رهط عون', g: 'f' },
];
const pname = id => PATROLS.find(p => p.id === id)?.name || '';
const COLLEGES = ['كلية الحاسبات', 'كلية الهندسة والعمارة الإسلامية', 'كلية العلوم التطبيقية', 'كلية الطب', 'كلية طب الأسنان', 'كلية الصيدلة', 'كلية العلوم الطبية التطبيقية', 'كلية التمريض', 'كلية الصحة العامة والمعلوماتية الصحية', 'كلية إدارة الأعمال', 'كلية الشريعة والدراسات الإسلامية', 'كلية الدعوة وأصول الدين', 'كلية اللغة العربية وآدابها', 'كلية التربية', 'كلية العلوم الاجتماعية'];
const ROLES = { president: 'رئيس النادي', vp: 'نائب الرئيس', leader: 'رئيس لجنة', deputy: 'نائب رئيس لجنة', patrol_leader: 'قائد رهط', member: 'عضو', beneficiary: 'مستفيد' };
const SIGNUP_ROLES = ['member', 'beneficiary', 'patrol_leader', 'deputy', 'leader', 'vp'];
const NO_COMMITTEE = ['president', 'vp', 'beneficiary', 'patrol_leader'];
const AUTO_APPROVED = ['member', 'beneficiary'];
const LEAD = ['president', 'vp', 'leader', 'deputy', 'patrol_leader'];
const ADMIN = ['president', 'vp'];
const GENDERS = { m: 'طالب', f: 'طالبة' };
const ROLES_F = { president: 'رئيسة النادي', vp: 'نائبة الرئيس', leader: 'رئيسة لجنة', deputy: 'نائبة رئيس لجنة', patrol_leader: 'قائدة رهط', member: 'عضوة', beneficiary: 'مستفيدة' };
const roleName = u => (u.gender === 'f' ? ROLES_F : ROLES)[u.role] || '';
const GROUPS = { m: 'الطلاب', f: 'الطالبات' };
const ROLE_ORDER = { president: 0, vp: 1, leader: 2, deputy: 3, patrol_leader: 4, member: 5, beneficiary: 6 };

// ===================== أدوات =====================
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = n => String(n);
const cname = id => COMMITTEES.find(c => c.id === id)?.name || '';
const initial = n => esc((n || '؟').trim().charAt(0));
const fmtTime = t => { try { const d = new Date(t); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const fmtDate = t => { try { return new Date(t).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long' }); } catch { return ''; } };
const isLead = u => !!u && u.approved && LEAD.includes(u.role);
const isAdmin = u => !!u && u.approved && ADMIN.includes(u.role);
// صلاحية النقاط الكاملة (لكل الأعضاء): الرئيس ونوابه + رؤساء لجنة التقنية والموارد البشرية ونوابهم
const isPointsAll = u => isAdmin(u) || (!!u && u.approved && u.committee === 'hr' && ['leader', 'deputy'].includes(u.role));
// مسجّلو النقاط (8): كل واحد مسؤول عن لجنة وحدة (pointsFor) ويسجّل لأعضائها من نفس جنسه
const isPointsTeam = u => isPointsAll(u) || (!!u && u.approved && (!!u.pointsFor || (u.role === 'patrol_leader' && !!u.patrol)));
// مين يقدر يسجّل نقاط لمين — وما أحد يسجّل لنفسه أبدًا
const canGive = (u, target) => !!u && !!target && !!u.approved && u.uid !== target.uid && (
  isPointsAll(u)
  || (!!u.pointsFor && u.pointsFor === target.committee && (u.gender || 'm') === (target.gender || 'm'))   // مسجّل لجنة: لجنته ونفس جنسه
  || (u.role === 'patrol_leader' && !!u.patrol && u.patrol === target.patrol));                           // قائد الرهط: أعضاء رهطه
const canDelPt = (u, p) => !!u && p.uid !== u.uid && (isPointsAll(u) || p.byUid === u.uid);
// مستشار النادي ومشرفوه
const STAFF = [
  { name: 'أ. أحمد حبيب الله', title: 'مشرف النادي' },
  { name: 'د. عبدالرحمن مدخلي', title: 'مستشار النادي' },
  { name: 'أ. هنيدة الهاشمي', title: 'مشرفة النادي' },
];
const memberPoints = (pts, uid) => pts.filter(p => p.uid === uid).reduce((s, p) => s + (+p.amount || 0), 0);

function xUrl(v) {
  v = (v || '').trim(); if (!v) return '';
  const h = v.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[A-Za-z0-9_]{1,15}$/.test(h) ? 'https://x.com/' + h : null;
}
function liUrl(v) {
  v = (v || '').trim(); if (!v) return '';
  try { const u = new URL(/^https?:/i.test(v) ? v : 'https://' + v); return /(^|\.)linkedin\.com$/i.test(u.hostname) ? 'https://' + u.hostname + u.pathname : null; } catch { return null; }
}
function postUrl(v) {
  try { const u = new URL(v.trim()); return /^(www\.)?(x|twitter)\.com$/i.test(u.hostname) ? 'https://x.com' + u.pathname : null; } catch { return null; }
}
let toastT;
function toast(msg, bad) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.toggle('bad', !!bad); t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200);
}
function errMsg(e) {
  const c = e?.code || e?.message || String(e);
  const map = {
    'auth/email-already-in-use': 'البريد مسجّل مسبقًا، جرّب تسجيل الدخول.',
    'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.', 'auth/wrong-password': 'البريد أو كلمة المرور غير صحيحة.', 'auth/user-not-found': 'البريد أو كلمة المرور غير صحيحة.',
    'auth/weak-password': 'كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل.', 'auth/invalid-email': 'صيغة البريد غير صحيحة.',
    'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلًا ثم حاول.',
    'profile-save': 'تم إنشاء حسابك بس ما انحفظت بياناتك. حاول مرة ثانية، وإذا تكرر تواصل مع إدارة النادي.', 'permission-denied': 'ما عندك صلاحية لهذا الإجراء.',
  };
  return map[c] || (typeof e === 'string' ? e : 'صار خطأ، حاول مرة ثانية.');
}
async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }

// ===================== طبقة البيانات: تجريبي =====================
function DemoBackend() {
  const KEY = 'jwalah-demo-v13', SKEY = 'jwalah-demo-session';
  const H123 = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';
  const now = Date.now(), day = 864e5;
  const P = (uid, name, role, committee, extra = {}) => ({ uid, name, role, committee, email: uid + '@demo.sa', pw: H123, approved: true, public: role !== 'member', gender: 'm', x: '', linkedin: '', major: '', createdAt: now, ...extra });
  const seed = () => ({
    users: [
      P('president', 'المثنى وترة', 'president', ''),
      P('vp1', 'أصيل بادحدح', 'vp', '', { x: 'https://x.com/aseell8s' }), P('vp2', 'دينا عزالدين', 'vp', '', { gender: 'f' }),
      P('pr1', 'هديل الدليوي', 'leader', 'pr', { gender: 'f' }), P('pr2', 'حسن مختار', 'deputy', 'pr', { pointsFor: 'quality' }),
      P('q1', 'نواف الزهراني', 'leader', 'quality'), P('q2', 'شهد النفيعي', 'deputy', 'quality', { gender: 'f' }),
      P('c1', 'حسان زوقر', 'leader', 'comp'), P('c2', 'ريتال الحربي', 'deputy', 'comp', { gender: 'f' }),
      P('hr1', 'رهام فلاته', 'leader', 'hr', { gender: 'f' }), P('hr2', 'حمزة مثنى', 'deputy', 'hr'),
      P('pt1', 'سلمان العصيمي', 'patrol_leader', '', { patrol: 'makkah' }), P('pt2', 'نواف الشمراني', 'patrol_leader', '', { patrol: 'qimma' }), P('pt3', 'عوض شراب', 'patrol_leader', '', { patrol: 'jood' }),
      P('pt4', 'جنى عابد', 'patrol_leader', '', { patrol: 'himma', gender: 'f' }), P('pt5', 'ريتاج شعيري', 'patrol_leader', '', { patrol: 'nukhba', gender: 'f' }), P('pt6', 'سديم الثبيتي', 'patrol_leader', '', { patrol: 'aoun', gender: 'f' }),
    ],
    ann: [
      { id: 'a1', committee: 'general', text: 'حياكم الله في منصة نادي الجوالة، سجّلوا حساباتكم واختاروا لجانكم.', authorUid: 'president', authorName: 'المثنى وترة', createdAt: now - day },
      { id: 'a2', committee: 'quality', text: 'اجتماع اللجنة يوم الأحد بعد العصر في مقر النادي.', authorUid: 'q1', authorName: 'نواف الزهراني', createdAt: now - 2 * day },
    ],
    points: [
      { id: 'p1', kind: 'member', uid: 'q2', name: 'شهد النفيعي', committee: 'quality', amount: 3, reason: 'تنظيم فعالية', by: 'رهام فلاته', createdAt: now - day },
      { id: 'p2', kind: 'member', uid: 'pr1', name: 'هديل الدليوي', committee: 'pr', amount: 2, reason: 'تنسيق شراكة', by: 'رهام فلاته', createdAt: now },
      { id: 'p3', kind: 'committee', committee: 'comp', amount: 2, reason: 'تنظيم مسابقة', by: 'المثنى وترة', createdAt: now },
      { id: 'p4', kind: 'member', uid: 'c1', name: 'حسان زوقر', committee: 'comp', amount: 5, reason: 'تنظيم مسابقة', by: 'رهام فلاته', createdAt: now },
      { id: 'p5', kind: 'member', uid: 'hr2', name: 'حمزة مثنى', committee: 'hr', amount: 1, reason: 'حضور اجتماع', by: 'رهام فلاته', createdAt: now },
      { id: 'p6', kind: 'member', uid: 'c2', name: 'ريتال الحربي', committee: 'comp', amount: 4, reason: 'تطوّع', by: 'رهام فلاته', createdAt: now },
    ],
    events: [
      { id: 'e1', title: 'لقاء تعريفي بنادي الجوالة', date: new Date(now + 3 * day).toISOString().slice(0, 10), time: '7 مساءً', place: 'مقر النادي', audience: 'all', committee: 'pr', desc: 'تعرّف على النادي ولجانه وبرنامج الفصل.', attendees: [], needVol: true, volNeeded: 8, volunteers: ['q1', 'c2'], comRoles: { pr: 'استقبال الضيوف والتنسيق', quality: 'تجهيز الركن والضيافة', media: 'التصوير والتغطية' }, createdAt: now },
      { id: 'e2', title: 'ورشة الإسعافات الأولية', date: new Date(now + 6 * day).toISOString().slice(0, 10), time: '10 صباحًا', place: 'قاعة الأنشطة', audience: 'f', committee: 'quality', desc: '', attendees: [], createdAt: now },
    ],
    chat: [
      { id: 'c1', uid: 'president', name: 'المثنى وترة', role: 'president', gender: 'm', text: 'حياكم الله في الشات العام لنادي الجوالة 🌿', createdAt: now - 3600e3 },
    ],
    tweets: [
      { id: 't1', url: 'https://x.com/jwalah_uqu', text: 'الجوالة.. شرف الخدمة وروح العطاء 🤍\n#الكشفية_درب_تعلم_لاينتهي', createdAt: now - day },
      { id: 't2', url: 'https://x.com/jwalah_uqu', text: 'شكرًا لجوالة جامعة أم القرى على مشاركتهم في معسكرات الخدمة العامة حج 1447هـ.', createdAt: now - 4 * day },
    ],
  });
  let mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!mem || !mem.users) mem = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  let sess = null; try { sess = sessionStorage.getItem(SKEY); } catch {}
  let cb = () => {}, chatCb = null;
  const strip = u => { const { pw, ...r } = u; return { ...r }; };
  const me = () => mem.users.find(u => u.uid === sess);
  const emit = () => cb(me() ? strip(me()) : null);
  const setSess = v => { sess = v; try { v ? sessionStorage.setItem(SKEY, v) : sessionStorage.removeItem(SKEY); } catch {} };
  async function hash(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return 'p:' + s; } }
  const need = ok => { if (!ok) throw { code: 'permission-denied' }; };
  return {
    mode: 'demo',
    onAuth(f) { cb = f; emit(); },
    async signUp(d) {
      if (mem.users.some(u => u.email === d.email.toLowerCase())) throw { code: 'auth/email-already-in-use' };
      const uid = 'u' + Date.now();
      mem.users.push({ uid, email: d.email.toLowerCase(), pw: await hash(d.password), ...d.profile }); save(); setSess(uid); emit();
    },
    async signIn(email, pw) {
      const u = mem.users.find(x => x.email === email.toLowerCase());
      if (!u || u.pw !== await hash(pw)) throw { code: 'auth/invalid-credential' };
      setSess(u.uid); emit();
    },
    async signOut() { setSess(null); emit(); },
    async completeProfile() {},
    async resetPassword() { throw 'استعادة كلمة المرور تعمل في الوضع المباشر فقط.'; },
    async publicLeaders() { return mem.users.filter(u => u.public && u.approved).map(strip); },
    async users(committee, gender) {
      const m = me(); need(m && m.approved);
      return mem.users.filter(u => committee ? u.committee === committee : true).map(strip);
    },
    async updateUser(uid, data) {
      const m = me(), u = mem.users.find(x => x.uid === uid);
      need(u && (isAdmin(m) || (m.uid === uid && Object.keys(data).every(k => ['name', 'x', 'linkedin', 'major', 'college'].includes(k)))));
      Object.assign(u, data); save(); if (uid === sess) emit();
    },
    async deleteUser(uid) { need(isAdmin(me())); mem.users = mem.users.filter(u => u.uid !== uid); save(); },
    async announcements(committee) { return mem.ann.filter(a => a.committee === committee).sort((a, b) => b.createdAt - a.createdAt); },
    async addAnnouncement(a) { need(isLead(me())); mem.ann.push({ id: 'a' + Date.now(), createdAt: Date.now(), ...a }); save(); },
    async deleteAnnouncement(id) { need(isLead(me())); mem.ann = mem.ann.filter(a => a.id !== id); save(); },
    async points() { return mem.points || []; },
    async addPoints(p) { const m = me(), t = mem.users.find(x => x.uid === p.uid); need(p.kind === 'member' ? canGive(m, t) : isPointsAll(m)); (mem.points ||= []).push({ id: 'p' + Date.now(), createdAt: Date.now(), ...p }); save(); },
    async resetPoints() { need(isAdmin(me())); const n = (mem.points || []).length; mem.points = []; save(); return n; },
    async deletePoints(id) { need(canDelPt(me(), (mem.points || []).find(p => p.id === id) || {})); mem.points = (mem.points || []).filter(p => p.id !== id); save(); },
    async stats() { return calcStats(mem.users); },
    async saveStats() {},
    watchChat(cb) { const f = () => cb([...(mem.chat || [])].sort((a, b) => a.createdAt - b.createdAt).slice(-100)); chatCb = f; f(); return () => { chatCb = null; }; },
    async sendChat(m) { const u = me(); need(u && u.approved); (mem.chat ||= []).push({ id: 'c' + Date.now(), createdAt: Date.now(), ...m }); save(); chatCb?.(); },
    async deleteChat(id) { mem.chat = (mem.chat || []).filter(c => c.id !== id); save(); chatCb?.(); },
    async events() { return mem.events || []; },
    async addEvent(e) { need(isLead(me())); (mem.events ||= []).push({ id: 'e' + Date.now(), createdAt: Date.now(), attendees: [], volunteers: [], ...e }); save(); },
    async volunteer(id, on) { const m = me(); need(m && m.approved); const e = mem.events.find(x => x.id === id); e.volunteers = (e.volunteers || []).filter(u => u !== m.uid); if (on) { need((e.volunteers.length) < (e.volNeeded || 0)); e.volunteers.push(m.uid); } save(); },
    async deleteEvent(id) { need(isLead(me())); mem.events = mem.events.filter(e => e.id !== id); save(); },
    async attend(id, on) { const m = me(); need(m && m.approved); const e = mem.events.find(x => x.id === id); e.attendees = (e.attendees || []).filter(u => u !== m.uid); if (on) e.attendees.push(m.uid); save(); },
    async tweets() { return [...mem.tweets].sort((a, b) => b.createdAt - a.createdAt); },
    async addTweet(t) { need(isLead(me())); mem.tweets.push({ id: 't' + Date.now(), createdAt: Date.now(), ...t }); save(); },
    async deleteTweet(id) { need(isLead(me())); mem.tweets = mem.tweets.filter(t => t.id !== id); save(); },
  };
}

// ===================== طبقة البيانات: Firebase =====================
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function FirebaseBackend(cfg) {
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  await loadScript(V + 'firebase-app-compat.js');
  await Promise.all([loadScript(V + 'firebase-auth-compat.js'), loadScript(V + 'firebase-firestore-compat.js')]);
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  try { fs.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch {}
  const users = fs.collection('users'), annC = fs.collection('announcements'), twC = fs.collection('tweets');
  const docs = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  let cb = () => {};
  async function saveProfile(uid, profile) {
    try { await users.doc(uid).set(profile); }
    catch (e) { console.error('[jwalah] حفظ البيانات', e); throw { code: 'profile-save' }; }
    // العضو والمستفيد يُحسبون فورًا في الأعداد
    if (profile.approved) {
      const inc = firebase.firestore.FieldValue.increment(1), up = { updatedAt: Date.now() };
      if (profile.role === 'beneficiary') up.beneficiaries = inc; else { up.members = inc; if (profile.committee) up['c_' + profile.committee] = inc; }
      try { await fs.collection('stats').doc('club').set(up, { merge: true }); } catch (e) { console.warn('[jwalah] stats', e); }
    }
  }
  // نتابع بيانات العضو مباشرة: لو الإدارة غيّرت دوره أو أعطته تسجيل النقاط، تتفعّل عنده فورًا بدون ما يطلع ويدخل
  let meUnsub = null, meUid = null;
  async function emit() {
    const u = auth.currentUser;
    if (!u) { if (meUnsub) { meUnsub(); meUnsub = null; meUid = null; } return cb(null); }
    const s = await users.doc(u.uid).get({ source: 'server' }).catch(() => users.doc(u.uid).get());
    // حساب موجود في Authentication بدون بيانات في Firestore: نطلب منه يكمّل بياناته
    cb(s.exists ? { uid: u.uid, email: u.email, ...s.data() } : { uid: u.uid, email: u.email, incomplete: true });
    if (meUid !== u.uid) {
      if (meUnsub) meUnsub();
      meUid = u.uid; let first = true;
      meUnsub = users.doc(u.uid).onSnapshot(d => {
        if (first) { first = false; return; }
        if (auth.currentUser?.uid !== u.uid || !d.exists) return;
        cb({ uid: u.uid, email: u.email, ...d.data() });
      }, () => {});
    }
  }
  return {
    mode: 'live',
    onAuth(f) { cb = f; auth.onAuthStateChanged(() => emit().catch(() => cb(null))); },
    async signUp(d) {
      let c;
      try { c = await auth.createUserWithEmailAndPassword(d.email, d.password); }
      catch (e) {
        // البريد مسجّل: لو كلمة المرور صحيحة وبياناته ناقصة نكمّلها بدل ما يعلق
        if (e.code !== 'auth/email-already-in-use') throw e;
        try { c = await auth.signInWithEmailAndPassword(d.email, d.password); } catch { throw e; }
        if ((await users.doc(c.user.uid).get()).exists) { await emit(); return { existing: true }; }
      }
      await saveProfile(c.user.uid, d.profile);
      await emit();
    },
    async completeProfile(profile) {
      const u = auth.currentUser; if (!u) throw { code: 'auth/invalid-credential' };
      await saveProfile(u.uid, profile); await emit();
    },
    async signIn(e, p) { await auth.signInWithEmailAndPassword(e, p); },
    async signOut() { await auth.signOut(); },
    async resetPassword(e) { await auth.sendPasswordResetEmail(e); },
    async publicLeaders() { return docs(await users.where('public', '==', true).get()).map(u => ({ uid: u.id, ...u })); },
    async users(committee) { const q = committee ? users.where('committee', '==', committee) : users; return docs(await q.get()).map(u => ({ uid: u.id, ...u })); },
    async updateUser(uid, data) { await users.doc(uid).update(data); if (uid === auth.currentUser?.uid) await emit(); },
    async deleteUser(uid) { await users.doc(uid).delete(); },
    async announcements(committee) { return docs(await annC.where('committee', '==', committee).get()).sort((a, b) => b.createdAt - a.createdAt); },
    async addAnnouncement(a) { await annC.add({ ...a, createdAt: Date.now() }); },
    async deleteAnnouncement(id) { await annC.doc(id).delete(); },
    async points() { return docs(await fs.collection('points').get()); },
    async stats() { const d = await fs.collection('stats').doc('club').get(); return d.exists ? d.data() : null; },
    async saveStats(st) { await fs.collection('stats').doc('club').set({ ...st, updatedAt: Date.now() }); },
    watchChat(cb) { return fs.collection('chat').orderBy('createdAt', 'desc').limit(100).onSnapshot(q => cb(docs(q).reverse()), () => cb(null)); },
    async sendChat(m) { await fs.collection('chat').add({ ...m, createdAt: Date.now() }); },
    async deleteChat(id) { await fs.collection('chat').doc(id).delete(); },
    async addPoints(p) { await fs.collection('points').add({ ...p, createdAt: Date.now() }); },
    async deletePoints(id) { await fs.collection('points').doc(id).delete(); },
    // تصفير كل النقاط (للرئاسة): نحذف القيود على دفعات
    async resetPoints() {
      const snap = await fs.collection('points').get(); let n = 0;
      for (let i = 0; i < snap.docs.length; i += 400) { const b = fs.batch(); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); n += Math.min(400, snap.docs.length - i); }
      return n;
    },
    async events() { return docs(await fs.collection('events').get()); },
    async addEvent(e) { await fs.collection('events').add({ ...e, attendees: [], volunteers: [], createdAt: Date.now() }); },
    async volunteer(id, on) { const F = firebase.firestore.FieldValue; await fs.collection('events').doc(id).update({ volunteers: on ? F.arrayUnion(auth.currentUser.uid) : F.arrayRemove(auth.currentUser.uid) }); },
    async deleteEvent(id) { await fs.collection('events').doc(id).delete(); },
    async attend(id, on) { const F = firebase.firestore.FieldValue; await fs.collection('events').doc(id).update({ attendees: on ? F.arrayUnion(auth.currentUser.uid) : F.arrayRemove(auth.currentUser.uid) }); },
    async tweets() { return docs(await twC.get()).sort((a, b) => b.createdAt - a.createdAt); },
    async addTweet(t) { await twC.add({ ...t, createdAt: Date.now() }); },
    async deleteTweet(id) { await twC.doc(id).delete(); },
  };
}

// ===================== تسريع: تخزين مؤقت للقراءات =====================
// القراءة تنحفظ 30 ثانية، وأي كتابة أو تسجيل دخول/خروج يمسح المخزّن
function withCache(raw) {
  const store = new Map(), TTL = 30000;
  const reads = ['users', 'points', 'stats', 'events', 'tweets', 'publicLeaders', 'announcements'];
  const passthrough = ['mode', 'onAuth', 'watchChat'];
  const out = {};
  for (const k of Object.keys(raw)) {
    const v = raw[k];
    if (typeof v !== 'function' || passthrough.includes(k)) { out[k] = v; continue; }
    if (reads.includes(k)) out[k] = (...a) => {
      const key = k + JSON.stringify(a), hit = store.get(key);
      if (hit && Date.now() - hit.t < TTL) return hit.p;
      const p = v(...a); store.set(key, { p, t: Date.now() }); p.catch(() => store.delete(key)); return p;
    };
    else out[k] = async (...a) => { try { return await v(...a); } finally { store.clear(); } };
  }
  out.onAuth = f => raw.onAuth(u => { store.clear(); f(u); });
  out.clearCache = () => store.clear();
  return out;
}

// ===================== الحالة والتوجيه =====================
let api, me = null;
const PAGES = ['home', 'about', 'leaders', 'committees', 'events', 'chat', 'points', 'join', 'profile', 'admin'];
let chatUnsub = null;
let current = 'home';

function route() {
  if (!api) return;
  let p = location.hash.slice(1) || 'home';
  if (!PAGES.includes(p)) p = 'home';
  if (me?.incomplete) p = 'join';
  else if (p === 'join' && me) p = 'profile';
  if (p === 'profile' && !me) p = 'join';
  if (p === 'admin' && !isAdmin(me)) p = me ? 'home' : 'join';
  if (p === 'points' && !me?.approved) p = me ? 'home' : 'join';
  if (p === 'chat' && !me?.approved) p = me ? 'home' : 'join';
  if (p !== 'chat' && chatUnsub) { chatUnsub(); chatUnsub = null; }
  if (p !== 'committees') closeComModal();
  if (p !== 'events') closeEv();
  const changed = p !== current; current = p;
  document.querySelectorAll('.page').forEach(s => s.hidden = s.dataset.page !== p);
  document.querySelectorAll('#links a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
  if (changed) window.scrollTo(0, 0);
  (RENDER[p] || (() => {}))();
}

// وضع «أكمل بياناتك»: نخفي البريد وكلمة المرور ونحفظ البيانات للحساب الحالي
function setCompleteMode(on) {
  const f = $('#upForm'); if (!f) return;
  f.dataset.complete = on ? '1' : '';
  f.querySelector('.cred').hidden = on;
  f.email.required = !on; f.password.required = !on;
  $('#joinTabs').hidden = on; $('#completeNote').hidden = !on;
  if (on) { f.hidden = false; $('#inForm').hidden = true; $('#completeEmail').textContent = me.email || ''; }
  $('#upSubmit').textContent = on ? 'حفظ بياناتي وإكمال التسجيل' : 'إنشاء الحساب';
}
function paintNav() {
  setCompleteMode(!!me?.incomplete);
  $('#navJoin').hidden = !!me && !me.incomplete; $('#navMe').hidden = !me || !!me.incomplete; $('#navAdmin').hidden = !isAdmin(me);
  $('#navPoints').hidden = !me?.approved; $('#navChat').hidden = !me?.approved;
  if (me) $('#navName').textContent = (me.name || 'حسابي').split(' ')[0];
  $('#heroCta').hidden = !!me;
  $('#welcome').textContent = me ? `أهلًا وسهلًا ${(me.name || '').split(' ')[0]} 👋` : 'أهلًا وسهلًا بكم في منصة نادي الجوالة';
  $('#twAdd').hidden = !isLead(me); $('#annAdd').hidden = !isLead(me);
  // تنبيه لصاحب الطلب المعلّق
  const pb = $('#pendBar'); pb.hidden = !(me && !me.incomplete && !me.approved);
  if (!pb.hidden) pb.innerHTML = `⏳ طلبك لمنصب <b>${esc(roleName(me))}</b>${me.committee ? ' في ' + esc(cname(me.committee)) : ''} بانتظار اعتماد الإدارة. أول ما يُعتمد تتفعّل لك كل صفحات المنصة.`;
  // عدد الطلبات على زر الإدارة
  if (isAdmin(me)) api.users().then(us => paintPendBadge(us.filter(u => !u.approved).length)).catch(() => {}); else paintPendBadge(0);
}

// ===================== الإحصائيات =====================
// القادة يحسبون الأعداد من قائمة الأعضاء ويحفظونها، والزوار يقرؤونها
// الأعداد محفوظة في stats/club: تزيد مباشرة مع كل تسجيل، والإدارة تعيد حسابها كاملة عند الاعتماد أو الحذف
function calcStats(users) {
  const a = users.filter(u => u.approved), st = { members: a.filter(u => u.role !== 'beneficiary').length, beneficiaries: a.filter(u => u.role === 'beneficiary').length };
  COMMITTEES.forEach(c => st['c_' + c.id] = a.filter(u => u.committee === c.id && u.role !== 'beneficiary').length);
  return st;
}
const comCount = (st, id) => st ? (st['c_' + id] ?? 0) : null;
async function syncStats(users) {
  if (!isLead(me)) return;
  try { const st = calcStats(users), old = await api.stats() || {}; if (Object.keys(st).some(k => old[k] !== st[k])) await api.saveStats(st); } catch {}
}
async function renderStats() {
  const [us, st0, pts, evs] = await Promise.all([
    isLead(me) ? api.users().catch(() => null) : Promise.resolve(null),
    api.stats().catch(() => null), api.points().catch(() => []), api.events().catch(() => []),
  ]);
  let st = st0;
  if (us) { st = calcStats(us); syncStats(us); }
  const today = new Date().toISOString().slice(0, 10);
  const items = [
    ['أعضاء النادي', st ? st.members : '—'],
    ['المستفيدون', st ? st.beneficiaries : '—'],
    ['اللجان', COMMITTEES.length],
    ['إجمالي الفعاليات', evs.length],
  ];
  $('#statsRow').innerHTML = items.map(([l, v]) => `<div class="stat"><b>${typeof v === 'number' ? ar(v) : v}</b><span>${l}</span></div>`).join('');
  const total = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  const ranked = COMMITTEES.map(c => ({ ...c, n: comCount(st, c.id), pts: total(c.id) })).sort((a, b) => b.pts - a.pts);
  const top = ranked[0]?.pts > 0 ? ranked[0].id : null;
  $('#comStats').innerHTML = ranked.map((c, i) => comCard(c, i, top, 'a')).join('');
}

// ===================== الرئيسية =====================
let twTimer, twIdx = 0, twCount = 0, twPaused = false, twResume;
const TW_EVERY = 6000;
// التغريدات تتحرك لحالها كل 6 ثواني، وتوقف مؤقتًا لما يكون الماوس عليها أو يتفاعل معها أحد
function twAuto() { clearInterval(twTimer); if (twCount > 1) twTimer = setInterval(() => { if (!twPaused && !document.hidden && current === 'home') twGo(twIdx + 1); }, TW_EVERY); }
function twHold(ms) { twPaused = true; clearTimeout(twResume); if (ms) twResume = setTimeout(() => { twPaused = false; }, ms); }
// تضمين التغريدة الرسمي من X (يعرض الصورة والنص والتفاعل)، ولو ما اشتغل يظهر النص الاحتياطي
const statusId = u => (String(u || '').match(/\/status\/(\d+)/) || [])[1] || '';
let twWidgetP;
function loadTwWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  return twWidgetP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8'; s.onload = () => ok(window.twttr); s.onerror = no; document.head.append(s); });
}
async function renderTweets() {
  const list = await api.tweets().catch(() => []);
  twCount = list.length;
  const can = isLead(me);
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#twTrack').innerHTML = list.length ? list.map(t => {
    const id = statusId(t.url), url = postUrl(t.url) || 'https://x.com/jwalah_uqu';
    const fallback = `<div class="who"><img src="assets/img/club-logo.jpg" alt=""><div>نادي الجوالة <span>@jwalah_uqu</span></div></div>
        ${t.text ? `<p>${esc(t.text)}</p>` : '<p>اضغط لعرض التغريدة في X</p>'}`;
    return `<article class="tw ${id ? 'embed' : ''}">
      ${id ? `<blockquote class="twitter-tweet" data-lang="ar" data-dnt="true" data-conversation="none" ${dark ? 'data-theme="dark"' : ''}>${fallback}<a href="https://twitter.com/jwalah_uqu/status/${id}"></a></blockquote>` : fallback}
      <div class="act">
        <a class="open" href="${esc(url)}" target="_blank" rel="noopener"><svg class="ic" fill="currentColor"><use href="#xl"/></svg>افتح في X</a>
        <span style="font-size:13px;opacity:.75">${fmtDate(t.createdAt)}</span>
        ${can ? `<button class="btn sm del" data-del-tw="${esc(t.id)}">حذف</button>` : ''}
      </div>
    </article>`;
  }).join('') : '<p class="empty" style="flex:1">لا توجد تغريدات بعد.</p>';
  $('#twCtl').hidden = list.length < 2;
  $('#twDots').innerHTML = list.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('');
  twIdx = 0; clearInterval(twTimer);
  if (list.some(t => statusId(t.url))) loadTwWidgets().then(tw => tw.widgets.load($('#twTrack'))).catch(() => {});
  twPaused = false; twAuto();
}
function twGo(i) {
  if (!twCount) return; twIdx = (i + twCount) % twCount;
  const t = $('#twTrack'), el = t.children[twIdx];
  if (el) {
    // نحسب المسافة من مكان التغريدة الفعلي على الشاشة (يشتغل في كل المتصفحات مع الاتجاه العربي)
    const tr = t.getBoundingClientRect(), er = el.getBoundingClientRect();
    const dx = getComputedStyle(t).direction === 'rtl' ? er.right - tr.right : er.left - tr.left;
    t.scrollBy({ left: dx, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  [...$('#twDots').children].forEach((d, k) => d.classList.toggle('on', k === twIdx));
}
function annItem(a, canDel) {
  return `<li><p>${esc(a.text)}</p><div class="meta"><span>${esc(a.authorName)} · ${fmtDate(a.createdAt)}</span>${canDel ? `<button class="btn sm del" data-del-ann="${esc(a.id)}">حذف</button>` : ''}</div></li>`;
}
const canDelAnn = a => isAdmin(me) || (me && a.authorUid === me.uid);
async function renderHomeAnn() {
  const list = await api.announcements('general').catch(() => []);
  $('#annHome').innerHTML = list.length ? list.map(a => annItem(a, canDelAnn(a))).join('') : '<li class="empty">لا توجد إعلانات حاليًا.</li>';
}

// ===================== تبويب الطلاب / الطالبات =====================
const gState = { leaders: null, committees: null, events: null };
function genderTabs(page) {
  const own = me?.approved && !isLead(me) ? (me.gender || 'm') : null;
  if (own) gState[page] = own;
  if (!gState[page]) gState[page] = me?.gender || 'm';
  const g = gState[page];
  return `<div class="tabs gtabs" data-page="${page}" ${own ? 'hidden' : ''} style="max-width:420px;margin:0 auto 22px">
    <button type="button" data-g="m" aria-selected="${g === 'm'}">الطلاب</button><button type="button" data-g="f" aria-selected="${g === 'f'}">الطالبات</button></div>`;
}

// ===================== القادة =====================
function personCard(u) {
  const x = xUrl(u.x), li = liUrl(u.linkedin);
  const pos = roleName(u) + (u.committee ? ' — ' + cname(u.committee) : u.patrol && u.role === 'patrol_leader' ? ' — ' + pname(u.patrol) : '');
  return `<div class="card person"><div class="av">${initial(u.name)}</div><h3>${esc(u.name)}</h3><div class="pos">${esc(pos)}</div>
    ${u.major || u.college ? `<div class="pos" style="font-size:13px">${esc([u.major, u.college].filter(Boolean).join(' · '))}</div>` : ''}
    ${x || li ? `<div class="socials">${x ? `<a href="${esc(x)}" target="_blank" rel="noopener" aria-label="X"><svg class="ic"><use href="#xl" fill="currentColor"/></svg></a>` : ''}${li ? `<a href="${esc(li)}" target="_blank" rel="noopener" aria-label="LinkedIn"><svg class="ic"><use href="#li" fill="currentColor"/></svg></a>` : ''}</div>` : ''}</div>`;
}
const seat = (n, max) => `<span class="seat">${ar(n)} / ${ar(max)}</span>`;
function staffCard(p) {
  return `<div class="card person staff"><div class="av fl" aria-hidden="true">⚜</div><div class="pos" style="color:var(--gold);font-weight:700">${esc(p.title)}</div><h3>${esc(p.name)}</h3></div>`;
}
// الأرهط: قائد كل رهط (بعد اعتماده) وعدد أعضائه إذا كانت القائمة متاحة
function patrolsHtml(users, members) {
  const grp = (g, t) => `<div class="pgroup"><h4>${t}</h4><div class="plist">${PATROLS.filter(p => p.g === g).map(p => {
    const ld = users.find(u => u.role === 'patrol_leader' && u.patrol === p.id && u.approved);
    const n = members ? members.filter(u => u.patrol === p.id && u.approved).length : null;
    return `<div class="patrol"><b>${esc(p.name)}</b><span>${ld ? esc(ld.name) : '<i class="muted">لم يُعتمد القائد بعد</i>'}</span>${n === null ? '' : `<small class="muted">${n} ${memberWord(n)}</small>`}</div>`;
  }).join('')}</div></div>`;
  return `<div class="patrols">${grp('m', 'أرهط الطلاب')}${grp('f', 'أرهط الطالبات')}</div>`;
}
async function renderLeaders() {
  const box = $('#leadersBox'); box.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  const all = (await api.publicLeaders().catch(() => [])).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const pres = all.filter(u => ADMIN.includes(u.role));
  let html = `<h3 class="group-t">المستشارون</h3><div class="people p3">${STAFF.map(staffCard).join('')}</div>`;
  html += `<h3 class="group-t">رئاسة النادي <span class="muted" style="font-size:14px;font-weight:500">رئيس و${LIMITS.vp} نواب</span></h3><div class="people">${pres.map(personCard).join('') || '<p class="empty">لم تُعتمد الرئاسة بعد.</p>'}</div>`;
  for (const c of COMMITTEES) {
    const ms = all.filter(u => u.committee === c.id && ['leader', 'deputy'].includes(u.role));
    html += `<h3 class="group-t">${esc(c.name)}</h3><div class="people">${ms.map(personCard).join('') || '<p class="empty">لم يُعتمد رئيس اللجنة ونائبه بعد.</p>'}</div>`;
  }
  html += `<h3 class="group-t">الأرهط <span class="muted" style="font-size:14px;font-weight:500">فرق جانبية بجانب اللجان، لكل رهط قائد</span></h3>${patrolsHtml(all, null)}`;
  box.innerHTML = html;
}

// ===================== اللجان والنقاط =====================
let openCom = null, comG = 'm', comMembers = [], openGive = null;
const memberWord = n => n === 1 ? 'عضو' : n === 2 ? 'عضوان' : n >= 3 && n <= 10 ? 'أعضاء' : 'عضو';
const pointWord = n => Math.abs(n) >= 3 && Math.abs(n) <= 10 ? 'نقاط' : 'نقطة';
// أيقونة لكل لجنة
const COM_IC = {
  pr: '<path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1Z"/><path d="M16 9a3.5 3.5 0 0 1 0 6M18.5 6.5a7 7 0 0 1 0 11"/>',
  quality: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/><path d="M9 11h2l1-2 1.5 4 1-2H16"/>',
  comp: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/>',
  hr: '<rect x="4" y="4" width="16" height="11" rx="2"/><path d="M8 20h8M12 15v5"/><circle cx="12" cy="9" r="2"/><path d="M9 13c.5-1.3 1.6-2 3-2s2.5.7 3 2"/>',
  media: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="12.5" r="3.5"/>',
};
const BEN_IC = '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/><path d="M17.5 4.5l1 1.5 1.8.3-1.3 1.2.3 1.8-1.8-.9"/>';
const PAT_IC = '<path d="M3 20 12 5l9 15H3Z"/><path d="M12 5v15M9 20l3-5 3 5"/>';
const svgI = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

function comCard(c, i, top, tag) {
  const attrs = tag === 'a' ? `href="#committees"` : `type="button" data-open="${c.id}" aria-expanded="${c.id === openCom}"`;
  const pct = c.max ? Math.max(4, Math.round(c.pts / c.max * 100)) : 0;
  return `<${tag} class="card ccard ${c.id === top ? 'top' : ''} ${tag === 'button' && c.id === openCom ? 'open' : ''}" ${attrs}>
      <div class="cc-h"><span class="cic">${svgI(COM_IC[c.id] || '')}</span><span class="${c.id === top ? 'first' : 'rank'}">${c.id === top ? '🏆 الأولى' : '#' + ar(i + 1)}</span></div>
      <h3>${esc(c.name)}</h3>
      <div class="cnum">${c.n === null ? '' : `<span><b>${ar(c.n)}</b> ${memberWord(c.n)}</span>`}<span class="p"><b>${ar(c.pts)}</b> ${pointWord(c.pts)}</span></div>
      ${c.m != null ? `<div class="cc-g"><span>👨‍🎓 ${ar(c.m)} طالب</span><span>👩‍🎓 ${ar(c.f)} طالبة</span></div>` : ''}
      ${c.max ? `<div class="cc-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>` : ''}
      ${tag === 'button' ? '<span class="cc-go">عرض الأعضاء ←</span>' : ''}
    </${tag}>`;
}
let comTab = 'c', openPat = null, comQ = '', comPts = [];
// البحث بالاسم في كل الأعضاء والمستفيدين (بدون ما نفرّق بين الهمزات والتاء المربوطة)
const normAr = s => (s || '').toLowerCase().replace(/[أإآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652ـ]/g, '').replace(/\s+/g, ' ').trim();
function paintComSearch() {
  const res = $('#comRes'), main = $('#comMain'); if (!res) return;
  const q = normAr(comQ);
  res.hidden = !q; main.hidden = !!q;
  if (!q) return;
  const hits = comMembers.filter(u => normAr(u.name).includes(q))
    .sort((a, b) => memberPoints(comPts, b.uid) - memberPoints(comPts, a.uid)).slice(0, 40);
  res.innerHTML = `<div class="card pad cres"><p class="cres-h">${hits.length ? `${ar(hits.length)} ${hits.length === 1 ? 'نتيجة' : 'نتائج'} لـ «${esc(comQ.trim())}»` : `ما لقينا أحد باسم «${esc(comQ.trim())}»`}</p>
    ${hits.length ? `<ul class="names blist2">${hits.map(u => giveRow(u, comPts, `${u.committee ? `<span class="badge">${esc(cname(u.committee))}</span>` : ''}${u.patrol ? `<span class="badge">${esc(pname(u.patrol))}</span>` : ''}<span class="badge ${LEAD.includes(u.role) ? 'lead' : u.role === 'beneficiary' ? 'wait' : ''}">${esc(roleName(u))}</span>`)).join('')}</ul>` : ''}</div>`;
  reopenGive();
}
// سطر عضو: اسمه (زر لو تقدر تسجّل له نقاط) + شاراته + نقاطه + لوحة الإضافة/الحذف
function giveRow(u, pts, badges) {
  const mp = memberPoints(pts, u.uid), can = canGive(me, u);
  const hist = can ? pts.filter(p => p.uid === u.uid).sort((a, b) => b.createdAt - a.createdAt) : [];
  return `<li class="mrow">${can ? `<button type="button" class="mname" data-give="${esc(u.uid)}" aria-expanded="false" title="إضافة أو حذف نقاط">${esc(u.name)}</button>` : `<span class="mname-s">${esc(u.name)}</span>`}
    <span class="pm-b">${badges}</span>
    <span class="mpts" title="النقاط"><b>${ar(mp)}</b> ن</span>
    ${can ? `<div class="give-p" data-give-panel="${esc(u.uid)}" hidden>
      <form class="give-f" data-give-form="${esc(u.uid)}"><input name="amount" type="number" min="-100" max="100" step="1" value="1" class="ltr" aria-label="عدد النقاط" required><input name="reason" maxlength="80" placeholder="السبب، مثال: تنظيم فعالية" aria-label="السبب" required><button class="btn sm gold">إضافة</button></form>
      <ul class="hist">${hist.map(p => `<li><span><b class="${p.amount < 0 ? 'neg' : ''}">${p.amount > 0 ? '+' : ''}${p.amount}</b> ${esc(p.reason)} <small class="muted">· ${esc(p.by || '')} · ${fmtDate(p.createdAt)}</small></span>${canDelPt(me, p) ? `<button type="button" class="btn sm del" data-del-pt="${esc(p.id)}">حذف</button>` : ''}</li>`).join('') || '<li class="muted">ما له نقاط مسجّلة.</li>'}</ul>
    </div>` : ''}</li>`;
}
const reopenGive = () => { if (openGive) { const pn = document.querySelector(`[data-give-panel="${CSS.escape(openGive)}"]`); if (pn) { pn.hidden = false; document.querySelector(`[data-give="${CSS.escape(openGive)}"]`)?.setAttribute('aria-expanded', 'true'); } openGive = null; } };
async function renderCommittees() {
  const box = $('#comBox');
  if (!box.children.length) box.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  // نجيب كل البيانات مع بعض بدل وحدة ورا الثانية
  const [pts, members] = await Promise.all([
    api.points().catch(() => []),
    me?.approved ? api.users().catch(() => null) : Promise.resolve(null),
  ]);
  if (members) { syncStats(members); comMembers = members.filter(u => u.approved); }
  const [st, pubLeaders] = members ? [null, []] : await Promise.all([api.stats().catch(() => null), api.publicLeaders().catch(() => [])]);
  const total = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  const inCom = id => (members || []).filter(u => u.committee === id && u.approved && u.role !== 'beneficiary');
  const inPat = id => (members || []).filter(u => u.patrol === id && u.approved);
  const ranked = COMMITTEES.map(c => { const l = inCom(c.id); return { ...c, pts: total(c.id), n: members ? l.length : comCount(st, c.id), m: members ? l.filter(u => (u.gender || 'm') === 'm').length : null, f: members ? l.filter(u => u.gender === 'f').length : null }; }).sort((a, b) => b.pts - a.pts);
  const max = Math.max(0, ...ranked.map(c => c.pts)); ranked.forEach(c => c.max = max);
  const top = ranked[0]?.pts > 0 ? ranked[0].id : null;
  const comN = ranked.reduce((s, c) => s + (c.n || 0), 0), patN = members ? members.filter(u => u.approved && u.patrol).length : null;
  const allPts = ranked.reduce((s, c) => s + c.pts, 0);
  const bens = (members || []).filter(u => u.approved && u.role === 'beneficiary').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));

  let html = `<div class="cstats">
      <div><b>${ar(COMMITTEES.length)}</b><span>لجان</span></div>
      <div><b>${ar(PATROLS.length)}</b><span>أرهط</span></div>
      ${members ? `<div><b>${ar(comN)}</b><span>عضو في اللجان</span></div><div><b>${ar(patN)}</b><span>منضم للأرهط</span></div><div><b>${ar(bens.length)}</b><span>مستفيد</span></div>` : ''}
      <div class="g"><b>${ar(allPts)}</b><span>${pointWord(allPts)} مجموع</span></div>
    </div>
    <div class="tabs ctabs" role="tablist">
      <button type="button" role="tab" data-ctab="c" aria-selected="${comTab === 'c'}">${svgI(COM_IC.hr)} اللجان</button>
      <button type="button" role="tab" data-ctab="p" aria-selected="${comTab === 'p'}">${svgI(PAT_IC)} الأرهط</button>
      <button type="button" role="tab" data-ctab="b" aria-selected="${comTab === 'b'}">${svgI(BEN_IC)} المستفيدون</button>
    </div>`;
  if (members) html += `<div class="csearch"><span class="cs-i">${svgI('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>')}</span><input id="comQ" type="search" placeholder="ابحث عن اسم عضو أو مستفيد…" aria-label="بحث عن اسم" autocomplete="off" value="${esc(comQ)}"><span class="cs-k">/</span></div><div id="comRes" hidden></div>`;
  html += '<div id="comMain">';
  if (comTab === 'b') {
    html += `<div class="card pad bens"><div class="bens-h"><h3>المستفيدون <span class="badge">${members ? ar(bens.length) : ''}</span></h3><p class="muted">يحضرون الفعاليات والبرامج بدون لجنة ولا نقاط، ويقدرون ينضمون لرهط.</p></div>
      ${members ? (bens.length ? `<ul class="names blist2">${bens.map(u => giveRow(u, pts, `${u.patrol ? `<span class="badge">${esc(pname(u.patrol))}</span>` : ''}<span class="badge">${GENDERS[u.gender || 'm']}</span>`)).join('')}</ul>${isPointsAll(me) ? '<p class="note" style="margin:0">اضغط على اسم المستفيد عشان تضيف أو تحذف نقاطه.</p>' : ''}` : '<p class="empty">ما سجّل أحد كمستفيد بعد.</p>') : ''}</div>`;
  }
  else if (comTab === 'c') html += `<div class="ccards">${ranked.map((c, i) => comCard(c, i, top, 'button')).join('')}</div>`;
  else {
    const grp = g => `<div class="pgrp"><h3 class="group-t">${g === 'm' ? 'أرهط الطلاب' : 'أرهط الطالبات'}</h3><div class="pcards">${PATROLS.filter(p => p.g === g).map(p => {
      const l = members ? inPat(p.id) : null, ld = l?.find(u => u.role === 'patrol_leader');
      return `<button type="button" class="card pcard ${openPat === p.id ? 'open' : ''}" data-pat="${p.id}">
        <span class="pic">${svgI(PAT_IC)}</span>
        <h3>${esc(p.name)}</h3>
        ${l ? `<p class="pl">${ld ? `⭐ ${g === 'f' ? 'القائدة' : 'القائد'}: <b>${esc(ld.name)}</b>` : '<span class="muted">لم يُعتمد القائد بعد</span>'}</p>
        <div class="cnum"><span><b>${ar(l.length)}</b> ${memberWord(l.length)}</span><span class="p"><b>${ar(l.reduce((s, u) => s + memberPoints(pts, u.uid), 0))}</b> ن</span></div><span class="cc-go">عرض الرهط ←</span>` : ''}
      </button>`; }).join('')}</div></div>`;
    html += `<p class="muted" style="margin:0">الأرهط فرق جانبية بجانب اللجان، لكل رهط قائد، ويقدر ينضم لها الأعضاء والمستفيدون.</p>${grp('m')}${grp('f')}`;
  }
  html += '</div>';
  if (!me) html += '<div class="card pad section" style="text-align:center"><p>تفاصيل اللجان والأرهط وأعضاؤها لأعضاء النادي.</p><a class="btn" href="#join">سجّل دخولك</a></div>';
  else if (!me.approved) html += '<p class="empty section">طلبك بانتظار اعتماد رئيس النادي، وبعدها تقدر تفتح تفاصيل اللجان والأرهط.</p>';
  box.innerHTML = html;
  comPts = pts;
  if (members) paintComSearch();
  if (comTab === 'b' && !comQ.trim()) reopenGive();

  const modal = $('#comModal');
  const openModal = () => { if (modal.hidden) { modal.hidden = false; document.body.classList.add('noscroll'); $('#comModalX').focus(); } };
  // نافذة الرهط: القائد وكل الأعضاء
  if (openPat && me?.approved) {
    const p = PATROLS.find(x => x.id === openPat), l = inPat(p.id).sort((a, b) => (b.role === 'patrol_leader') - (a.role === 'patrol_leader') || ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || (a.name || '').localeCompare(b.name || '', 'ar'));
    const ld = l.find(u => u.role === 'patrol_leader'), rest = l.filter(u => u !== ld);
    $('#comModalBody').innerHTML = `
      <div class="com-h"><h3 id="comModalT">${esc(p.name)}</h3><span class="count">${p.g === 'f' ? 'رهط طالبات' : 'رهط طلاب'} · ${ar(l.length)} ${memberWord(l.length)} · ${ar(l.reduce((s, u) => s + memberPoints(pts, u.uid), 0))} ن</span></div>
      <div class="pat-b">
        <div class="pat-ld">${ld ? `<span class="av">${esc((ld.name || '?').trim()[0])}</span><div><small>${p.g === 'f' ? 'قائدة الرهط' : 'قائد الرهط'}</small><b>${esc(ld.name)}</b></div><span class="mpts" style="margin-inline-start:auto"><b>${ar(memberPoints(pts, ld.uid))}</b> ن</span>` : '<p class="muted" style="margin:0">لم يُعتمد قائد لهذا الرهط بعد.</p>'}</div>
        <p class="sub-t">أعضاء الرهط (${ar(rest.length)})</p>
        <ul class="names">${rest.map(u => giveRow(u, pts, `${u.committee ? `<span class="badge">${esc(cname(u.committee))}</span>` : ''}<span class="badge ${u.role === 'beneficiary' ? 'wait' : ''}">${esc(roleName(u))}</span>`)).join('') || '<li class="muted">ما انضم أحد للرهط بعد.</li>'}</ul>
      </div>`;
    openModal(); return reopenGive();
  }
  // تفاصيل اللجنة تفتح في نافذة فوق الصفحة مباشرة
  if (!openCom || !me?.approved) return closeComModal(true);
  const c = COMMITTEES.find(x => x.id === openCom);
  const all = inCom(c.id).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const byG = g => all.filter(u => (u.gender || 'm') === g);
  const list = byG(comG);
  const canPost = isAdmin(me) || (isLead(me) && me.committee === c.id);
  const anns = await api.announcements(c.id).catch(() => []);
  $('#comModalBody').innerHTML = `
    <div class="com-h"><h3 id="comModalT">${esc(c.name)}</h3><span class="count">${ar(total(c.id))} ${pointWord(total(c.id))} · ${ar(all.length)} ${memberWord(all.length)}</span></div>
    <div class="com-b">
      <div>
        <div class="tabs gsw" role="tablist">
          <button type="button" data-cg="m" aria-selected="${comG === 'm'}">الطلاب (${ar(byG('m').length)})</button>
          <button type="button" data-cg="f" aria-selected="${comG === 'f'}">الطالبات (${ar(byG('f').length)})</button>
        </div>
        <ul class="names">${list.map(u => giveRow(u, pts, `<span class="badge ${LEAD.includes(u.role) ? 'lead' : ''}">${esc(roleName(u))}</span>`)).join('') || `<li class="muted">لا يوجد ${GROUPS[comG]} في هذه اللجنة بعد</li>`}</ul>
      </div>
      <div><p class="sub-t">إعلانات اللجنة</p><ul class="ann">${anns.map(a => annItem(a, canDelAnn(a))).join('') || '<li class="empty">لا توجد إعلانات.</li>'}</ul>
      ${canPost ? `<details class="add"><summary>إعلان جديد للجنة</summary><form data-com="${esc(c.id)}"><textarea name="text" required maxlength="600" aria-label="نص الإعلان"></textarea><button class="btn">نشر</button></form></details>` : ''}</div>
    </div>`;
  openModal(); reopenGive();
}
function closeComModal(silent) {
  const m = $('#comModal'); if (m.hidden) return;
  m.hidden = true; document.body.classList.remove('noscroll');
  if (!silent) { openCom = null; openPat = null; document.querySelectorAll('.ccard.open').forEach(c => { c.classList.remove('open'); c.setAttribute('aria-expanded', 'false'); }); }
}

// ===================== الفعاليات =====================
async function renderEvents() {
  const box = $('#evBox'); box.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  $('#evAdd').hidden = !isLead(me);
  const list = await api.events().catch(() => []);
  let people = [];
  if (isLead(me)) { try { people = await api.users(); } catch {} }
  const nameOf = uid => people.find(u => u.uid === uid)?.name || '';
  const today = new Date().toISOString().slice(0, 10);
  const up = list.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), past = list.filter(e => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
  // المتطوعون: عدد مطلوب، والعضو يتطوّع بنفسه لين يكتمل العدد
  const volHtml = (e, noBtn) => {
    if (!e.needVol || !e.volNeeded) return '';
    const v = e.volunteers || [], n = v.length, full = n >= e.volNeeded, mine = v.includes(me?.uid);
    const can = me?.approved && me.role !== 'beneficiary' && e.date >= today && (e.audience === 'all' || e.audience === (me.gender || 'm'));
    const names = isLead(me) && n ? `<details class="vnames"><summary>أسماء المتطوعين</summary><p>${v.map(id => esc(nameOf(id) || 'عضو')).join('، ')}</p></details>` : '';
    return `<div class="vol"><div class="vol-h"><span>🙋 المتطوعون <b>${n} / ${e.volNeeded}</b></span>${full ? '<span class="badge lead">اكتمل العدد</span>' : `<span class="muted">باقي ${e.volNeeded - n}</span>`}</div>
      <div class="vbar"><i style="width:${Math.min(100, Math.round(n / e.volNeeded * 100))}%"></i></div>
      ${!noBtn && can && (mine || !full) ? `<button class="btn sm ${mine ? 'ghost' : ''}" data-vol="${esc(e.id)}" data-on="${mine ? 0 : 1}">${mine ? 'إلغاء التطوّع' : 'أتطوّع'}</button>` : ''}${names}</div>`;
  };
  // دور كل لجنة في الفعالية
  const rolesHtml = e => {
    const r = e.comRoles || {}, ks = COMMITTEES.filter(c => (r[c.id] || '').trim());
    return ks.length ? `<div class="croles"><p class="sub-t">أدوار اللجان</p>${ks.map(c => `<div class="crole"><b>${esc(c.name)}</b><span>${esc(r[c.id])}</span></div>`).join('')}</div>` : '';
  };
  const head = e => {
    const d = new Date(e.date + 'T00:00');
    const aud = e.audience === 'm' ? 'للطلاب' : e.audience === 'f' ? 'للطالبات' : 'للجميع';
    return { d, date: `<div class="ev-d"><b>${ar(d.getDate())}</b><span>${d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'long' })}</span></div>`,
      meta: `<div class="ev-m">${e.time ? `<span>🕒 ${esc(e.time)}</span>` : ''}${e.place ? `<span>📍 ${esc(e.place)}</span>` : ''}<span class="badge">${aud}</span>${e.committee ? `<span class="badge">${esc(cname(e.committee))}</span>` : ''}</div>` };
  };
  // حالة المستخدم مع الفعالية
  const st = e => {
    const going = (e.attendees || []).includes(me?.uid), vol = (e.volunteers || []).includes(me?.uid);
    const canGo = me?.approved && (e.audience === 'all' || e.audience === (me.gender || 'm')) && e.date >= today;
    const v = e.volunteers || [], vfull = e.needVol && e.volNeeded && v.length >= e.volNeeded;
    const canVol = canGo && me.role !== 'beneficiary' && e.needVol && e.volNeeded && (vol || !vfull);
    return { going, vol, canGo, canVol, vfull };
  };
  const goBtn = (e, s, big) => s.canGo ? `<button class="btn ${big ? '' : 'sm'} ${s.going ? 'ghost ok' : 'gold'}" data-go="${esc(e.id)}" data-on="${s.going ? 0 : 1}">${s.going ? '✓ مسجّل' : '🙌 سأحضر'}</button>` : '';
  const volBtn = (e, s, big) => s.canVol ? `<button class="btn ${big ? '' : 'sm'} ${s.vol ? 'ghost ok' : ''}" data-vol="${esc(e.id)}" data-on="${s.vol ? 0 : 1}">${s.vol ? '✓ متطوّع' : '🙋 أتطوّع'}</button>` : '';
  // البطاقة: مختصرة وواضحة، وزر الحضور عليها مباشرة
  const card = e => {
    const h = head(e), n = (e.attendees || []).length, v = (e.volunteers || []).length, s = st(e), past = e.date < today, cd = evCount(e.date);
    return `<article class="card evc ${past ? 'past' : ''} ${s.going ? 'mine' : ''}" data-ev-open="${esc(e.id)}" tabindex="0" role="button" aria-label="تفاصيل ${esc(e.title)}">
      <div class="evc-d">${h.date}${past ? '<span class="cdn p">انتهت</span>' : `<span class="cdn ${cd.k}">${cd.t}</span>`}</div>
      <div class="evc-b"><h3>${esc(e.title)}</h3>${h.meta}
        ${e.needVol && e.volNeeded && !past ? `<div class="mini-vol" title="المتطوعون"><i style="width:${Math.min(100, Math.round(v / e.volNeeded * 100))}%"></i></div>` : ''}
        <div class="ev-sum"><span>👥 ${ar(n)}</span>${e.needVol && e.volNeeded ? `<span>🙋 ${ar(v)}/${ar(e.volNeeded)}</span>` : ''}${s.vol ? '<span class="badge lead">متطوّع</span>' : ''}</div>
        ${past ? '' : `<div class="evc-a">${goBtn(e, s)}${volBtn(e, s)}<b class="ev-more">التفاصيل ←</b></div>`}
      </div></article>`;
  };
  const full = e => {
    const h = head(e), n = (e.attendees || []).length, s = st(e), past = e.date < today, cd = evCount(e.date);
    const goers = isLead(me) && n ? `<details class="vnames"><summary>أسماء المسجّلين (${ar(n)})</summary><p>${e.attendees.map(id => esc(nameOf(id) || 'عضو')).join('، ')}</p></details>` : '';
    const say = past ? 'هذي الفعالية انتهت، شكرًا لكل من حضر وتطوّع 🤍' : s.going && s.vol ? 'متطوّع ومسجّل؟ أنت بطل! 🦅 راجع مهمتك قبل الموعد.' : s.going ? 'نشوفك هناك! 🎒 احضر قبل الموعد بربع ساعة.' : s.vol ? 'شكرًا لتطوعك! 🙌 تابع المهام وتواصل مع مشرفك.' : s.canVol && !s.vfull ? 'الفعالية تحتاج متطوعين، وجودك يفرق 💪' : s.canGo ? 'لا تفوّتها! سجّل حضورك بضغطة 👇' : 'تابع تفاصيل الفعالية هنا 👀';
    const tabs = [['info', 'التفاصيل'], me?.approved ? ['tasks', '📋 المهام'] : null, e.needVol && e.volNeeded ? ['vol', `🙋 المتطوعون`] : null].filter(Boolean);
    if (!tabs.some(t => t[0] === evTab)) evTab = 'info';
    return `<div class="evh"><div class="evc-d">${h.date}${past ? '<span class="cdn p">انتهت</span>' : `<span class="cdn ${cd.k}">${cd.t}</span>`}</div><div class="ev-b"><h3 id="evModalT">${esc(e.title)}</h3>${h.meta}</div></div>
      <div class="w-say"><img src="assets/img/wahhaj-head.webp" alt=""><p><b>وهّاج:</b> ${say}</p></div>
      ${past ? '' : `<div class="ev-cta">${goBtn(e, s, 1)}${volBtn(e, s, 1)}<button type="button" class="btn ghost" data-ics="${esc(e.id)}">📅 أضف للتقويم</button><a class="btn ghost" target="_blank" rel="noopener" href="${evWa(e)}">📤 شارك</a></div>`}
      ${tabs.length > 1 ? `<div class="tabs evtabs" role="tablist">${tabs.map(t => `<button type="button" role="tab" data-evtab="${t[0]}" aria-selected="${t[0] === evTab}">${t[1]}</button>`).join('')}</div>` : ''}
      <div data-evp="info" ${evTab === 'info' ? '' : 'hidden'}>
        ${e.desc ? `<div class="ev-desc"><p>${esc(e.desc)}</p></div>` : ''}
        ${rolesHtml(e)}
        <p class="muted" style="margin:8px 0 0">👥 ${ar(n)} مسجّل حضور</p>${goers}
      </div>
      ${me?.approved ? `<div data-evp="tasks" ${evTab === 'tasks' ? '' : 'hidden'}><div class="tasks" id="evTasks" data-eid="${esc(e.id)}"><p class="sub-t">📋 مهام الفعالية</p><p class="muted">جاري التحميل…</p></div></div>` : ''}
      ${e.needVol && e.volNeeded ? `<div data-evp="vol" ${evTab === 'vol' ? '' : 'hidden'}>${volHtml(e, true)}</div>` : ''}
      ${isLead(me) ? `<div class="ev-a"><button class="btn sm del" data-del-ev="${esc(e.id)}">حذف الفعالية</button></div>` : ''}`;
  };
  evView = { list, full };
  // شريط وهّاج: العد التنازلي لأقرب فعالية
  const nx = up[0];
  const mineN = list.filter(e => (e.attendees || []).includes(me?.uid) && e.date >= today).length, volN = up.filter(e => e.needVol && e.volNeeded && (e.volunteers || []).length < e.volNeeded).length;
  const F = [['up', 'القادمة', up.length], ['vol', '🙋 تحتاج متطوعين', volN], me?.approved ? ['mine', '✓ سجّلت فيها', mineN] : null, ['past', 'السابقة', past.length]].filter(Boolean);
  if (!F.some(f => f[0] === evFilter)) evFilter = 'up';
  const shown = evFilter === 'past' ? past : evFilter === 'vol' ? up.filter(e => e.needVol && e.volNeeded && (e.volunteers || []).length < e.volNeeded) : evFilter === 'mine' ? up.filter(e => (e.attendees || []).includes(me?.uid) || (e.volunteers || []).includes(me?.uid)) : up;
  box.innerHTML = `${nx ? `<div class="ev-hero"><img src="assets/img/wahhaj.webp" alt="" class="evh-w"><div class="evh-t"><span class="evh-k">🦅 وهّاج يقول: أقرب فعالية</span><b>${esc(nx.title)}</b><div class="evh-cd" id="evCd" data-d="${esc(nx.date)}" data-t="${esc(nx.time || '')}"></div><button type="button" class="btn gold sm" data-ev-open="${esc(nx.id)}">التفاصيل والتسجيل ←</button></div></div>` : ''}
    <div class="ev-f" role="tablist">${F.map(f => `<button type="button" role="tab" data-evf="${f[0]}" aria-selected="${f[0] === evFilter}">${f[1]} <span>${ar(f[2])}</span></button>`).join('')}</div>
    <div class="evl">${shown.map(card).join('') || (evFilter === 'up' ? '<div class="w-empty"><img src="assets/img/wahhaj.webp" alt="" loading="lazy"><p><b>ما فيه فعاليات قادمة الحين</b>وهّاج يجهّز للمغامرة الجاية 🏕️ تابع الصفحة!</p></div>' : '<p class="empty">ما فيه فعاليات هنا.</p>')}</div>`;
  evTick();
  if (openEv) showEv(openEv);
  tkBadges();
}
let evView = null, openEv = null, evFilter = 'up', evTab = 'info';
// كم باقي على الفعالية
function evCount(date) {
  const t = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
  const n = Math.round((new Date(date + 'T12:00:00Z') - new Date(t + 'T12:00:00Z')) / 864e5);
  return n < 0 ? { k: 'p', t: 'انتهت' } : n === 0 ? { k: 'now', t: 'اليوم 🔥' } : n === 1 ? { k: 'soon', t: 'بكرة' } : n <= 7 ? { k: 'soon', t: `بعد ${ar(n)} أيام` } : { k: '', t: `بعد ${ar(n)} يوم` };
}
// وقت الفعالية من النص (مثل «7 مساءً» أو «10:30 صباحًا»)
function evTime(txt) {
  const m = (txt || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/(\d{1,2})(?::(\d{2}))?\s*(ص|م)?/); if (!m) return null;
  let h = +m[1], mi = +(m[2] || 0); if (/م|مساء|عصر|ليل/.test(txt) && h < 12) h += 12; if (/ص|صباح|فجر/.test(txt) && h === 12) h = 0; return h > 23 ? null : [h, mi];
}
let evTimer = null;
function evTick() {
  clearInterval(evTimer);
  const paint = () => {
    const el = document.getElementById('evCd'); if (!el) { clearInterval(evTimer); return; }
    const tm = evTime(el.dataset.t) || [0, 0];
    const target = new Date(`${el.dataset.d}T${String(tm[0]).padStart(2, '0')}:${String(tm[1]).padStart(2, '0')}:00+03:00`).getTime();
    let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    el.innerHTML = s ? [[d, 'يوم'], [h, 'ساعة'], [m, 'دقيقة']].map(([v, l]) => `<span><b>${ar(v)}</b><small>${l}</small></span>`).join('') : '<span class="live-now">🔥 بدأت الحين!</span>';
  };
  paint(); evTimer = setInterval(paint, 30000);
}
// رابط مشاركة واتساب
function evWa(e) {
  const d = new Date(e.date + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const t = `🏕️ *${e.title}*\n🗓️ ${d}${e.time ? ' — ' + e.time : ''}${e.place ? '\n📍 ' + e.place : ''}\n\nسجّل حضورك في منصة نادي الجوالة 👇\n${location.origin + location.pathname}#events`;
  return 'https://wa.me/?text=' + encodeURIComponent(t);
}
// ملف تقويم (ics) يفتح في تقويم الجوال
function evIcs(e) {
  const tm = evTime(e.time), dt = e.date.replace(/-/g, ''), pad = n => String(n).padStart(2, '0'), esc2 = s => (s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const utc = tm ? new Date(`${e.date}T${pad(tm[0])}:${pad(tm[1])}:00+03:00`).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z' : '';
  const when = tm ? `DTSTART:${utc}\r\nDURATION:PT2H` : `DTSTART;VALUE=DATE:${dt}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//jwalah-uqu//ar', 'BEGIN:VEVENT', `UID:${e.id}@jwalah-uqu`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, when, `SUMMARY:${esc2(e.title)}`, e.place ? `LOCATION:${esc2(e.place)}` : '', `DESCRIPTION:${esc2((e.desc || '') + '\nنادي الجوالة — جامعة أم القرى')}`, 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:تذكير من وهّاج 🦅', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'فعالية-الجوالة.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// احتفال صغير لما يسجّل حضوره
function evBurst(x, y) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const C = ['#B08B44', '#F2B544', '#00676E', '#8FD6D2', '#E8782A'];
  for (let i = 0; i < 36; i++) { const p = document.createElement('i'); p.className = 'cnf'; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = C[i % C.length]; const an = Math.random() * Math.PI * 2, d = 70 + Math.random() * 160; p.style.setProperty('--x', Math.cos(an) * d + 'px'); p.style.setProperty('--y', Math.sin(an) * d + 140 + 'px'); p.style.setProperty('--r', Math.random() * 720 - 360 + 'deg'); document.body.appendChild(p); setTimeout(() => p.remove(), 1300); }
}
function showEv(id) {
  const e = evView?.list.find(x => x.id === id), m = $('#evModal');
  if (!e) { closeEv(); return; }
  openEv = id; $('#evModalBody').innerHTML = evView.full(e); tkLoad(e);
  if (m.hidden) { m.hidden = false; document.body.classList.add('noscroll'); $('#evModalX').focus(); }
}
function closeEv() { const m = $('#evModal'); openEv = null; if (m.hidden) return; m.hidden = true; document.body.classList.remove('noscroll'); }
const TK_CLUB = 'jwalah', TK_CLUB_AR = 'نادي الجوالة';
const TK_UNITS = COMMITTEES.map(c => ({ id: c.id, sections: [] }));
// توزيع أنواع المهام على لجان الجوالة
function TK_ROLE(role) {
  return { plan: ['comp'], partner: ['pr'], logistics: ['comp'], volunteers: ['hr'], survey: ['quality'], media: ['media'], register: ['hr'], certs: ['hr'], report: ['hr'], content: ['quality'] }[role];
}

// ===================== مهام الفعاليات =====================
// كل فعالية لها مهام موزّعة على اللجان والأقسام، بموعد تسليم، وقائد اللجنة يعلّم «تمّت»
const TK_TODAY = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const tkAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tkDays = iso => Math.round((new Date(iso + 'T12:00:00Z') - new Date(TK_TODAY() + 'T12:00:00Z')) / 864e5);
const tkFmt = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const tkSecs = c => (TK_UNITS.find(u => u.id === c)?.sections || []);
const tkCName = c => COMMITTEES.find(x => x.id === c)?.name || c;

// قوالب المهام الأساسية (الأيام نسبةً لتاريخ الفعالية)
function tkTemplate(e) {
  const t = (e.title || '') + ' ' + (e.desc || ''), place = e.place || '';
  const online = /عن ?بُ?عد|webex|zoom|زوم|منصة x|بث/i.test(place);
  const greet = /^(عيد|يوم التأسيس|اليوم الوطني|يوم العلم|جرعة)/.test((e.title || '').trim()) || (!place && /عيد|تأسيس|تهنئة/.test(t));
  const visit = /زيارة|رحلة|جولة|مخيم|معسكر/.test(t);
  const L = [];
  const T = (role, title, off) => { const u = TK_ROLE(role, e); L.push({ committee: u[0], section: u[1] || '', title, off }); };
  if (greet) {
    T('media', 'تصميم بطاقة/تغريدة المناسبة واعتمادها', -5);
    T('media', 'نشر التهنئة على X والواتساب في وقتها', 0);
    return L;
  }
  T('plan', 'إعداد خطة الفعالية والبرنامج الزمني وتوزيع الأدوار', -14);
  T('partner', visit ? 'مخاطبة الجهة المستضيفة وأخذ الموافقة الرسمية' : 'التنسيق مع المتحدثين والجهات المشاركة وتأكيد حضورهم', -12);
  if (visit) T('logistics', 'حجز النقل وتحديد نقطة التجمّع ووقت الانطلاق', -7);
  else if (online) T('logistics', 'تجهيز رابط البث واختباره (الصوت والعرض)', -2);
  else T('logistics', 'حجز المكان وطلب التجهيزات (صوت، شاشة، طاولات)', -10);
  T('content', 'إعداد المحتوى والمواد (عرض، مطويات، أسئلة، هدايا)', -5);
  T('media', 'تصميم إعلان الفعالية واعتماده', -7);
  T('media', 'نشر الإعلان على X والواتساب', -5);
  T('register', 'فتح نموذج التسجيل ومتابعة أعداد المسجّلين', -5);
  T('volunteers', 'حصر المتطوعين وتوزيعهم على المهام', -3);
  if (!online) T('logistics', visit ? 'تنظيم التجمّع والانطلاق والتأكد من الحضور يوم الرحلة' : 'تجهيز المكان واستقبال الحضور يوم الفعالية', 0);
  T('media', 'التغطية والتصوير يوم الفعالية', 0);
  T('media', 'نشر تغريدة ختام الفعالية مع الصور', 1);
  T('survey', 'إرسال استبيان التقييم وتوثيق الأثر والأرقام', 2);
  T('certs', 'إصدار شهادات الشكر للمتطوعين والمشاركين', 3);
  T('report', 'رفع تقرير الفعالية', 4);
  return L;
}

// طبقة البيانات: Firebase أو تخزين محلي في الوضع التجريبي
const TK = (() => {
  const live = () => api?.mode === 'live' && window.firebase?.apps?.length;
  const col = () => firebase.firestore().collection('tasks');
  const K = TK_CLUB + '-demo-tasks';
  const ld = () => { try { return JSON.parse(localStorage.getItem(K)) || []; } catch { return []; } };
  const sv = l => { try { localStorage.setItem(K, JSON.stringify(l)); } catch {} };
  return {
    async list(eid) {
      if (live()) { const s = await col().where('eid', '==', eid).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
      return ld().filter(t => t.eid === eid);
    },
    async all() {
      if (live()) { const s = await col().get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
      return ld();
    },
    async add(list) {
      if (live()) { const b = firebase.firestore().batch(); list.forEach(t => b.set(col().doc(), t)); await b.commit(); return; }
      const l = ld(); list.forEach(t => l.push({ id: 't' + Date.now() + Math.random().toString(36).slice(2, 6), ...t })); sv(l);
    },
    async set(id, p) { if (live()) return col().doc(id).update(p); const l = ld(), t = l.find(x => x.id === id); Object.assign(t, p); sv(l); },
    async del(id) { if (live()) return col().doc(id).delete(); sv(ld().filter(x => x.id !== id)); },
  };
})();

const tkCanManage = () => isLead(me);
const tkCanDone = t => !!me?.approved && (isAdmin(me) || (me.committee === t.committee && (['leader', 'deputy'].includes(me.role) || (me.role === 'section' && (!t.section || me.section === t.section)))));
let tkCache = { eid: null, list: [] }, tkAll = null; const tkOpen = new Set();

function tkWa(e, ts) {
  const lines = [`*مهام ${TK_CLUB_AR}* 📋`, `📌 الفعالية: ${e.title}`, `🗓️ ${tkFmt(e.date)}${e.place ? ' — ' + e.place : ''}`, ''];
  let lastU = '';
  ts.forEach(t => {
    const u = tkCName(t.committee) + (t.section ? ' / ' + t.section : '');
    if (u !== lastU) { lines.push(`🧩 *${u}*`); lastU = u; }
    lines.push(`${t.done ? '✅' : '▫️'} ${t.title} — ⏰ قبل ${tkFmt(t.due)}`);
  });
  lines.push('', `للمتابعة وتعليم المهمة «تمّت»: ${location.origin}/#events`);
  return 'https://wa.me/?text=' + encodeURIComponent(lines.join('\n'));
}

function tkDue(t) {
  if (t.done) return `<span class="tk-due ok">تمّت</span>`;
  const n = tkDays(t.due);
  const cls = n < 0 ? 'late' : n <= 2 ? 'soon' : '';
  const txt = n < 0 ? `متأخرة ${ar(-n)} يوم` : n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : `باقي ${ar(n)} يوم`;
  return `<span class="tk-due ${cls}" title="${esc(tkFmt(t.due))}">⏰ ${esc(tkFmt(t.due))} · ${txt}</span>`;
}

function tkPaint(e) {
  const box = document.getElementById('evTasks'); if (!box || box.dataset.eid !== e.id) return;
  const ts = tkCache.list.slice().sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : (a.order || 0) - (b.order || 0)));
  const done = ts.filter(t => t.done).length, pct = ts.length ? Math.round(done / ts.length * 100) : 0;
  const groups = COMMITTEES.map(c => ({ c, ts: ts.filter(t => t.committee === c.id) })).filter(g => g.ts.length);
  const mine = me?.committee ? ts.filter(t => t.committee === me.committee && !t.done && (me.role !== 'section' || !t.section || t.section === me.section)) : [];
  const head = `<div class="tk-head"><p class="sub-t">📋 مهام الفعالية</p>${ts.length ? `<span class="tk-n">${ar(done)} من ${ar(ts.length)} تمّت</span>` : ''}</div>
    ${ts.length ? `<div class="tk-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>` : ''}`;
  const row = t => `<li class="tk ${t.done ? 'done' : ''}">
      <label class="tk-c"><input type="checkbox" data-tk-done="${esc(t.id)}" ${t.done ? 'checked' : ''} ${tkCanDone(t) ? '' : 'disabled'} aria-label="تمّت: ${esc(t.title)}"><span class="tk-t">${esc(t.title)}</span></label>
      <div class="tk-m">${t.section ? `<span class="tk-s">${esc(t.section.replace(/^قسم\s*/, ''))}</span>` : ''}${tkDue(t)}${t.done && t.doneByName ? `<span class="tk-by">✔ ${esc(t.doneByName)}</span>` : ''}
        <a class="tk-wa" href="${tkWa(e, [t])}" target="_blank" rel="noopener" title="أرسل المهمة واتساب">واتساب</a>
        ${tkCanManage() ? `<button type="button" class="tk-x" data-tk-del="${esc(t.id)}" title="حذف المهمة" aria-label="حذف المهمة">×</button>` : ''}</div></li>`;
  const body = groups.map(g => `<details class="tk-g" data-tk-c="${g.c.id}" ${tkOpen.has(e.id + g.c.id) || me?.committee === g.c.id || groups.length <= 2 ? 'open' : ''}>
      <summary><i class="tk-chev">‹</i><b>${esc(g.c.name)}</b><span>${ar(g.ts.filter(t => t.done).length)}/${ar(g.ts.length)}</span>
        <a class="tk-wa" href="${tkWa(e, g.ts)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">إرسال مهام اللجنة واتساب</a></summary>
      <ul>${g.ts.map(row).join('')}</ul></details>`).join('');
  const empty = !ts.length ? `<p class="muted">ما فيه مهام لهذي الفعالية للحين.${tkCanManage() ? '' : ' بتنزل أول ما يضيفها القادة.'}</p>` : '';
  const comOpts = COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const add = tkCanManage() ? `<div class="tk-acts">
      ${!ts.length ? `<button type="button" class="btn sm gold" data-tk-gen="${esc(e.id)}">⚡ توليد المهام الأساسية للفعالية</button>` : ''}
      ${ts.length ? `<a class="btn sm ghost" href="${tkWa(e, ts)}" target="_blank" rel="noopener">إرسال كل المهام واتساب</a>` : ''}
      <details class="tk-add"><summary class="btn sm ghost">➕ إضافة مهمة</summary>
        <form class="tk-form" data-tk-form="${esc(e.id)}">
          <label>المهمة<input name="title" required maxlength="140" placeholder="مثال: طباعة المطويات"></label>
          <div class="row2"><label>اللجنة<select name="committee" required>${comOpts}</select></label>
          <label ${tkSecs(COMMITTEES[0].id).length ? '' : 'hidden'}>القسم<select name="section"></select></label></div>
          <label>آخر موعد<input type="date" name="due" required value="${esc(tkAdd(e.date, -3) < TK_TODAY() ? TK_TODAY() : tkAdd(e.date, -3))}"></label>
          <button class="btn sm gold">إضافة</button></form></details></div>` : '';
  box.innerHTML = head + (mine.length && !isAdmin(me) ? `<p class="tk-mine">عند لجنتك ${ar(mine.length)} ${mine.length > 2 && mine.length < 11 ? 'مهام' : 'مهمة'} باقية 👇</p>` : '') + empty + body + add;
  box.querySelectorAll('.tk-form').forEach(tkSyncSec);
}
function tkSyncSec(f) {
  const s = tkSecs(f.committee.value), sel = f.section, w = sel.closest('label');
  w.hidden = !s.length; sel.innerHTML = '<option value="">اللجنة كاملة</option>' + s.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
}
async function tkLoad(e) {
  const box = document.getElementById('evTasks'); if (!box) return;
  try { tkCache = { eid: e.id, list: await TK.list(e.id) }; tkPaint(e); }
  catch (err) { if (err?.code === 'permission-denied') { box.remove(); return; } box.innerHTML = '<p class="sub-t">📋 مهام الفعالية</p><p class="muted">تعذّر تحميل المهام.</p>'; console.warn(err); }
}
const tkEv = () => evView?.list.find(x => x.id === openEv);
async function tkGenerate(e) {
  const today = TK_TODAY(), now = Date.now();
  const list = tkTemplate(e).map((t, i) => {
    let due = tkAdd(e.date, t.off); if (due < today && e.date >= today) due = t.off < 0 ? today : due;
    return { eid: e.id, etitle: e.title || '', edate: e.date, committee: t.committee, section: t.section, title: t.title, due, done: false, doneBy: '', doneByName: '', doneAt: 0, by: me?.uid || '', createdAt: now, order: i };
  });
  await TK.add(list); tkAll = null; return list.length;
}
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.matches?.('.tk-g') || !openEv) return; const k = openEv + d.dataset.tkC; d.open ? tkOpen.add(k) : tkOpen.delete(k); }, true);
function tkRefreshBadges() { tkAll = null; document.querySelectorAll('.tk-badge').forEach(x => x.remove()); tkBadges(); }
document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-tk-gen]'), d = ev.target.closest('[data-tk-del]');
  if (!g && !d) return;
  const e = tkEv(); if (!e) return;
  try {
    if (g) { g.disabled = true; const n = await tkGenerate(e); toast(`تمت إضافة ${ar(n)} مهمة موزّعة على اللجان`); }
    else { if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'متأكد؟'; return; } await TK.del(d.dataset.tkDel); tkAll = null; }
    tkLoad(e); tkRefreshBadges();
  } catch (err) { toast(errMsg(err), true); if (g) g.disabled = false; }
});
document.addEventListener('change', async ev => {
  const f = ev.target.closest('.tk-form'); if (f && ev.target.name === 'committee') { tkSyncSec(f); return; }
  const c = ev.target.closest('[data-tk-done]'); if (!c) return;
  const e = tkEv(), on = c.checked; c.disabled = true;
  try { await TK.set(c.dataset.tkDone, { done: on, doneBy: on ? me.uid : '', doneByName: on ? (me.name || '') : '', doneAt: on ? Date.now() : 0 }); tkAll = null; toast(on ? 'تم ✔ أحسنتم' : 'رجعت المهمة غير منجزة'); }
  catch (err) { toast(errMsg(err), true); c.checked = !on; }
  if (e) { tkLoad(e); tkRefreshBadges(); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target.closest('.tk-form'); if (!f) return; ev.preventDefault();
  const e = tkEv(); if (!e) return; const b = f.querySelector('button'); b.disabled = true;
  try {
    await TK.add([{ eid: e.id, etitle: e.title || '', edate: e.date, committee: f.committee.value, section: f.section.value || '', title: f.title.value.trim().slice(0, 140), due: f.due.value, done: false, doneBy: '', doneByName: '', doneAt: 0, by: me.uid, createdAt: Date.now(), order: 99 }]);
    toast('تمت إضافة المهمة'); tkLoad(e); tkRefreshBadges();
  } catch (err) { toast(errMsg(err), true); b.disabled = false; }
});
// شارة تقدّم المهام على كروت الفعاليات
async function tkBadges() {
  if (!me?.approved) return;
  try { tkAll ||= await TK.all(); } catch { return; }
  document.querySelectorAll('[data-ev-open]').forEach(card => {
    const ts = tkAll.filter(t => t.eid === card.dataset.evOpen); if (!ts.length) return;
    const sum = card.querySelector('.ev-sum'); if (!sum || sum.querySelector('.tk-badge')) return;
    const dn = ts.filter(t => t.done).length, late = ts.filter(t => !t.done && tkDays(t.due) < 0).length;
    const s = document.createElement('span'); s.className = 'tk-badge' + (late ? ' late' : dn === ts.length ? ' ok' : '');
    s.textContent = `📋 ${ar(dn)}/${ar(ts.length)} مهمة` + (late ? ` · ${ar(late)} متأخرة` : '');
    sum.insertBefore(s, sum.querySelector('.ev-more'));
  });
}


// ===================== الحساب =====================
function renderProfile() {
  if (!me) return;
  const f = $('#meForm');
  f.name.value = me.name || ''; f.x.value = me.x || ''; f.linkedin.value = me.linkedin || ''; f.major.value = me.major || '';
  setCollege(f, me.college || '');
  if (me.approved) api.points().then(p => { const n = memberPoints(p, me.uid); $('#myPts').innerHTML = `نقاطي: <b>${ar(n)}</b> ${pointWord(n)}`; $('#myPts').hidden = false; }).catch(() => {}); else $('#myPts').hidden = true;
  $('#meLine').innerHTML = `${GENDERS[me.gender || 'm']} · ${esc(roleName(me))}${me.committee ? ' — ' + esc(cname(me.committee)) : ''}${me.patrol ? ' · ' + esc(pname(me.patrol)) : ''}${me.pointsFor ? ' · مسجّل نقاط ' + esc(cname(me.pointsFor)) : ''} &nbsp; ${me.approved ? '<span class="badge lead">معتمد</span>' : '<span class="badge wait">بانتظار الاعتماد</span>'}`;
}

// ===================== الكلية =====================
function getCollege(f) { const v = f.college.value; return v === '__other' ? f.collegeOther.value.trim() : v; }
function setCollege(f, c) {
  const known = !c || COLLEGES.includes(c);
  f.college.value = known ? c : '__other'; f.collegeOther.value = known ? '' : c;
  f.querySelector('.colOther').hidden = known;
}

// ===================== الإدارة =====================
let allCache = [];
// يرجّع رسالة إذا المقاعد ممتلئة
function seatsFull(u, role, committee, patrol = u.patrol) {
  if (!LIMITS[role]) return '';
  const g = u.gender || 'm';
  const taken = allCache.filter(x => x.uid !== u.uid && x.approved && x.role === role && (ADMIN.includes(role) || (role === 'patrol_leader' ? x.patrol === patrol : x.committee === committee))).length;
  return taken >= LIMITS[role] ? `اكتمل العدد: ${ROLES[role]} ${ADMIN.includes(role) ? '' : 'في ' + (role === 'patrol_leader' ? pname(patrol) : cname(committee))} — الحد ${ar(LIMITS[role])}` : '';
}
let adTab = 'req', openMem = null;
async function renderAdmin() {
  if (!isAdmin(me)) return;
  try { allCache = await api.users(); } catch (e) { toast(errMsg(e), true); return; }
  const pend = allCache.filter(u => !u.approved);
  $('#pendN').textContent = ar(pend.length); paintPendBadge(pend.length);
  const seat = u => {
    if (!LIMITS[u.role]) return '';
    const taken = allCache.filter(x => x.uid !== u.uid && x.approved && x.role === u.role && (ADMIN.includes(u.role) || (u.role === 'patrol_leader' ? x.patrol === u.patrol : x.committee === u.committee))).length;
    const full = taken >= LIMITS[u.role];
    return `<span class="seatx ${full ? 'full' : ''}">${full ? '⚠️ المقاعد مكتملة' : '✔️ فيه مقعد فاضي'}: ${ar(taken)} من ${ar(LIMITS[u.role])} ${ADMIN.includes(u.role) ? '' : 'في ' + esc(u.role === 'patrol_leader' ? pname(u.patrol) : cname(u.committee))}</span>`;
  };
  $('#pendBox').innerHTML = pend.length ? pend.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).map(u => `<div class="preq">
      <div class="preq-h"><strong>${esc(u.name)}</strong><span class="badge">${GENDERS[u.gender || 'm']}</span></div>
      <div class="want">يطلب منصب: <b>${esc(roleName(u))}</b>${u.committee ? ' — ' + esc(cname(u.committee)) : ''}${u.patrol ? ' — ' + esc(pname(u.patrol)) : ''}</div>
      ${seat(u)}
      <div class="meta">${[u.college, u.major, u.email].filter(Boolean).map(esc).join(' · ')}${u.createdAt ? ' · ' + fmtDate(u.createdAt) : ''}</div>
      <div class="acts"><button class="btn sm gold" data-approve="${esc(u.uid)}">✔ اعتماد المنصب</button><button class="btn sm ghost" data-demote="${esc(u.uid)}">اعتماده كعضو فقط</button><button class="btn sm del" data-reject="${esc(u.uid)}">رفض وحذف</button></div></div>`).join('')
    : '<p class="empty">ما فيه طلبات جديدة 👌</p>';
  paintAll(); paintRecs(); syncStats(allCache); adShow(adTab);
}
function adShow(t) {
  adTab = t;
  document.querySelectorAll('#adTabs [data-at]').forEach(b => b.setAttribute('aria-selected', b.dataset.at === t));
  document.querySelectorAll('[data-ap]').forEach(p => p.hidden = p.dataset.ap !== t);
}
function paintPendBadge(n) { const b = $('#navPend'); if (!b) return; b.hidden = !n; b.textContent = n; }
// فريق تسجيل النقاط: خانة لكل لجنة × طلاب/طالبات
function paintRecs() {
  const eligible = g => allCache.filter(u => u.approved && u.role !== 'beneficiary' && (u.gender || 'm') === g && !isPointsAll(u) && u.uid !== me.uid)
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
  let filled = 0;
  $('#recBox').innerHTML = COMMITTEES.map(c => `<div class="rec"><h3>${esc(c.name)}</h3><div class="rec-g">${['m', 'f'].map(g => {
    const cur = allCache.find(u => u.approved && u.pointsFor === c.id && (u.gender || 'm') === g); if (cur) filled++;
    const opts = eligible(g).map(u => `<option value="${esc(u.uid)}" ${cur?.uid === u.uid ? 'selected' : ''}>${esc(u.name)}${u.committee ? ' — ' + esc(cname(u.committee)) : ''}${u.pointsFor && u.pointsFor !== c.id ? ' (يسجّل ' + esc(cname(u.pointsFor)) + ')' : ''}</option>`).join('');
    return `<label>${g === 'm' ? 'مسجّل الطلاب' : 'مسجّلة الطالبات'}<select data-rec="${c.id}" data-g="${g}" data-cur="${esc(cur?.uid || '')}"><option value="">— ما فيه —</option>${opts}</select></label>`;
  }).join('')}</div></div>`).join('');
  $('#recN').textContent = `${ar(filled)}/${ar(COMMITTEES.length * 2)}`;
}
async function setRecorder(sel) {
  const com = sel.dataset.rec, old = sel.dataset.cur, nu = sel.value;
  if (old === nu) return;
  const nuU = allCache.find(u => u.uid === nu);
  sel.disabled = true;
  try {
    if (old) await api.updateUser(old, { pointsFor: '' });
    if (nu) await api.updateUser(nu, { pointsFor: com });
    toast(nu ? `تم: ${nuU.name} ${nuU.gender === 'f' ? 'مسجّلة' : 'مسجّل'} نقاط ${cname(com)}${nuU.pointsFor && nuU.pointsFor !== com ? ' (وانشال من ' + cname(nuU.pointsFor) + ')' : ''}` : 'تم إلغاء المسجّل');
  } catch (e) { toast(errMsg(e), true); }
  api.clearCache?.(); renderAdmin();
}

// ===================== لوحة النقاط =====================
// توب 10 في النادي، والأعلى في كل لجنة (مع مجموع نقاط اللجنة)
const MEDALS = ['🥇', '🥈', '🥉'];
function lbRow(x, i, compact) {
  const mine = x.u.uid === me?.uid;
  return `<li class="lb ${i < 3 ? 'm' + (i + 1) : ''} ${mine ? 'me' : ''}">
    <span class="lb-r">${i < 3 ? MEDALS[i] : ar(i + 1)}</span>
    <span class="lb-av">${initial(x.u.name)}</span>
    <span class="lb-n"><b>${esc(x.u.name)}${mine ? ' <i class="you">أنت</i>' : ''}</b>${compact ? '' : `<small>${esc(x.u.committee ? cname(x.u.committee) : roleName(x.u))}</small>`}</span>
    <span class="lb-p"><b>${ar(x.p)}</b> ن</span></li>`;
}
async function renderPoints() {
  if (!me?.approved) return;
  const [users, pts] = await Promise.all([api.users().catch(() => []), api.points().catch(() => [])]);
  const eligible = users.filter(u => u.approved);
  const ranked = eligible.map(u => ({ u, p: memberPoints(pts, u.uid) })).filter(x => x.p > 0)
    .sort((a, b) => b.p - a.p || (a.u.name || '').localeCompare(b.u.name || '', 'ar'));
  const comTotal = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  const coms = COMMITTEES.map(c => ({ c, t: comTotal(c.id), top: ranked.filter(x => x.u.committee === c.id).slice(0, 3) })).sort((a, b) => b.t - a.t);
  const all = ranked.reduce((s, x) => s + x.p, 0), maxC = Math.max(1, ...coms.map(x => x.t));

  $('#ptStats').innerHTML = [['مجموع النقاط', all, 'g'], ['عضو عنده نقاط', ranked.length, ''], ['اللجنة الأولى', coms[0]?.t > 0 ? coms[0].c.name.replace(/^(لجنة|قسم) /, '') : '—', 't']]
    .map(([l, v, k]) => `<div class="${k}"><b>${typeof v === 'number' ? ar(v) : esc(v)}</b><span>${l}</span></div>`).join('');

  // ترتيبك أنت
  const myI = ranked.findIndex(x => x.u.uid === me.uid);
  {
    const myP = myI >= 0 ? ranked[myI].p : 0, ahead = myI > 0 ? ranked[myI - 1].p - myP : 0;
    $('#ptMe').innerHTML = `<div class="pt-me"><span class="pt-me-r">${myI >= 0 ? '#' + ar(myI + 1) : '—'}</span><div><b>ترتيبك في النادي</b><small>${myI === 0 ? 'أنت في الصدارة 👑 حافظ عليها!' : myI > 0 ? `باقي لك ${ar(ahead + 1)} ن وتتجاوز اللي قدامك 💪` : 'ابدأ تجمع نقاطك من الفعاليات والتطوع 🌱'}</small></div><span class="pt-me-p"><b>${ar(myP)}</b> ن</span></div>`;
  }

  // منصة الأبطال
  const pod = ranked.slice(0, 3), order = [1, 0, 2];
  $('#ptPod').innerHTML = pod.length ? order.filter(i => pod[i]).map(i => { const x = pod[i], mine = x.u.uid === me.uid; return `<div class="hp hp${i + 1} ${mine ? 'me' : ''}">
      ${i === 0 ? '<span class="crown">👑</span>' : ''}
      <span class="hp-av">${initial(x.u.name)}<i>${MEDALS[i]}</i></span>
      <b class="hp-n">${esc(x.u.name)}${mine ? ' <i class="you">أنت</i>' : ''}</b>
      <small>${esc(x.u.committee ? cname(x.u.committee) : roleName(x.u))}</small>
      <div class="hp-st"><span class="hp-p">${ar(x.p)} <small>ن</small></span><span class="hp-k">${ar(i + 1)}</span></div></div>`; }).join('')
    : '<p class="empty">ما فيه نقاط للحين. أول نقطة تسجّل تفتح المنصة 🏁</p>';

  const g3 = g => { const l = ranked.filter(x => (x.u.gender || 'm') === g).slice(0, 3); return l.length ? l.map((x, i) => lbRow(x, i)).join('') : '<li class="empty">ما فيه نقاط للحين.</li>'; };
  $('#ptM').innerHTML = g3('m'); $('#ptF').innerHTML = g3('f');
  const rest = ranked.slice(3, 10);
  $('#ptTop').innerHTML = rest.length ? rest.map((x, i) => lbRow(x, i + 3)).join('') : '<li class="empty">لسا ما وصلنا للمركز الرابع.</li>';

  $('#ptComs').innerHTML = coms.map(({ c, t, top }, i) => `<div class="card lbc ${i === 0 && t > 0 ? 'lead1' : ''}">
      <div class="lbc-h"><span class="lbc-r">${i === 0 && t > 0 ? '🏆' : ar(i + 1)}</span><span class="cic sm">${svgI(COM_IC[c.id] || '')}</span><h3>${esc(c.name)}</h3><span class="lbc-t"><b>${ar(t)}</b> ن</span></div>
      <div class="cc-bar"><i style="width:${Math.max(3, Math.round(Math.max(t, 0) / maxC * 100))}%"></i></div>
      <ol class="lbl">${top.map((x, j) => lbRow(x, j, true)).join('') || '<li class="empty">ما فيه نقاط للحين.</li>'}</ol></div>`).join('');

  // ترتيب الأرهط (مجموع نقاط أعضائها) + توب المستفيدين — منفصل عن ترتيب اللجان
  const pp = id => ranked.filter(x => x.u.patrol === id);
  const pats = PATROLS.map(p => ({ p, t: pp(p.id).reduce((s, x) => s + x.p, 0), top: pp(p.id).slice(0, 3) })).sort((a, b) => b.t - a.t);
  const maxP = Math.max(1, ...pats.map(x => x.t));
  $('#ptPats').innerHTML = pats.map(({ p, t, top }, i) => `<div class="card lbc ${i === 0 && t > 0 ? 'lead1' : ''}">
      <div class="lbc-h"><span class="lbc-r">${i === 0 && t > 0 ? '🏆' : ar(i + 1)}</span><span class="cic sm pat">${svgI(PAT_IC)}</span><h3>${esc(p.name)} <small class="muted">· ${p.g === 'f' ? 'طالبات' : 'طلاب'}</small></h3><span class="lbc-t"><b>${ar(t)}</b> ن</span></div>
      <div class="cc-bar"><i style="width:${Math.max(3, Math.round(Math.max(t, 0) / maxP * 100))}%"></i></div>
      <ol class="lbl">${top.map((x, j) => lbRow(x, j, true)).join('') || '<li class="empty">ما فيه نقاط للحين.</li>'}</ol></div>`).join('');
  const topB = ranked.filter(x => x.u.role === 'beneficiary').slice(0, 5);
  $('#ptBens').innerHTML = topB.length ? topB.map((x, i) => lbRow(x, i)).join('') : '<li class="empty">ما فيه نقاط للمستفيدين للحين.</li>';

  // لفريق النقاط: توضيح الصلاحية
  $('#ptRole').innerHTML = (isAdmin(me) ? 'أنت من الرئاسة: تقدر تسجّل نقاط لكل الأعضاء، وتحدد مسجّلي النقاط من لوحة الإدارة.' : isPointsAll(me) ? 'أنت من لجنة التقنية والموارد البشرية: تقدر تسجّل نقاط لكل الأعضاء.' : me.pointsFor ? `أنت ${me.gender === 'f' ? 'مسجّلة' : 'مسجّل'} نقاط <b>${esc(cname(me.pointsFor))}</b> — ${GROUPS[me.gender || 'm']}.` : '')
    + (me.role === 'patrol_leader' && me.patrol ? ` ${me.gender === 'f' ? 'وأنتِ قائدة' : 'وأنت قائد'} <b>${esc(pname(me.patrol))}</b>: تسجّل نقاط أعضاء رهطك.` : '')
    + ' لإضافة أو حذف نقاط: من صفحة «اللجان» اضغط على اسم العضو، أو ابحث عنه. وما أحد يقدر يسجّل لنفسه.';
  $('#ptRole').hidden = !isPointsTeam(me);
}
// اللوحة تتحدث لحالها كل 20 ثانية وهي مفتوحة
setInterval(() => { if (current === 'points' && !document.hidden && api) { api.clearCache?.(); renderPoints(); } }, 20000);

// ===================== الشات العام =====================
let chatList = [];
function paintChat() {
  const box = $('#chatBox'), atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = chatList.length ? chatList.map(m => {
    const mine = m.uid === me?.uid, canDel = mine || isAdmin(me);
    return `<div class="msg ${mine ? 'mine' : ''}"><div class="mh"><strong>${esc(m.name)}</strong>${LEAD.includes(m.role) ? `<span class="badge lead">${esc((m.gender === 'f' ? ROLES_F : ROLES)[m.role] || '')}</span>` : ''}<span class="t">${fmtTime(m.createdAt)}</span>${canDel ? `<button class="x" data-del-chat="${esc(m.id)}" aria-label="حذف الرسالة">×</button>` : ''}</div><p>${esc(m.text)}</p></div>`;
  }).join('') : '<p class="empty">ما فيه رسائل للحين. ابدأ السالفة 👋</p>';
  if (atBottom || !box.dataset.ready) { box.scrollTop = box.scrollHeight; box.dataset.ready = '1'; }
}
function renderChat() {
  if (!me?.approved) return;
  if (chatUnsub) return paintChat();
  $('#chatBox').innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  chatUnsub = api.watchChat(list => { if (list === null) { $('#chatBox').innerHTML = '<p class="empty">تعذّر تحميل الشات.</p>'; return; } chatList = list; paintChat(); });
}
function paintAll() {
  const q = ($('#search').value || '').trim(), fc = $('#fCom').value, fg = $('#fG').value;
  const list = allCache.filter(u => u.approved && (!q || (u.name || '').includes(q)) && (!fg || (u.gender || 'm') === fg)
      && (!fc || (fc === '_none' ? !u.committee : fc === '_ben' ? u.role === 'beneficiary' : u.committee === fc)))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || (a.name || '').localeCompare(b.name || '', 'ar'));
  $('#allN').textContent = ar(allCache.filter(u => u.approved).length);
  const roleOpts = r => Object.entries(ROLES).filter(([k]) => k !== 'president' || me.role === 'president' || r === 'president').map(([k, v]) => `<option value="${k}" ${k === r ? 'selected' : ''}>${v}</option>`).join('');
  const comOpts = c => `<option value="">بدون لجنة</option>` + COMMITTEES.map(x => `<option value="${x.id}" ${x.id === c ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  $('#allBox').innerHTML = list.map(u => {
    const self = u.uid === me.uid, locked = self || (u.role === 'president' && me.role !== 'president'), open = openMem === u.uid;
    return `<li class="mitem ${open ? 'open' : ''}" data-uid="${esc(u.uid)}"><button type="button" class="mh2" data-mem="${esc(u.uid)}" aria-expanded="${open}">
        <span class="nm">${esc(u.name)}</span><span class="badge ${LEAD.includes(u.role) ? 'lead' : ''}">${esc(roleName(u))}</span>${u.committee ? `<span class="badge">${esc(cname(u.committee))}</span>` : ''}${u.patrol ? `<span class="badge">${esc(pname(u.patrol))}</span>` : ''}${u.pointsFor ? `<span class="badge wait">🏆 يسجّل ${esc(cname(u.pointsFor))}</span>` : ''}<span class="chev">⌄</span></button>
      ${open ? `<div class="medit">${locked ? `<p class="muted">${self ? 'هذا حسابك، تعدّل بياناتك من «حسابي».' : 'ما تقدر تعدّل حساب رئيس النادي.'}</p>` : `
        <p class="muted" style="margin:0;font-size:14px">${GENDERS[u.gender || 'm']} · ${[u.college, u.major, u.email].filter(Boolean).map(esc).join(' · ')}</p>
        <div class="row2"><label>الدور<select data-f="role">${roleOpts(u.role)}</select></label><label>اللجنة<select data-f="committee">${comOpts(u.committee)}</select></label></div>
        <label>الرهط<select data-f="patrol"><option value="">بدون رهط</option>${PATROLS.filter(p => p.g === (u.gender || 'm')).map(p => `<option value="${p.id}" ${p.id === u.patrol ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <div class="acts"><button class="btn sm" data-save="${esc(u.uid)}">حفظ التعديل</button><button class="btn sm del" data-reject="${esc(u.uid)}">حذف الحساب</button></div>`}</div>` : ''}</li>`;
  }).join('') || '<li class="empty">ما فيه نتائج.</li>';
}

// ===================== من نحن =====================
function renderAboutOnce() {
  const rope = '<svg viewBox="0 0 46 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M2 12h10c4 0 6-8 11-8s7 8 11 8h10M12 12c4 0 6 8 11 8s7-8 11-8"/></svg>';
  document.querySelectorAll('.rp').forEach(r => r.innerHTML = rope);
  const li = (t, i) => `<li><b>${ar(i + 1)}</b><span>${t}</span></li>`;
  $('#fieldsList').innerHTML = ['التربية الدينية', 'التربية الوطنية', 'التربية الكشفية', 'التربية الاجتماعية والبيئية', 'التربية العقلية والأنشطة العلمية', 'التربية الصحية', 'التربية الرياضية'].map(li).join('');
  $('#lawList').innerHTML = ['صادق', 'مخلص', 'نافع', 'صديق للجميع', 'مقتصد', 'مبتسم', 'رفيق بالحيوان ومحافظ على الطبيعة', 'مهذب', 'مطيع', 'نظيف في فكره وقوله وعمله ومظهره'].map(li).join('');
  const logos = [
    { img: 'assets/img/club-logo.jpg', t: 'نادي الجوالة — جامعة أم القرى', en: 'UQU Rover Scouts Club', p: 'نادي طلابي في جامعة أم القرى يجمع الطلاب الجوالة، ينظّم البرامج الكشفية والأنشطة التطوعية، ويشارك في المعسكرات الكشفية، وينظّم فعاليات داخل الجامعة وخارجها.', f: ['جامعة أم القرى', 'فعاليات داخل الجامعة وخارجها'] },
    { img: 'assets/logos/sasa.png', t: 'جمعية الكشافة العربية السعودية', en: 'Saudi Arabian Scouts Association', p: 'الجهة الرسمية التي ترسم الخطة العامة للحركة الكشفية في المملكة وتشرف عليها. أُسست بمرسوم ملكي، ومقرها الرياض، ويرأس مجلس إدارتها وزير التعليم. ومن برامجها المعسكرات الكشفية التي يشارك فيها نادينا.', f: ['تأسست 1381هـ / 1961م', 'عضو عالمي منذ 1963م'] },
    { img: 'assets/logos/mop.png', bg: 'scout', t: 'رسل السلام', en: 'Messengers of Peace', p: 'مبادرة عالمية ضمن المنظمة الكشفية العالمية، وُلدت فكرتها من الملك عبدالله بن عبدالعزيز رحمه الله وملك السويد كارل السادس عشر غوستاف، وأُطلقت رسميًا في جدة. تشجّع الكشافين على خدمة مجتمعاتهم ونشر ثقافة السلام، وجدّدت المملكة دعمها لها عام 2025م بصندوق قدره 50 مليون دولار للعقد القادم.', f: ['أُطلقت في جدة 2011م', 'مبادرة سعودية الأصل'] },
    { img: 'assets/logos/wosm.png', bg: 'scout', t: 'سكاوت — المنظمة الكشفية العالمية', en: 'SCOUTS · World Organization of the Scout Movement', p: 'المظلة الدولية للحركة الكشفية التي تجمع الجمعيات الكشفية الوطنية حول العالم، ومنها جمعيتنا السعودية. يرمز شعارها بزهرة الزنبق إلى الإرشاد ووجهة البوصلة، ويحيط بها حبل معقود بعقدة الريف رمزًا لوحدة الكشافين وأخوّتهم، ويظهر بصيغة «<bdi dir="ltr">SCOUTS Saudi Arabia</bdi>» لأن جمعيتنا عضو فيها.', f: ['نحو 176 جمعية وطنية', 'أكثر من 50 مليون كشاف'] },
    { img: 'assets/img/baden-powell.jpg', photo: true, t: 'مؤسس الحركة: بادن باول', en: 'Lord Robert Baden-Powell', p: 'ضابط بريطاني أسس الحركة الكشفية عام 1907م بأول مخيم كشفي في جزيرة براونسي بإنجلترا، ثم ألّف كتاب «الكشافة للفتيان» عام 1908م الذي نشر الفكرة في العالم كله.', f: ['1907م', 'جزيرة براونسي'] },
  ];
  $('#logoGrid').innerHTML = logos.map(l => `<div class="card lc"><div class="mark ${l.bg || ''}"${l.photo ? ' style="background:#1a2a1d"' : ''}><img src="${l.img}" alt="${l.t}"${l.photo ? ' style="width:120px;height:120px;border-radius:50%;object-fit:cover;max-width:none;border:3px solid #B08B44"' : ''}><div class="ph"></div></div><h3>${l.t}</h3><div class="en">${l.en}</div><p>${l.p}</p><div class="facts">${l.f.map(x => `<span>${x}</span>`).join('')}</div></div>`).join('');
  $('#logoGrid').querySelectorAll('.mark img').forEach(im => { const miss = () => im.parentElement.classList.add('missing'); im.addEventListener('error', miss); if (im.complete && !im.naturalWidth) miss(); });
}

const RENDER = {
  home: () => { renderStats(); renderTweets(); renderHomeAnn(); },
  leaders: renderLeaders, committees: renderCommittees, events: renderEvents, profile: renderProfile, admin: renderAdmin,
  points: renderPoints, chat: renderChat,
};

// ===================== الأحداث =====================
function bind() {
  // التبويبات
  const tab = up => { $('#tabUp').setAttribute('aria-selected', up); $('#tabIn').setAttribute('aria-selected', !up); $('#upForm').hidden = !up; $('#inForm').hidden = up; };
  $('#tabUp').onclick = () => tab(true); $('#tabIn').onclick = () => tab(false);

  // ===== التسجيل على خطوتين: نوع الانضمام ← البيانات =====
  const LEAD_SIGNUP = ['vp', 'leader', 'deputy', 'patrol_leader'];
  const KIND_TXT = { member: '🏕️ عضو', beneficiary: '🤝 مستفيد', lead: '⭐ منصب إداري' };
  const upF = $('#upForm');
  $('#upRole').innerHTML = LEAD_SIGNUP.map(r => `<option value="${r}">${ROLES[r]}</option>`).join('');
  $('#upCom').innerHTML = '<option value="">اختر لجنتك</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const upRole = () => { const k = $('#upKind').value; return k === 'lead' ? $('#upRole').value : k; };
  const syncCom = () => {
    const r = upRole(), no = NO_COMMITTEE.includes(r), g = upF.gender.value || 'm', k = $('#upKind').value;
    $('#upRoleWrap').hidden = k !== 'lead';
    $('#upComWrap').hidden = no; $('#upCom').required = !no;
    const showP = r === 'member' || r === 'beneficiary' || r === 'patrol_leader', keep = $('#upPatrol').value;
    $('#upPatrolWrap').hidden = !showP; $('#upPatrol').required = r === 'patrol_leader';
    $('#upPatrolLbl').textContent = r === 'patrol_leader' ? 'الرهط' : 'الرهط (اختياري)';
    $('#upPatrol').innerHTML = '<option value="">' + (r === 'patrol_leader' ? 'اختر الرهط' : 'بدون رهط') + '</option>' + PATROLS.filter(p => p.g === g).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    if (PATROLS.some(p => p.id === keep && p.g === g)) $('#upPatrol').value = keep;
    $('#upHint').textContent = k === 'lead' ? `طلبك لمنصب «${ROLES[r]}» يروح للإدارة للاعتماد، وبيوصلك إشعار في الصفحة الرئيسية لما يُعتمد.`
      : k === 'beneficiary' ? 'بتدخل المنصة على طول، وتقدر تسجّل في الفعاليات. والرهط اختياري لو حاب تنضم لواحد.' : 'بتدخل المنصة على طول وتظهر في لجنتك، وتبدأ تجمع نقاط.';
    $('#upHint').hidden = false;
  };
  const upStep = (n, kind) => {
    if (kind) { $('#upKind').value = kind; $('#upKindChip').textContent = KIND_TXT[kind]; syncCom(); }
    $('#upStep1').hidden = n !== 1; $('#upStep2').hidden = n !== 2; $('#upErr').textContent = '';
    if (n === 2) setTimeout(() => upF.name.focus(), 30);
  };
  upF.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => upStep(2, b.dataset.kind));
  $('#upBack').onclick = () => upStep(1);
  upF.addEventListener('change', e => { if (e.target.name === 'gender') syncCom(); });
  $('#upRole').onchange = syncCom;

  const showDone = (role, approved) => {
    const f = (upF.gender?.value || me?.gender) === 'f';
    $('#doneI').innerHTML = `<img src="assets/img/wahhaj.webp" alt=""><span>${approved ? '🎉' : '⏳'}</span>`;
    $('#doneT').textContent = approved ? (f ? 'أهلًا فيكِ في نادي الجوالة!' : 'أهلًا فيك في نادي الجوالة!') : 'وصل طلبك للإدارة';
    $('#doneP').innerHTML = approved
      ? (role === 'beneficiary' ? 'حسابك جاهز. تقدر تتصفح الفعاليات وتسجّل حضورك فيها.' : 'حسابك جاهز وصرت ضمن لجنتك. تابع الفعاليات، واجمع نقاطك 💪')
      : `طلبك لمنصب <b>${esc(ROLES[role])}</b> بانتظار اعتماد رئيس النادي أو نوابه. بيطلع لك تنبيه في الصفحة الرئيسية لين يُعتمد.`;
    $('#doneModal').hidden = false; document.body.classList.add('noscroll'); $('#doneGo').focus();
  };
  $('#doneGo').onclick = () => { $('#doneModal').hidden = true; document.body.classList.remove('noscroll'); location.hash = 'home'; route(); };

  upF.onsubmit = e => {
    e.preventDefault(); const f = e.target, err = $('#upErr'); err.textContent = '';
    const kind = $('#upKind').value, role = upRole();
    if (!kind || !SIGNUP_ROLES.includes(role)) return upStep(1);
    if (!GENDERS[f.gender.value]) return err.textContent = 'اختر: طالب أو طالبة';
    const college = getCollege(f); if (!college) return err.textContent = 'اختر كليتك أو اكتب اسمها.';
    if (!NO_COMMITTEE.includes(role) && !f.committee.value) return err.textContent = 'اختر لجنتك.';
    if (role === 'patrol_leader' && !f.patrol.value) return err.textContent = 'اختر الرهط.';
    const profile = { name: f.name.value.trim(), gender: f.gender.value, college, role, committee: NO_COMMITTEE.includes(role) ? '' : f.committee.value, patrol: (role === 'member' || role === 'beneficiary' || role === 'patrol_leader') ? f.patrol.value : '', x: '', linkedin: '', major: f.major.value.trim(), approved: AUTO_APPROVED.includes(role), public: false, createdAt: Date.now() };
    busy($('#upSubmit'), async () => {
      try {
        if (f.dataset.complete) await api.completeProfile(profile);
        else { const r = await api.signUp({ email: f.email.value.trim(), password: f.password.value, profile }); if (r?.existing) { f.reset(); upStep(1); toast('أهلًا بعودتك'); location.hash = 'home'; return; } }
        showDone(role, profile.approved); f.reset(); upStep(1);
      } catch (e2) { err.textContent = errMsg(e2); }
    });
  };
  $('#inForm').onsubmit = e => {
    e.preventDefault(); const f = e.target; $('#inErr').textContent = '';
    busy(f.querySelector('.btn'), async () => {
      try { await api.signIn(f.email.value.trim(), f.password.value); f.reset(); location.hash = 'home'; toast('أهلًا بعودتك'); }
      catch (e2) { $('#inErr').textContent = errMsg(e2); }
    });
  };
  $('#forgot').onclick = async () => {
    const em = $('#inForm').email.value.trim(); if (!em) return $('#inErr').textContent = 'اكتب بريدك أولًا ثم اضغط «نسيت كلمة المرور».';
    try { await api.resetPassword(em); toast('أرسلنا رابط استعادة كلمة المرور إلى بريدك.'); } catch (e2) { $('#inErr').textContent = errMsg(e2); }
  };

  $('#meForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, err = $('#meErr'); err.textContent = '';
    const x = xUrl(f.x.value), li = liUrl(f.linkedin.value);
    if (x === null) return err.textContent = 'اكتب معرّف X بشكل صحيح.'; if (li === null) return err.textContent = 'رابط LinkedIn غير صحيح.';
    const data = { name: f.name.value.trim(), x, linkedin: li, college: getCollege(f), major: f.major.value.trim() };
    busy(f.querySelector('.btn'), async () => { try { await api.updateUser(me.uid, data); toast('تم حفظ بياناتك'); } catch (e2) { err.textContent = errMsg(e2); } });
  };
  $('#completeOut').onclick = async () => { await api.signOut(); location.hash = 'join'; };
  $('#outBtn').onclick = async () => { await api.signOut(); location.hash = 'home'; toast('تم تسجيل الخروج'); };

  // التغريدات والإعلانات
  $('#twForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, url = postUrl(f.url.value);
    if (!url || !statusId(url)) return toast('الصق رابط التغريدة نفسها، مثل https://x.com/jwalah_uqu/status/123…', true);
    busy(f.querySelector('.btn'), async () => { try { await api.addTweet({ url, text: f.text.value.trim().slice(0, 280), by: me.uid }); f.reset(); $('#twAdd').open = false; renderTweets(); toast('تمت إضافة التغريدة'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#annForm').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    busy(f.querySelector('.btn'), async () => { try { await api.addAnnouncement({ committee: 'general', text: f.text.value.trim(), authorUid: me.uid, authorName: me.name }); f.reset(); $('#annAdd').open = false; renderHomeAnn(); toast('تم نشر الإعلان'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeComModal(); closeEv(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-ev-open]')) { e.preventDefault(); showEv(e.target.dataset.evOpen); } });
  document.addEventListener('submit', e => {
    const gf = e.target.closest('[data-give-form]');
    if (gf) {
      e.preventDefault(); const u = comMembers.find(x => x.uid === gf.dataset.giveForm), amount = parseInt(gf.amount.value, 10);
      if (!u) return; if (!amount || Math.abs(amount) > 100) return toast('اكتب عدد نقاط بين 1 و 100 (أو بالسالب للخصم)', true);
      busy(gf.querySelector('.btn'), async () => { try { await api.addPoints({ kind: 'member', uid: u.uid, name: u.name, committee: u.committee || '', amount, reason: gf.reason.value.trim(), by: me.name, byUid: me.uid }); toast(`تم: ${amount > 0 ? '+' : ''}${amount} لـ ${u.name}`); openGive = u.uid; renderCommittees(); } catch (e2) { toast(errMsg(e2), true); } });
      return;
    }
    const f = e.target; if (!f.dataset.com) return; e.preventDefault();
    busy(f.querySelector('.btn'), async () => { try { await api.addAnnouncement({ committee: f.dataset.com, text: f.text.value.trim(), authorUid: me.uid, authorName: me.name }); toast('تم نشر إعلان اللجنة'); renderCommittees(); } catch (e2) { toast(errMsg(e2), true); } });
  });

  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    try {
      if (d.vol) { const r = b.getBoundingClientRect(); b.disabled = true; await api.volunteer(d.vol, d.on === '1'); if (d.on === '1') evBurst(r.left + r.width / 2, r.top); renderEvents(); toast(d.on === '1' ? 'شكرًا لتطوّعك 🙌' : 'تم إلغاء التطوّع'); }
      else if (d.go) { const r = b.getBoundingClientRect(); b.disabled = true; await api.attend(d.go, d.on === '1'); if (d.on === '1') evBurst(r.left + r.width / 2, r.top); renderEvents(); toast(d.on === '1' ? 'تم تسجيل حضورك 🙌 نشوفك هناك!' : 'تم إلغاء التسجيل'); }
      else if (d.delEv) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deleteEvent(d.delEv); closeEv(); renderEvents(); toast('تم الحذف'); }
      else if (b.id === 'resetPts') {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '⚠️ متأكد؟ اضغط مرة ثانية للتصفير'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'تصفير كل النقاط'; }, 5000); return; }
        b.disabled = true; const n = await api.resetPoints(); api.clearCache?.(); b.dataset.sure = ''; b.textContent = 'تصفير كل النقاط'; b.disabled = false; toast(`تم تصفير النقاط (انحذف ${n} قيد)`);
      }
      else if (d.delPt) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deletePoints(d.delPt); openGive = b.closest('[data-give-panel]')?.dataset.givePanel || null; if (current === 'committees') renderCommittees(); else renderPoints(); toast('تم حذف القيد'); }
      else if (d.delChat) { b.disabled = true; await api.deleteChat(d.delChat); }
      else if (d.delTw) { b.disabled = true; await api.deleteTweet(d.delTw); renderTweets(); toast('تم الحذف'); }
      else if (d.delAnn) { b.disabled = true; await api.deleteAnnouncement(d.delAnn); RENDER[current]?.(); toast('تم الحذف'); }
      else if (d.approve) { const u = allCache.find(x => x.uid === d.approve); const full = seatsFull(u, u.role, u.committee); if (full) return toast(full, true); b.disabled = true; await api.updateUser(d.approve, { approved: true, public: LEAD.includes(u.role) }); toast('تم اعتماد ' + u.name); renderAdmin(); }
      else if (d.demote) { b.disabled = true; await api.updateUser(d.demote, { approved: true, role: 'member', public: false }); toast('تم اعتماده كعضو'); renderAdmin(); }
      else if (d.reject) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deleteUser(d.reject); toast('تم الحذف'); renderAdmin(); }
      else if (d.save) {
        const box = b.closest('.mitem'), role = box.querySelector('[data-f=role]').value, committee = box.querySelector('[data-f=committee]').value, patrol = box.querySelector('[data-f=patrol]').value;
        const u = allCache.find(x => x.uid === d.save);
        const full = seatsFull(u, role, committee, patrol); if (full && (role !== u.role || committee !== u.committee || patrol !== (u.patrol || ''))) return toast(full, true);
        if (!NO_COMMITTEE.includes(role) && !committee) return toast('اختر اللجنة', true);
        if (role === 'patrol_leader' && !patrol) return toast('قائد الرهط لازم يكون له رهط', true);
        b.disabled = true; await api.updateUser(d.save, { role, committee: NO_COMMITTEE.includes(role) ? '' : committee, patrol, public: LEAD.includes(role) }); toast('تم حفظ تعديل ' + u.name); openMem = null; renderAdmin();
      }
    } catch (e2) { b.disabled = false; toast(errMsg(e2), true); }
  });

  $('#search').oninput = paintAll;
  $('#fCom').innerHTML = '<option value="">كل اللجان</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="_none">بدون لجنة</option><option value="_ben">المستفيدون</option>';
  $('#fCom').onchange = paintAll; $('#fG').onchange = paintAll;
  $('#adTabs').onclick = e => { const t = e.target.closest('[data-at]'); if (t) adShow(t.dataset.at); };
  $('#allBox').onclick = e => { const m = e.target.closest('[data-mem]'); if (m) { openMem = openMem === m.dataset.mem ? null : m.dataset.mem; paintAll(); } };
  $('#recBox').onchange = e => { if (e.target.matches('[data-rec]')) setRecorder(e.target); };
  document.addEventListener('click', e => {
    const t = e.target.closest('.gtabs button'); if (t) { const pg = t.closest('.gtabs').dataset.page; gState[pg] = t.dataset.g; RENDER[pg](); return; }
    const o = e.target.closest('[data-open]');
    if (o) { if (!me?.approved) { location.hash = 'join'; return; } openCom = o.dataset.open; openPat = null; comG = me?.gender || 'm'; renderCommittees(); return; }
    if (e.target.closest('#comModalX') || e.target.id === 'comModal') { closeComModal(); return; }
    if (e.target.closest('#evModalX') || e.target.id === 'evModal') { closeEv(); return; }
    const ef = e.target.closest('[data-evf]'); if (ef) { evFilter = ef.dataset.evf; renderEvents(); return; }
    const et = e.target.closest('[data-evtab]'); if (et) { evTab = et.dataset.evtab; document.querySelectorAll('[data-evtab]').forEach(x => x.setAttribute('aria-selected', x === et)); document.querySelectorAll('[data-evp]').forEach(p => p.hidden = p.dataset.evp !== evTab); return; }
    const ic = e.target.closest('[data-ics]'); if (ic) { const ev = evView?.list.find(x => x.id === ic.dataset.ics); if (ev) { evIcs(ev); toast('📅 افتح الملف وينضاف للتقويم مع تذكير قبلها بساعتين'); } return; }
    const eo = e.target.closest('[data-ev-open]'); if (eo && (!e.target.closest('button,a') || e.target.closest('button') === eo)) { evTab = 'info'; showEv(eo.dataset.evOpen); return; }
    const gb = e.target.closest('[data-give]');
    if (gb) { const pn = document.querySelector(`[data-give-panel="${CSS.escape(gb.dataset.give)}"]`); if (pn) { pn.hidden = !pn.hidden; gb.setAttribute('aria-expanded', !pn.hidden); if (!pn.hidden) pn.querySelector('[name=reason]').focus(); } return; }
    const cg = e.target.closest('[data-cg]'); if (cg) { comG = cg.dataset.cg; renderCommittees(); }
    const cq = e.target.closest('[data-cq-clear]'); if (cq) { comQ = ''; $('#comQ').value = ''; paintComSearch(); return; }
    const ct = e.target.closest('[data-ctab]'); if (ct) { comTab = ct.dataset.ctab; renderCommittees(); return; }
    const pt = e.target.closest('[data-pat]'); if (pt) { if (!me?.approved) { location.hash = 'join'; return; } openPat = pt.dataset.pat; openCom = null; renderCommittees(); return; }
  });
  document.querySelectorAll('.colSel').forEach(sel => {
    sel.innerHTML = '<option value="">اختر الكلية</option>' + COLLEGES.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="__other">أخرى (اكتب اسمها)</option>';
    sel.onchange = () => { const o = sel.closest('form').querySelector('.colOther'); o.hidden = sel.value !== '__other'; o.querySelector('input').required = sel.value === '__other'; };
  });
  const comOpts = '<option value="">—</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('#evCom').innerHTML = comOpts;
  $('#evRoles').innerHTML = COMMITTEES.map(c => `<label>${esc(c.name)}<input name="role_${c.id}" maxlength="200" placeholder="مثال: التنظيم والاستقبال"></label>`).join('');
  $('#evForm').needVol.onchange = e => { $('#volWrap').hidden = !e.target.checked; $('#evForm').volNeeded.required = e.target.checked; };
  $('#evForm').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    const needVol = f.needVol.checked, volNeeded = needVol ? parseInt(f.volNeeded.value, 10) || 0 : 0;
    if (needVol && (volNeeded < 1 || volNeeded > 500)) return toast('اكتب عدد المتطوعين المطلوب (من 1 إلى 500)', true);
    const comRoles = {}; COMMITTEES.forEach(c => { const v = (f['role_' + c.id]?.value || '').trim(); if (v) comRoles[c.id] = v.slice(0, 200); });
    const ev = { title: f.title.value.trim(), date: f.date.value, time: f.time.value.trim(), place: f.place.value.trim(), audience: f.audience.value, committee: f.committee.value, desc: f.desc.value.trim(), by: me.uid, needVol, volNeeded, comRoles };
    busy(f.querySelector('.btn'), async () => { try { await api.addEvent(ev); f.reset(); $('#evAdd').open = false; renderEvents(); toast('تمت إضافة الفعالية'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#chatForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, text = f.text.value.trim(); if (!text) return;
    busy(f.querySelector('.btn'), async () => { try { await api.sendChat({ uid: me.uid, name: me.name, role: me.role, gender: me.gender || 'm', text: text.slice(0, 500) }); f.reset(); $('#chatBox').scrollTop = $('#chatBox').scrollHeight; } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#chatForm').text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
  $('#twNext').onclick = () => { twHold(10000); twGo(twIdx + 1); };
  $('#twPrev').onclick = () => { twHold(10000); twGo(twIdx - 1); };
  $('#twTrack').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') twGo(twIdx + 1); if (e.key === 'ArrowRight') twGo(twIdx - 1); });
  const tw = $('#twTrack');
  tw.addEventListener('pointerdown', () => twHold(10000));
  tw.addEventListener('touchstart', () => twHold(10000), { passive: true });
  // لو حرّك أحد التغريدات بيده، النقاط تتبع التغريدة الظاهرة
  let twScrollT; tw.addEventListener('scroll', () => { clearTimeout(twScrollT); twScrollT = setTimeout(() => {
    const kids = [...tw.children]; if (!kids.length) return;
    const mid = tw.getBoundingClientRect().left + tw.clientWidth / 2;
    let best = 0, bd = 1e9; kids.forEach((k, i) => { const r = k.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
    twIdx = best; [...$('#twDots').children].forEach((d, k) => d.classList.toggle('on', k === twIdx));
  }, 120); });
  addEventListener('hashchange', route);
}


// ===================== وهّاج: المرشد الكشفي =====================
// مساعد داخل المنصة يرد من بيانات المنصة ومن معلومات كشفية جاهزة (بدون خادم ولا تكلفة)
const W = (() => {
  const LAW = ['صادق', 'مخلص', 'نافع', 'صديق للجميع', 'مقتصد', 'مبتسم', 'رفيق بالحيوان ومحافظ على الطبيعة', 'مهذب', 'مطيع', 'نظيف في فكره وقوله وعمله ومظهره'];
  const FIELDS = ['التربية الدينية', 'التربية الوطنية', 'التربية الكشفية', 'التربية الاجتماعية والبيئية', 'التربية العقلية والأنشطة العلمية', 'التربية الصحية', 'التربية الرياضية'];
  const TIPS = [
    'الكشاف يبتسم في كل الظروف، وابتسامتك أول خدمة تقدمها للي حولك 😊',
    'شعارنا «كن مستعدًا»: جهّز شنطتك قبل أي معسكر بيوم، مو بساعة 🎒',
    'كل فعالية تحضرها أو تتطوع فيها ممكن تزيد نقاطك 🏆',
    'العقدة المربعة أول عقدة يتعلمها الكشاف، وتنفع لربط حبلين بنفس السماكة 🪢',
    'اترك المكان أنظف مما كان، هذي من أساسيات حياة الخلاء 🌿',
    'الكشاف رفيق بالحيوان ومحافظ على الطبيعة، وهذا بند من القانون الكشفي 🦅',
    'التحية الكشفية بثلاث أصابع، تذكّرنا ببنود الوعد الكشفي ✋',
    'العمل بروح الفريق أسرع طريق للإنجاز. تعرّف على أعضاء لجنتك 🤝',
  ];
  const QUIZ = [
    { q: 'مين مؤسس الحركة الكشفية؟', a: ['روبرت بادن باول', 'توماس إديسون', 'جيمس كوك'], c: 0, e: 'روبرت بادن باول أسس الحركة الكشفية بعد مخيم جزيرة براونسي في بريطانيا.' },
    { q: 'في أي سنة بدأت الحركة الكشفية؟', a: ['1907م', '1857م', '1950م'], c: 0, e: 'بدأت سنة 1907م بأول مخيم كشفي تجريبي في جزيرة براونسي.' },
    { q: 'وين أُقيم أول مخيم كشفي؟', a: ['جزيرة براونسي', 'جبال الألب', 'صحراء سيناء'], c: 0, e: 'أقامه بادن باول في جزيرة براونسي ببريطانيا سنة 1907م.' },
    { q: 'وش اسم الكتاب اللي ألّفه بادن باول عن الكشفية؟', a: ['الكشفية للفتيان', 'فن الحرب', 'حياة الخلاء'], c: 0, e: 'كتاب «الكشفية للفتيان» صدر سنة 1908م وانتشرت بعده الحركة في العالم.' },
    { q: 'متى نحتفل بذكرى ميلاد بادن باول؟', a: ['22 فبراير', '1 يناير', '10 أكتوبر'], c: 0, e: 'وُلد بادن باول في 22 فبراير، ويحتفل فيه الكشافة كل سنة.' },
    { q: 'وش هو شعار الكشافة؟', a: ['اعمل بصمت', 'كن مستعدًا', 'العلم نور'], c: 1, e: 'شعار الكشافة «كن مستعدًا»، يعني يكون الكشاف جاهز دائمًا للخدمة.' },
    { q: 'كم عدد بنود القانون الكشفي؟', a: ['7 بنود', '10 بنود', '12 بند'], c: 1, e: 'القانون الكشفي 10 بنود، أولها «الكشاف صادق».' },
    { q: 'وش أول بند في القانون الكشفي؟', a: ['الكشاف مهذب', 'الكشاف صادق', 'الكشاف مقتصد'], c: 1, e: 'أول بند: الكشاف صادق.' },
    { q: 'وش من هذي من بنود القانون الكشفي؟', a: ['الكشاف مبتسم', 'الكشاف سريع', 'الكشاف مشهور'], c: 0, e: 'من بنود القانون: الكشاف مبتسم، وصادق، ومخلص، ونافع.' },
    { q: 'كم عدد المجالات الكشفية؟', a: ['5 مجالات', '7 مجالات', '9 مجالات'], c: 1, e: 'المجالات الكشفية سبعة، منها الدينية والوطنية والرياضية.' },
    { q: 'بأي يد يصافح الكشافة بعضهم في نادينا؟', a: ['اليمنى', 'اليسرى', 'الاثنتين'], c: 0, e: 'نصافح باليد اليمنى.' },
    { q: 'التحية الكشفية تكون بكم إصبع؟', a: ['إصبعين', 'ثلاث أصابع', 'خمس أصابع'], c: 1, e: 'التحية الكشفية بثلاث أصابع، تذكّر ببنود الوعد الكشفي.' },
    { q: 'وش رمز الحركة الكشفية العالمي؟', a: ['زهرة الزنبق', 'النجمة', 'النخلة'], c: 0, e: 'زهرة الزنبق رمز الكشافة في العالم، وتعني الإشارة للاتجاه الصحيح مثل سهم البوصلة.' },
    { q: 'وش تسمى المرحلة الكشفية لطلاب الجامعة؟', a: ['الأشبال', 'الكشافة', 'الجوالة'], c: 2, e: 'الجوالة هي المرحلة الكشفية للشباب الجامعي، وهي مرحلتنا في النادي 🦅' },
    { q: 'وش تسمى المجموعة الصغيرة من الكشافة اللي لها قائد؟', a: ['اللجنة', 'الرهط', 'الفريق الأول'], c: 1, e: 'الرهط مجموعة صغيرة لها قائد، وفي منصتنا تقدر تنضم لرهط.' },
    { q: 'أي عقدة تستخدم لربط حبلين بنفس السماكة؟', a: ['العقدة المربعة', 'عقدة الأنشوطة', 'عقدة الثمانية'], c: 0, e: 'العقدة المربعة أول عقدة يتعلمها الكشاف، وتربط حبلين متساويين.' },
    { q: 'وش الأداة اللي يعرف فيها الكشاف الاتجاهات؟', a: ['البوصلة', 'الترمومتر', 'الميزان'], c: 0, e: 'البوصلة إبرتها تشير للشمال المغناطيسي، ومنها نعرف باقي الاتجاهات.' },
    { q: 'من وين تشرق الشمس؟', a: ['الغرب', 'الشرق', 'الشمال'], c: 1, e: 'الشمس تشرق من الشرق وتغرب في الغرب، وهذي أسهل طريقة تعرف فيها الاتجاه بدون بوصلة.' },
    { q: 'وش القاعدة الكشفية لما تطلع من مكان المخيم؟', a: ['اتركه مثل ما هو', 'اتركه أنظف مما كان', 'خلّ غيرك ينظفه'], c: 1, e: 'الكشاف يترك المكان أنظف مما كان، ويحافظ على الطبيعة.' },
    // سؤال لكل مجال من المجالات الكشفية السبعة
    { f: 1, q: '🕌 المجال الديني: في الوعد الكشفي، الكشاف يبذل جهده أولًا في القيام بواجبه نحو:', a: ['الله', 'النادي', 'نفسه'], c: 0, e: 'الوعد يبدأ بالواجب نحو الله، ثم الملك والوطن، ثم مساعدة الناس.' },
    { f: 2, q: '🇸🇦 المجال الوطني: متى اليوم الوطني للمملكة العربية السعودية؟', a: ['23 سبتمبر', '22 فبراير', '11 مارس'], c: 0, e: 'اليوم الوطني 23 سبتمبر، ذكرى توحيد المملكة على يد الملك عبدالعزيز سنة 1932م.' },
    { f: 3, q: '⭐ المجال الكشفي: في الليل، أي نجم يدلّك على اتجاه الشمال؟', a: ['النجم القطبي', 'نجم سهيل', 'كوكب الزهرة'], c: 0, e: 'النجم القطبي ثابت تقريبًا فوق الشمال، والكشاف يستدل فيه بالليل.' },
    { f: 4, q: '🌿 المجال الاجتماعي والبيئي: وش معنى «إعادة التدوير»؟', a: ['رمي المخلفات في البحر', 'استخدام المخلفات لصنع منتجات جديدة', 'حرق النفايات'], c: 1, e: 'إعادة التدوير تقلل النفايات وتحافظ على البيئة، والكشاف قدوة فيها.' },
    { f: 5, q: '🔬 المجال العقلي والعلمي: النار عشان تشتعل تحتاج وقود وحرارة و:', a: ['أكسجين', 'ماء', 'رمل'], c: 0, e: 'هذا «مثلث النار»، ولو شلت أي ضلع منه تنطفي النار، وهذا أساس إطفائها بأمان.' },
    { f: 6, q: '⛑️ المجال الصحي: وش أول شي تسويه مع جرح ينزف؟', a: ['تغسله بالماء الحار', 'تضغط عليه بقطعة قماش نظيفة', 'تتركه مكشوف'], c: 1, e: 'الضغط المباشر بقطعة نظيفة يوقف النزيف، وإذا ما وقف تطلب المساعدة الطبية.' },
    { f: 7, q: '🏃 المجال الرياضي: وش أهم شي قبل مشي طويل أو هايكنق؟', a: ['الإحماء وشرب الماء', 'الأكل الكثير', 'النوم مباشرة'], c: 0, e: 'الإحماء يجهّز العضلات ويقلل الإصابات، وشرب الماء يحميك من الجفاف.' },
    { q: 'حسب الوعد الكشفي، الكشاف يساعد الناس في:', a: ['المناسبات فقط', 'جميع الظروف', 'المخيمات فقط'], c: 1, e: 'الوعد: «وأن أساعد الناس في جميع الظروف».' },
    { q: 'أكمل بند القانون: الكشاف نظيف في فكره وقوله وعمله و…', a: ['مظهره', 'نومه', 'ماله'], c: 0, e: 'الكشاف نظيف في فكره وقوله وعمله ومظهره.' },
    { q: 'أكمل بند القانون: الكشاف رفيق بـ…', a: ['الحيوان', 'السيارات', 'الأجهزة'], c: 0, e: 'الكشاف رفيق بالحيوان ومحافظ على الطبيعة.' },
    { q: 'وش تسمى القطع اللي تثبّت حبال الخيمة في الأرض؟', a: ['الأوتاد', 'العواميد', 'الأقفال'], c: 0, e: 'الأوتاد تنغرس في الأرض وتشد حبال الخيمة عشان تثبت مع الريح.' },
    { q: 'قبل ما تشعل نار في المخيم، وش لازم تجهّز جنبها؟', a: ['ماء أو رمل للإطفاء', 'بنزين احتياط', 'ولا شي'], c: 0, e: 'السلامة أول: جهّز ماء أو رمل، وأشعل النار بعيد عن الخيام والأشجار.' },
    { q: 'لو ضعت في البر، وش التصرف الصحيح؟', a: ['تمشي بسرعة بأي اتجاه', 'تبقى مكانك وتطلب المساعدة', 'تنام لين الصبح'], c: 1, e: 'البقاء في مكانك يسهّل على الفريق يلقاك، واستخدم أي وسيلة تنبيه.' },
    { q: 'رقم الهلال الأحمر (الإسعاف) في السعودية؟', a: ['997', '998', '993'], c: 0, e: '997 للإسعاف، و998 للدفاع المدني، و911 الرقم الموحد للطوارئ في مناطق كثيرة.' },
    { q: 'رقم الدفاع المدني في السعودية؟', a: ['997', '998', '999'], c: 1, e: '998 للدفاع المدني، يعني للحرائق والإنقاذ.' },
    { q: 'مين مؤسس المملكة العربية السعودية؟', a: ['الملك عبدالعزيز', 'الملك فيصل', 'الملك خالد'], c: 0, e: 'الملك عبدالعزيز آل سعود وحّد المملكة وأعلن قيامها سنة 1932م.' },
    { q: 'متى يوم التأسيس السعودي؟', a: ['22 فبراير', '23 سبتمبر', '1 محرم'], c: 0, e: 'يوم التأسيس 22 فبراير، ذكرى تأسيس الدولة السعودية الأولى، وبالصدفة نفس يوم ميلاد بادن باول 😄' },
    { q: 'جامعة أم القرى في أي مدينة؟', a: ['المدينة المنورة', 'مكة المكرمة', 'جدة'], c: 1, e: 'جامعة أم القرى في مكة المكرمة، وفيها نادي الجوالة 💚' },
    { q: 'وش اسم تميمة نادي الجوالة؟', a: ['وهّاج', 'برق', 'نسيم'], c: 0, e: 'أنا وهّاج! 🦅 تشرفت فيك.' },
    { q: 'وهّاج، تميمة النادي، وش نوعه؟', a: ['نسر', 'صقر', 'بومة'], c: 1, e: 'صقر 🦅 عيني حادّة وجناحي قوي.' },
    { q: 'مبادرة «رسل السلام» تابعة لـ:', a: ['الحركة الكشفية العالمية', 'الأمم المتحدة للرياضة', 'اتحاد الجامعات'], c: 0, e: 'رسل السلام مبادرة كشفية عالمية تشجع الكشافة على خدمة مجتمعاتهم ونشر السلام.' },
  ];
  let open = false, quiz = null, busyT = null, greeted = false, lastQ = null, chal = null;
  const best = () => { try { return +localStorage.getItem('w-best') || 0; } catch (e) { return 0; } };
  const el = id => document.getElementById(id);
  const n = s => normAr(s).replace(/[؟?!.,،]/g, ' ');
  const has = (t, ...ws) => ws.some(w => t.includes(normAr(w)));
  const first = () => (me?.name || '').trim().split(/\s+/)[0] || '';
  const go = (page, label) => `<button type="button" class="w-act" data-wgo="${page}">${label}</button>`;
  const chips = list => `<div class="w-chips">${list.map(c => `<button type="button" class="w-chip" data-wq="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  const MAIN = ['كم نقاطي؟', 'وش الفعاليات الجاية؟', 'وش مهام لجنتي؟', 'تحدي الخمسة 🏆', 'تحدّني بسؤال كشفي', 'سؤال عن المجالات'];

  function add(html, who = 'w') {
    const box = el('wMsgs'); if (!box) return;
    const d = document.createElement('div'); d.className = 'w-m ' + who;
    d.innerHTML = who === 'w' ? `<img src="assets/img/wahhaj-head.webp" alt="" class="w-av"><div class="w-b">${html}</div>` : `<div class="w-b">${esc(html)}</div>`;
    box.appendChild(d); box.scrollTop = box.scrollHeight;
  }
  function say(html) {
    // "يكتب..." قصيرة عشان يحس إنه يرد
    const box = el('wMsgs'); const t = document.createElement('div'); t.className = 'w-m w typing';
    t.innerHTML = '<img src="assets/img/wahhaj-head.webp" alt="" class="w-av"><div class="w-b"><i></i><i></i><i></i></div>';
    box.appendChild(t); box.scrollTop = box.scrollHeight;
    clearTimeout(busyT); busyT = setTimeout(() => { t.remove(); add(html); }, 420 + Math.min(600, html.length * 2));
  }

  async function answer(raw) {
    const t = n(raw);
    if (quiz) { const i = quiz.a.findIndex(x => n(x) === t); if (i >= 0) return quizAnswer(i); }
    if (!t) return;
    // تحية وشكر
    if (has(t, 'شكرا', 'يعطيك العافيه', 'تسلم', 'مشكور')) return say(`العفو${first() ? ' يا ' + esc(first()) : ''}! الكشاف في خدمة الجميع 🦅${chips(['تحدّني بسؤال كشفي', 'نصيحة اليوم'])}`);
    if (has(t, 'من انت', 'مين انت', 'وش انت', 'عرفني بنفسك', 'تعرف بنفسك') || t === 'وهاج') return say(`أنا <b>وهّاج</b> 🦅، صقر نادي الجوالة وتميمته. عيني حادّة وجناحي قوي، وشعاري «كن مستعدًا». أساعدك تعرف نقاطك، والفعاليات، وطريقة استخدام المنصة، وأعلّمك عن الكشافة.${chips(MAIN.slice(0, 4))}`);
    if (has(t, 'السلام', 'سلام', 'هلا', 'مرحبا', 'اهلين', 'هاي', 'صباح', 'مساء')) return say(`${has(t, 'السلام') ? 'وعليكم السلام ورحمة الله' : 'هلا والله'}${first() ? ' يا ' + esc(first()) : ''} 👋 وش أقدر أساعدك فيه؟${chips(MAIN)}`);
    if (has(t, 'تحدي الخمسه', 'تحدي 5', 'خمس اسئله', 'تحدي كامل', 'مسابقه كامله')) return startChal();
    if (has(t, 'مهام', 'مهامي', 'مهمتي', 'المطلوب مني', 'وش علي')) return myTasks();
    // نقاطي وترتيبي
    if (has(t, 'نقاطي', 'كم نقطه', 'كم نقطة', 'ترتيبي', 'رصيدي', 'مركزي')) return myPoints();
    if (has(t, 'المتصدر', 'الاول', 'الأول', 'توب', 'الصداره', 'افضل عضو', 'مين الاعلى')) return topList();
    // الفعاليات والتطوع
    if (has(t, 'تطوع', 'متطوع')) return say(`طريقة التطوع سهلة 🙋:<br>١. افتح صفحة «الفعاليات».<br>٢. اضغط على الفعالية عشان تنفتح تفاصيلها.<br>٣. إذا كانت تحتاج متطوعين، بتلقى زر «أتطوّع»، وتشوف كم باقي من المقاعد.<br>والتطوع ممكن يزيد نقاطك 💪${go('events', 'افتح الفعاليات')}`);
    if (has(t, 'فعاليه', 'فعاليات', 'فعالية', 'الجاي', 'القادمه', 'نشاط', 'انشطه', 'معسكر')) return events();
    // النقاط وطريقة احتسابها
    if (has(t, 'كيف النقاط', 'تنحسب', 'احتساب', 'مين يسجل', 'تسجيل النقاط', 'كيف اجمع', 'كيف ازيد', 'اكسب نقاط', 'النقاط')) return say(`النقاط تجيك على مشاركتك: حضور الفعاليات، والتطوع، والتنظيم، والمهام 🏆<br><br><b>مين يسجّلها؟</b><br>• الرئيس ونوابه، ورؤساء لجنة التقنية والموارد البشرية ونوابهم: لكل الأعضاء.<br>• مسجّلو اللجان: كل واحد للجنته ونفس جنسه.<br>• قائد الرهط: لأعضاء رهطه.<br>وما أحد يقدر يسجّل لنفسه ✋${go('points', 'افتح لوحة الشرف')}`);
    // العضوية
    if (has(t, 'مستفيد', 'الفرق بين', 'نوع العضويه', 'عضويه', 'اسجل في المنصه', 'كيف اسجل', 'تسجيل')) return say(`فيه ثلاث أنواع للانضمام:<br>🏕️ <b>عضو</b>: تنضم للجنة وتجمع نقاط، وتدخل على طول.<br>🤝 <b>مستفيد</b>: تحضر الفعاليات وتجمع نقاط بدون لجنة، وتقدر تنضم لرهط.<br>⭐ <b>منصب إداري</b>: نائب رئيس، رئيس لجنة أو نائبه، قائد رهط، ويحتاج اعتماد الإدارة.${me ? '' : go('join', 'سجّل الحين')}`);
    if (has(t, 'رهط', 'ارهط', 'الرهط')) return say(`الأرهط فرق جانبية بجانب اللجان ⛺، لكل رهط قائد يقدر يسجّل نقاط أعضائه. ينضم لها الأعضاء والمستفيدون، ولها ترتيب خاص في لوحة الشرف.${me?.patrol ? `<br>وأنت في <b>${esc(pname(me.patrol))}</b> 💚` : ''}${go('committees', 'شوف الأرهط')}`);
    if (has(t, 'لجان', 'لجنه', 'لجنتي', 'اللجنة')) return say(`لجان النادي الخمس:<br>${COMMITTEES.map(c => '• ' + esc(c.name)).join('<br>')}${me?.committee ? `<br><br>وأنت في <b>${esc(cname(me.committee))}</b> 💚` : ''}${go('committees', 'افتح صفحة اللجان')}`);
    // ثقافة كشفية
    if (has(t, 'وعد')) return say(`<b>الوعد الكشفي</b> ✋<br>«أعد أن أبذل غاية جهدي في أن أقوم بما يجب عليّ نحو الله، ثم الملك والوطن، وأن أساعد الناس في جميع الظروف، وأن أعمل بقانون الكشافة.»${chips(['القانون الكشفي', 'المجالات الكشفية'])}`);
    if (has(t, 'قانون')) return say(`<b>القانون الكشفي</b> 📜<br>${LAW.map((x, i) => `${ar(i + 1)}. الكشاف ${esc(x)}`).join('<br>')}${chips(['الوعد الكشفي', 'تحدّني بسؤال كشفي'])}`);
    if (has(t, 'مجال') && has(t, 'سؤال', 'تحدي', 'اختبر')) return startQuiz(true);
    if (has(t, 'مجالات', 'مجال')) return say(`<b>المجالات الكشفية السبعة</b> 🧭<br>${FIELDS.map((x, i) => `${ar(i + 1)}. ${esc(x)}`).join('<br>')}${chips(['سؤال عن المجالات'])}`);
    if (has(t, 'بادن', 'مؤسس', 'اسس الكشافه', 'تاريخ الكشافه')) return say(`<b>روبرت بادن باول</b> 🎖️ مؤسس الحركة الكشفية. وُلد في لندن سنة 1857م، وأقام أول مخيم كشفي تجريبي في جزيرة براونسي سنة 1907م، وبعدها ألّف كتاب «الكشفية للفتيان». ونحتفل بذكرى ميلاده في 22 فبراير.${go('about', 'اقرأ أكثر في «من نحن»')}`);
    if (has(t, 'شعار الكشافه', 'كن مستعد', 'شعارنا', 'شعارك')) return say('شعار الكشافة <b>«كن مستعدًا»</b> 💪، يعني تكون جاهز في أي وقت تخدم فيه دينك ووطنك والناس.');
    if (has(t, 'تعريف', 'وش الكشافه', 'ما هي الكشافه', 'وش الكشفيه', 'الحركه الكشفيه', 'الجواله')) return say(`<b>الحركة الكشفية</b> حركة تربوية تطوعية غير سياسية، تهدف لتنمية الفرد دينيًا ووطنيًا وجسديًا وعقليًا واجتماعيًا، من خلال التعلّم بالممارسة والعمل الجماعي وخدمة المجتمع وحياة الخلاء 🏕️<br>و<b>الجوالة</b> هي المرحلة الكشفية للشباب الجامعي.${go('about', 'من نحن')}`);
    if (has(t, 'سؤال', 'تحدي', 'تحداني', 'تحدني', 'اختبرني', 'مسابقه', 'لغز')) return startQuiz();
    if (has(t, 'نصيحه', 'نصيحة', 'معلومه', 'فائده')) return say(`💡 ${TIPS[Math.floor(Math.random() * TIPS.length)]}${chips(['نصيحة ثانية', 'تحدّني بسؤال كشفي'])}`);
    // المنصة
    if (has(t, 'ليلي', 'نهاري', 'الوضع', 'دارك', 'الثيم')) return say('تقدر تبدّل بين الوضع الليلي 🌙 والنهاري ☀️ من الزر الدائري اللي في الشريط العلوي، والمنصة تحفظ اختيارك.');
    if (has(t, 'تواصل', 'حساب النادي', 'تويتر', 'اكس', 'انستا', 'تيك توك')) return say('حساب النادي في إكس وتيك توك: <b dir="ltr">@jwalah_uqu</b> 📲 تابعونا عشان يوصلكم كل جديد.');
    if (has(t, 'بحث', 'ابحث', 'الاقي عضو', 'وين فلان')) return say(`في صفحة «اللجان» فيه خانة بحث 🔎 تكتب فيها اسم أي عضو أو مستفيد، ويطلع لك لجنته ورهطه ونقاطه.${go('committees', 'افتح البحث')}`);
    if (has(t, 'حسابي', 'بياناتي', 'اغير اسمي', 'كلمه المرور', 'احذف حسابي')) return say(`بياناتك تعدّلها من صفحة «حسابي» 👤${me ? go('profile', 'افتح حسابي') : go('join', 'سجّل دخولك')}`);
    return say(`ما فهمت عليك تمامًا 🦅 جرّب واحد من هذي:${chips(MAIN)}`);
  }

  // مهام لجنتي في الفعاليات الجاية (من نظام مهام الفعاليات)
  async function myTasks() {
    if (!me?.approved) return say(`المهام لأعضاء النادي 📋${me ? '' : go('join', 'سجّل دخولك')}`);
    if (!me.committee) return say('ما عندك لجنة، فما عليك مهام لجان 😊 تقدر تتطوع في الفعاليات من صفحة الفعاليات.' + go('events', 'الفعاليات'));
    const today = new Date().toISOString().slice(0, 10);
    const all = await (typeof TK !== 'undefined' ? TK.all() : Promise.resolve([])).catch(() => []);
    const ts = all.filter(x => x.committee === me.committee && !x.done && (x.edate || '') >= today).sort((a, b) => (a.due || '').localeCompare(b.due || '')).slice(0, 6);
    if (!ts.length) return say(`ما على <b>${esc(cname(me.committee))}</b> مهام مفتوحة الحين ✅ ارتاح شوي 😄${go('events', 'الفعاليات')}`);
    const left = d => { const n = Math.round((new Date(d + 'T00:00') - new Date(today + 'T00:00')) / 864e5); return n < 0 ? `<b style="color:#c0392b">متأخرة ${ar(-n)} يوم</b>` : n === 0 ? '<b style="color:#c0392b">اليوم!</b>' : n === 1 ? 'بكرة' : `باقي ${ar(n)} أيام`; };
    say(`📋 مهام <b>${esc(cname(me.committee))}</b> المفتوحة:<br>${ts.map(x => `<button type="button" class="w-ev" data-wev="${esc(x.eid)}"><b>${esc(x.title)}</b><small>${esc(x.etitle || '')}${x.due ? ' · ⏰ ' + left(x.due) : ''}</small></button>`).join('')}<small class="muted">اضغط على المهمة تفتح الفعالية.</small>`);
  }
  async function myPoints() {
    if (!me) return say(`سجّل دخولك أول، وبعدها أقولك نقاطك وترتيبك 😉${go('join', 'سجّل دخولك')}`);
    if (!me.approved) return say('طلبك للحين بانتظار اعتماد الإدارة ⏳، وأول ما يُعتمد تشوف نقاطك.');
    const [users, pts] = await Promise.all([api.users().catch(() => []), api.points().catch(() => [])]);
    const ranked = users.filter(u => u.approved).map(u => ({ u, p: memberPoints(pts, u.uid) })).filter(x => x.p > 0).sort((a, b) => b.p - a.p);
    const i = ranked.findIndex(x => x.u.uid === me.uid), mine = memberPoints(pts, me.uid);
    const last = pts.filter(p => p.uid === me.uid).sort((a, b) => b.createdAt - a.createdAt)[0];
    let msg = `عندك <b class="w-big">${ar(mine)} ن</b> ${mine > 0 ? '🏆' : ''}<br>`;
    if (i === 0) msg += 'وأنت <b>الأول في النادي</b> 👑 حافظ على الصدارة!';
    else if (i > 0) msg += `ترتيبك <b>#${ar(i + 1)}</b> من ${ar(ranked.length)}، وباقي لك <b>${ar(ranked[i - 1].p - mine + 1)} ن</b> وتتجاوز اللي قدامك 💪`;
    else msg += 'لسا ما عندك نقاط. احضر الفعاليات وتطوّع وبتبدأ تجمع 🌱';
    if (last) msg += `<br><small class="muted">آخر نقاط: ${last.amount > 0 ? '+' : ''}${ar(last.amount)} — ${esc(last.reason)}</small>`;
    say(msg + go('points', 'افتح لوحة الشرف'));
  }
  async function topList() {
    if (!me?.approved) return say(`لوحة الشرف لأعضاء النادي 🏆${me ? '' : go('join', 'سجّل دخولك')}`);
    const [users, pts] = await Promise.all([api.users().catch(() => []), api.points().catch(() => [])]);
    const r = users.filter(u => u.approved).map(u => ({ u, p: memberPoints(pts, u.uid) })).filter(x => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 3);
    if (!r.length) return say('ما فيه نقاط للحين، يمكن تكون أنت أول واحد 😉');
    say(`أبطال النادي الحين 👑<br>${r.map((x, i) => `${MEDALS[i]} ${esc(x.u.name)} — <b>${ar(x.p)} ن</b>`).join('<br>')}${go('points', 'لوحة الشرف كاملة')}`);
  }
  async function events() {
    const today = new Date().toISOString().slice(0, 10);
    const evs = (await api.events().catch(() => [])).filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
    if (!evs.length) return say(`ما فيه فعاليات قادمة الحين 🏕️ تابع صفحة الفعاليات، وأول ما تنزل فعالية بتشوفها هناك.${go('events', 'صفحة الفعاليات')}`);
    const dn = Math.round((new Date(evs[0].date + 'T00:00') - new Date(today + 'T00:00')) / 864e5);
    say(`الفعاليات الجاية 📅<br><small class="muted">${dn === 0 ? 'أقربها <b>اليوم</b>! 🔥' : dn === 1 ? 'أقربها <b>بكرة</b>!' : `باقي <b>${ar(dn)} أيام</b> على أقرب فعالية ⏳`}</small><br>${evs.map(e => { const d = new Date(e.date + 'T00:00'); const v = (e.volunteers || []).length; return `<button type="button" class="w-ev" data-wev="${esc(e.id)}"><b>${esc(e.title)}</b><small>${d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}${e.time ? ' · ' + esc(e.time) : ''}${e.place ? ' · ' + esc(e.place) : ''}${e.needVol && e.volNeeded ? ` · 🙋 ${ar(v)}/${ar(e.volNeeded)}` : ''}</small></button>`; }).join('')}<small class="muted">اضغط على الفعالية تشوف تفاصيلها وتسجّل.</small>`);
  }
  // تحدي الخمسة: 5 أسئلة ورا بعض، وبالنهاية نتيجتك وأفضل نتيجة لك
  function startChal() {
    const pool = QUIZ.slice().sort(() => Math.random() - .5).slice(0, 5);
    chal = { qs: pool, i: 0, score: 0 };
    say(`🏆 <b>تحدي الخمسة</b> بدأ! 5 أسئلة كشفية ورا بعض.${best() ? `<br><small class="muted">أفضل نتيجة لك: ${ar(best())} من 5</small>` : ''}`);
    setTimeout(chalNext, 900);
  }
  function chalNext() {
    const q = chal.qs[chal.i]; quiz = q; lastQ = q;
    say(`<span class="w-step">سؤال ${ar(chal.i + 1)} من 5</span><br>${esc(q.q)}<div class="w-chips q">${q.a.map((a, i) => `<button type="button" class="w-chip" data-wa="${i}">${esc(a)}</button>`).join('')}</div>`);
  }
  function chalEnd() {
    const s = chal.score, b = best(), nb = s > b; chal = null;
    try { if (nb) localStorage.setItem('w-best', s); } catch (e) {}
    const r = s === 5 ? ['🥇', 'صقر ذهبي! علامة كاملة'] : s >= 3 ? ['🥈', 'جوّال متمكن، قربت من الكمال'] : s >= 1 ? ['🥉', 'بداية حلوة، تدرّب وارجع'] : ['🌱', 'ولا يهمك، كل كشاف بدأ من هنا'];
    say(`<div class="w-score"><span>${r[0]}</span><b>${ar(s)} من 5</b><small>${r[1]}</small></div>${nb && s ? '🎉 <b>رقم قياسي جديد لك!</b>' : b ? `أفضل نتيجة لك: ${ar(Math.max(b, s))} من 5` : ''}${chips(['تحدي الخمسة مرة ثانية', 'نصيحة اليوم'])}`);
  }
  function startQuiz(onlyFields) {
    const pool = onlyFields ? QUIZ.filter(x => x.f) : QUIZ;
    let q; do { q = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && q === lastQ); lastQ = q; quiz = q;
    say(`🧠 <b>سؤال كشفي:</b><br>${esc(q.q)}<div class="w-chips q">${q.a.map((a, i) => `<button type="button" class="w-chip" data-wa="${i}">${esc(a)}</button>`).join('')}</div>`);
  }
  function quizAnswer(i) {
    const q = quiz; if (!q) return; quiz = null;
    document.querySelectorAll('#wMsgs [data-wa]').forEach(b => { b.disabled = true; if (+b.dataset.wa === q.c) b.classList.add('ok'); else if (+b.dataset.wa === i) b.classList.add('no'); });
    add(q.a[i], 'u');
    if (chal) {
      if (i === q.c) chal.score++;
      chal.i++;
      say(`${i === q.c ? '✅ صح!' : `❌ الصحيح: <b>${esc(q.a[q.c])}</b>`} <small class="muted">${esc(q.e)}</small>`);
      setTimeout(chal.i >= 5 ? chalEnd : chalNext, 1500);
      return;
    }
    say(`${i === q.c ? '✅ <b>صح عليك!</b> عين صقر 🦅' : `❌ قريب! الجواب الصحيح: <b>${esc(q.a[q.c])}</b>`}<br>${esc(q.e)}${chips(q.f ? ['سؤال مجال ثاني', 'سؤال ثاني'] : ['سؤال ثاني', 'سؤال عن المجالات'])}`);
  }

  function toggle(v = !open) {
    open = v; const p = el('wPanel'); p.hidden = !open; el('wFab').setAttribute('aria-expanded', open); el('wTease')?.remove();
    if (open) {
      if (!greeted) { greeted = true; const h = new Date().getHours(); add(`${h < 12 ? 'صباح الخير' : 'مساء الخير'}${first() ? ' يا <b>' + esc(first()) + '</b>' : ''} 👋<br>أنا <b>وهّاج</b>، صقر نادي الجوالة 🦅 اسألني عن نقاطك، أو الفعاليات، أو أي شي كشفي.${chips(MAIN)}`); }
      setTimeout(() => el('wIn')?.focus(), 60);
    }
  }
  function send(text) { text = (text || '').trim(); if (!text) return; add(text, 'u'); answer(text); }

  function mount() {
    const root = document.createElement('div'); root.id = 'wahhaj';
    root.innerHTML = `
      <div class="w-panel" id="wPanel" hidden role="dialog" aria-label="وهّاج المرشد الكشفي">
        <div class="w-head"><img src="assets/img/wahhaj-head.webp" alt=""><div><b>وهّاج</b><small><i></i> المرشد الكشفي</small></div><button type="button" class="w-x" id="wX" aria-label="إغلاق">×</button></div>
        <div class="w-msgs" id="wMsgs" aria-live="polite"></div>
        <form class="w-form" id="wForm"><input id="wIn" placeholder="اسأل وهّاج…" autocomplete="off" maxlength="200" aria-label="اكتب سؤالك"><button aria-label="إرسال">${svgI('<path d="M20 4 3 11l7 2 2 7 8-16Z"/>')}</button></form>
      </div>
      <button type="button" class="w-fab" id="wFab" aria-expanded="false" aria-controls="wPanel" aria-label="افتح وهّاج المرشد الكشفي"><img src="assets/img/wahhaj-head.webp" alt=""></button>`;
    document.body.appendChild(root);
    el('wFab').onclick = () => toggle();
    el('wX').onclick = () => toggle(false);
    el('wForm').onsubmit = e => { e.preventDefault(); const i = el('wIn'); send(i.value); i.value = ''; };
    root.addEventListener('click', e => {
      const q = e.target.closest('[data-wq]'); if (q) return send(q.dataset.wq);
      const a = e.target.closest('[data-wa]'); if (a && !a.disabled) return quizAnswer(+a.dataset.wa);
      const g = e.target.closest('[data-wgo]'); if (g) { location.hash = g.dataset.wgo; if (innerWidth < 640) toggle(false); return; }
      const v = e.target.closest('[data-wev]'); if (v) { openEv = v.dataset.wev; if (innerWidth < 640) toggle(false); if (current === 'events') renderEvents(); else location.hash = 'events'; }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) toggle(false); });
    // فقاعة ترحيب مرة وحدة في الجلسة
    try { if (!sessionStorage.getItem('w-tease')) { sessionStorage.setItem('w-tease', '1'); setTimeout(() => { if (open) return; const b = document.createElement('button'); b.type = 'button'; b.id = 'wTease'; b.className = 'w-tease'; b.innerHTML = 'هلا! أنا <b>وهّاج</b> 🦅 اسألني'; b.onclick = () => toggle(true); root.appendChild(b); setTimeout(() => b.remove(), 9000); }, 2500); } } catch (e) {}
  }
  const tip = () => TIPS[Math.floor(Date.now() / 864e5) % TIPS.length];
  return { mount, toggle, ask: t => { toggle(true); setTimeout(() => send(t), 200); }, tip };
})();

// ===================== التشغيل =====================
(async () => {
  renderAboutOnce(); bind(); W.mount();
  $('#wTip').textContent = W.tip();
  document.addEventListener('click', e => { if (e.target.closest('[data-wopen]')) W.toggle(true); const k = e.target.closest('[data-wask]'); if (k) W.ask(k.dataset.wask); });
  const cfg = window.FIREBASE_CONFIG;
  if (cfg && cfg.apiKey) {
    try { api = withCache(await FirebaseBackend(cfg)); console.info('[jwalah] متصل بـ Firebase:', cfg.projectId); }
    catch (e) { console.error('[jwalah] فشل تحميل Firebase', e); toast('تعذّر الاتصال بالخادم، تأكد من الإنترنت وحدّث الصفحة', true); return; }
  } else { api = withCache(DemoBackend()); console.warn('[jwalah] وضع تجريبي: firebase-config.js فاضي أو غير موجود'); }
  let first = true;
  api.onAuth(u => { me = u; paintNav(); if (first) { first = false; route(); } else route(); });
})();

// زر الوضع الليلي/النهاري
(function () {
  const root = document.documentElement, meta = document.querySelector('meta[name=theme-color]');
  const paint = () => { const d = root.dataset.theme === 'dark'; if (meta) meta.content = d ? '#03252F' : '#FFFFFF'; const b = document.getElementById('themeBtn'); if (b) { b.setAttribute('aria-pressed', d); b.title = d ? 'الوضع النهاري' : 'الوضع الليلي'; } };
  paint();
  document.getElementById('themeBtn')?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('jw-theme', root.dataset.theme); } catch (e) {}
    paint();
    if (typeof renderTweets === 'function' && document.getElementById('twTrack')) renderTweets().catch?.(() => {});
  });
})();

// البحث في صفحة اللجان: يتحدث مع كل حرف، وزر / يركّز على البحث
document.addEventListener('input', e => { if (e.target.id === 'comQ') { comQ = e.target.value; paintComSearch(); } });
document.addEventListener('keydown', e => {
  if (e.key === '/' && current === 'committees' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && $('#comQ') && $('#comModal').hidden) { e.preventDefault(); $('#comQ').focus(); }
  if (e.key === 'Escape' && e.target.id === 'comQ' && e.target.value) { e.stopPropagation(); comQ = ''; e.target.value = ''; paintComSearch(); }
});
}
