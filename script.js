/* ===== البيانات والتخزين ===== */
const KEY = 'smartStudent';
const defaults = { name: 'طالبنا', theme: 'dark', subjects: [], tasks: [], exams: [], notes: [], events: [] };
let state = { ...defaults };
try { state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* بيانات تالفة */ }

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const $ = id => document.getElementById(id);
// حماية من إدخال أكواد HTML
const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ===== تعريف الأقسام وحقول النماذج ===== */
const PAGES = {
  home: '🏠 الرئيسية', subjects: '📚 المواد', tasks: '✅ المهام والمشاريع', exams: '📝 الاختبارات',
  notes: '📒 الملخصات', calendar: '📅 التقويم', pomodoro: '⏱️ مؤقت المذاكرة',
  stats: '📊 الإحصائيات', settings: '⚙️ الإعدادات'
};
// كل حقل: [المفتاح، العنوان، النوع، إلزامي]
const TYPES = {
  subjects: { label: 'مادة', fields: [['title', 'اسم المادة', 'text', true], ['teacher', 'اسم المدرّس', 'text']] },
  tasks: { label: 'مهمة', fields: [['title', 'عنوان المهمة أو المشروع', 'text', true], ['subject', 'المادة', 'subject'], ['priority', 'الأولوية', 'priority', true], ['date', 'الموعد النهائي', 'date', true]] },
  exams: { label: 'اختبار', fields: [['title', 'عنوان الاختبار', 'text', true], ['subject', 'المادة', 'subject', true], ['date', 'التاريخ والوقت', 'datetime-local', true]] },
  notes: { label: 'ملخص', fields: [['title', 'العنوان', 'text', true], ['subject', 'المادة', 'subject', true], ['body', 'نص الملخص', 'textarea', true]] },
  events: { label: 'موعد', fields: [['title', 'عنوان الموعد', 'text', true], ['date', 'التاريخ والوقت', 'datetime-local', true]] }
};
const PRIORITY = { high: 'عالية', mid: 'متوسطة', low: 'منخفضة' };

let page = 'home';
let editing = null;           // العنصر الجاري إضافته أو تعديله
let month = new Date();       // الشهر المعروض في التقويم
let selectedDay = dayKey(new Date());

/* ===== دوال مساعدة ===== */
function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const toDate = s => new Date(s.length === 10 ? s + 'T23:59' : s);
const formatDate = s => toDate(s).toLocaleString('ar', s.length === 10 ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' });
const subjectName = id => state.subjects.find(s => s.id === id)?.title || 'بدون مادة';

function timeLeft(date) {
  const ms = toDate(date) - new Date();
  if (ms < 0) return 'انتهى الموعد';
  const mins = Math.floor(ms / 60000);
  return `متبقٍ: ${Math.floor(mins / 1440)} يوم و${Math.floor(mins / 60) % 24} ساعة و${mins % 60} دقيقة`;
}
function progress() {
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.done).length;
  return { total, done, left: total - done, percent: total ? Math.round(done / total * 100) : 0 };
}

/* ===== بناء البطاقات ===== */
function itemCard(type, item) {
  let info = '';
  if (type === 'subjects') info = `<p class="muted">${esc(item.teacher)}</p>`;
  else if (item.subject !== undefined) info = `<p class="muted">📚 ${esc(subjectName(item.subject))}</p>`;
  if (item.priority) info += `<span class="tag ${item.priority}">${PRIORITY[item.priority]}</span>`;
  if (item.date) info += `<p>📅 ${formatDate(item.date)}</p>`;
  if (type === 'exams') info += `<p class="tag">⏳ ${timeLeft(item.date)}</p>`;
  if (item.body) info += `<p class="note">${esc(item.body)}</p>`;
  const data = `data-type="${type}" data-id="${item.id}"`;
  const check = type === 'tasks' ? `<button class="btn" data-action="toggle" ${data}>${item.done ? '↩️ تراجع' : '✔️ إكمال'}</button>` : '';
  return `<article class="card ${item.done ? 'done' : ''}"><h3>${esc(item.title)}</h3>${info}
    <div class="row">${check}<button class="btn ghost" data-action="edit" ${data}>✏️ تعديل</button>
    <button class="btn ghost" data-action="delete" ${data}>🗑️ حذف</button></div></article>`;
}
const cards = (type, list) => list.length
  ? `<div class="grid">${list.map(i => itemCard(type, i)).join('')}</div>`
  : '<p class="card muted">لا توجد عناصر بعد.</p>';
const addButton = type => `<button class="btn" data-action="add" data-type="${type}">＋ إضافة ${TYPES[type].label}</button>`;
const statCards = list => `<div class="grid">${list.map(([label, value]) => `<div class="card stat">${label}<b>${value}</b></div>`).join('')}</div>`;
const ring = p => `<div class="ring" style="--p:${p}"><span>${p}%</span></div>`;

/* ===== محتوى الأقسام ===== */
const VIEWS = {
  home() {
    const p = progress();
    const upcoming = ['tasks', 'exams', 'events']
      .flatMap(type => state[type].filter(i => !i.done && toDate(i.date) >= new Date()).map(i => ({ type, ...i })))
      .sort((a, b) => toDate(a.date) - toDate(b.date)).slice(0, 4);
    return `<section class="hero"><h1>أهلاً ${esc(state.name)} 👋</h1><p>خطوة صغيرة اليوم تقرّبك من هدفك.</p></section>
      ${statCards([['📚 المواد', state.subjects.length], ['✅ المهام', p.total], ['📝 الاختبارات', state.exams.length], ['📅 المواعيد', state.events.length]])}
      <div class="grid"><div class="card"><h2>نسبة الإنجاز</h2>${ring(p.percent)}</div>
      <div class="card"><h2>اختصارات سريعة</h2><div class="row">${['subjects', 'tasks', 'notes', 'events'].map(addButton).join('')}</div></div></div>
      <h2>القادم قريباً</h2>
      <div class="grid">${upcoming.map(i => itemCard(i.type, i)).join('') || '<p class="card muted">لا توجد مواعيد قادمة.</p>'}</div>`;
  },
  calendar() {
    const y = month.getFullYear(), m = month.getMonth();
    const all = ['tasks', 'exams', 'events'].flatMap(type => state[type].map(i => ({ type, ...i })));
    let cells = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map(d => `<small>${d}</small>`).join('');
    cells += '<span></span>'.repeat(new Date(y, m, 1).getDay());
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
      const key = dayKey(new Date(y, m, d));
      const count = all.filter(i => i.date.startsWith(key)).length;
      cells += `<button data-action="day" data-day="${key}" class="${key === dayKey(new Date()) ? 'today' : ''} ${key === selectedDay ? 'selected' : ''}">${d}<small>${count ? '● ' + count : ''}</small></button>`;
    }
    const items = all.filter(i => i.date.startsWith(selectedDay));
    return `<div class="head"><h1>التقويم</h1>${addButton('events')}</div>
      <div class="head"><button class="btn ghost" data-action="month" data-step="-1">السابق</button>
      <h2>${month.toLocaleDateString('ar', { month: 'long', year: 'numeric' })}</h2>
      <button class="btn ghost" data-action="month" data-step="1">التالي</button></div>
      <div class="calendar">${cells}</div><h2>عناصر ${formatDate(selectedDay)}</h2>
      <div class="grid">${items.map(i => itemCard(i.type, i)).join('') || '<p class="card muted">لا يوجد شيء في هذا اليوم.</p>'}</div>
      <h2>كل المواعيد</h2>${cards('events', state.events)}`;
  },
  pomodoro() {
    return `<div class="card timer"><h1>${timer.isBreak ? '☕ استراحة' : '📖 وقت المذاكرة'}</h1><br>
      <div class="ring" id="timerRing"><span id="clock"></span></div>
      <div class="row"><button class="btn" data-action="start">${timer.left < timer.total() && !timer.id ? 'استئناف' : 'بدء'}</button>
      <button class="btn ghost" data-action="pause">إيقاف</button>
      <button class="btn ghost" data-action="reset">إعادة ضبط</button>
      <button class="btn ghost" data-action="mode">${timer.isBreak ? 'المذاكرة (25)' : 'الاستراحة (5)'}</button></div></div>`;
  },
  stats() {
    const p = progress();
    const bars = state.subjects.map(s => {
      const list = state.tasks.filter(t => t.subject === s.id);
      const percent = list.length ? Math.round(list.filter(t => t.done).length / list.length * 100) : 0;
      return `<p>${esc(s.title)}: ${percent}%</p><div class="bar"><i style="width:${percent}%"></i></div>`;
    }).join('');
    return `<h1>الإحصائيات</h1><br>${statCards([['كل المهام', p.total], ['المكتملة', p.done], ['المتبقية', p.left], ['الملخصات', state.notes.length]])}
      <div class="grid"><div class="card">${ring(p.percent)}</div>
      <div class="card"><h2>الإنجاز حسب المادة</h2>${bars || '<p class="muted">أضف مواد أولاً.</p>'}</div></div>`;
  },
  settings() {
    return `<div class="card"><h2>الإعدادات</h2>
      <label>اسم الطالب<input id="nameInput" maxlength="40" value="${esc(state.name)}"></label>
      <div class="row"><button class="btn" data-action="saveName">حفظ الاسم</button>
      <button class="btn ghost" data-action="theme">تغيير المظهر</button></div></div>`;
  }
};

/* ===== العرض والبحث ===== */
function searchResults(query) {
  return '<h1>نتائج البحث</h1><br>' + ['subjects', 'tasks', 'notes'].map(type => {
    const found = state[type].filter(i => `${i.title} ${i.body || ''} ${i.teacher || ''}`.toLowerCase().includes(query));
    return `<h2>${PAGES[type]}</h2>${cards(type, found)}`;
  }).join('');
}
function render() {
  document.documentElement.dataset.theme = state.theme;
  $('nav').innerHTML = Object.entries(PAGES).map(([id, label]) =>
    `<button class="${id === page ? 'active' : ''}" data-action="go" data-page="${id}">${label}</button>`).join('');
  const query = $('search').value.trim().toLowerCase();
  if (query) $('view').innerHTML = searchResults(query);
  else if (VIEWS[page]) $('view').innerHTML = VIEWS[page]();
  else $('view').innerHTML = `<div class="head"><h1>${PAGES[page]}</h1>${addButton(page)}</div>${cards(page, state[page])}`;
  updateClock();
}

/* ===== نافذة الإضافة والتعديل ===== */
function openForm(type, id) {
  const item = state[type].find(i => i.id === id) || {};
  editing = { type, id };
  $('formTitle').textContent = `${id ? 'تعديل' : 'إضافة'} ${TYPES[type].label}`;
  $('error').textContent = '';
  $('fields').innerHTML = TYPES[type].fields.map(([key, label, kind]) => {
    const value = esc(item[key]);
    let input = `<input name="${key}" type="${kind}" value="${value}" maxlength="100">`;
    if (kind === 'textarea') input = `<textarea name="${key}" rows="6">${value}</textarea>`;
    if (kind === 'subject' || kind === 'priority') {
      const options = kind === 'priority' ? Object.entries(PRIORITY) : [['', 'اختر المادة'], ...state.subjects.map(s => [s.id, s.title])];
      input = `<select name="${key}">${options.map(([v, t]) => `<option value="${v}" ${v === item[key] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    }
    return `<label>${label}${input}</label>`;
  }).join('');
  $('modal').showModal();
}
$('form').addEventListener('submit', event => {
  event.preventDefault();
  const { type, id } = editing;
  const data = Object.fromEntries(new FormData(event.target));
  // التحقق من صحة البيانات
  for (const [key, label, , required] of TYPES[type].fields) {
    data[key] = data[key].trim();
    if (required && !data[key]) {
      $('error').textContent = key === 'subject' && !state.subjects.length ? 'أضف مادة دراسية أولاً.' : `حقل «${label}» مطلوب.`;
      return;
    }
  }
  if (id) Object.assign(state[type].find(i => i.id === id), data);
  else state[type].push({ id: Date.now().toString(), ...data });
  save();
  $('modal').close();
  render();
});

/* ===== مؤقت بومودورو ===== */
const timer = { isBreak: false, left: 1500, id: null, end: 0, total() { return this.isBreak ? 300 : 1500; } };

function updateClock() {
  if (!$('clock')) return;
  const min = String(Math.floor(timer.left / 60)).padStart(2, '0');
  const sec = String(timer.left % 60).padStart(2, '0');
  $('clock').textContent = `${min}:${sec}`;
  $('timerRing').style.setProperty('--p', 100 - timer.left / timer.total() * 100);
}
function pauseTimer() {
  clearInterval(timer.id);
  timer.id = null;
}
function resetTimer() {
  pauseTimer();
  timer.left = timer.total();
}
function startTimer() {
  if (timer.id) return;
  timer.end = Date.now() + timer.left * 1000;
  timer.id = setInterval(() => {
    timer.left = Math.max(0, Math.round((timer.end - Date.now()) / 1000));
    updateClock();
    if (timer.left === 0) {
      alert(timer.isBreak ? 'انتهت الاستراحة، لنعد للمذاكرة!' : 'أحسنت! حان وقت الاستراحة.');
      timer.isBreak = !timer.isBreak;
      resetTimer();
      render();
    }
  }, 500);
}

/* ===== معالجة جميع الأزرار ===== */
const ACTIONS = {
  go: d => { page = d.page; $('search').value = ''; $('sidebar').classList.remove('open'); },
  add: d => openForm(d.type),
  edit: d => openForm(d.type, d.id),
  close: () => $('modal').close(),
  delete: d => {
    if (!confirm('هل أنت متأكد من الحذف؟')) return;
    state[d.type] = state[d.type].filter(i => i.id !== d.id);
  },
  toggle: d => { const task = state.tasks.find(t => t.id === d.id); task.done = !task.done; },
  theme: () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; },
  saveName: () => {
    const name = $('nameInput').value.trim();
    if (name.length < 2) return alert('اكتب اسماً من حرفين على الأقل.');
    state.name = name;
    alert('تم حفظ الاسم.');
  },
  day: d => { selectedDay = d.day; },
  month: d => { month = new Date(month.getFullYear(), month.getMonth() + Number(d.step), 1); },
  start: () => startTimer(),
  pause: () => pauseTimer(),
  reset: () => resetTimer(),
  mode: () => { timer.isBreak = !timer.isBreak; resetTimer(); }
};
document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  ACTIONS[button.dataset.action](button.dataset);
  save();
  render();
});
$('search').addEventListener('input', render);
$('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));

render();
// تحديث الوقت المتبقي للاختبارات كل دقيقة
setInterval(() => { if (page === 'exams' && !$('modal').open) render(); }, 60000);

