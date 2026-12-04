// =========================================================================
// 1. FIREBASE BULUTLI BAZA SOZLAMALARI (TAYYOR ULANGAN)
// =========================================================================
const FIREBASE_CONFIG = {
  authDomain: "ahatjonov-243ba.firebaseapp.com",
  databaseURL: "https://ahatjonov-243ba-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "ahatjonov-243ba",
  storageBucket: "ahatjonov-243ba.firebasestorage.app"
};

// YAGONA ADMIN MA'LUMOTLARI
const ADMIN_CREDENTIALS = {
  username: 'ahatjonov',
  password: 'jamshid11.J',
  firstName: 'Jamshidbek',
  lastName: 'Ahatjonov',
  faculty: 'Matematika',
  group: 'MAT-CU-25'
};

let rtdb = null;
let isFirebaseConnected = false;

function initFirebase() {
  try {
    if (typeof firebase !== 'undefined' && FIREBASE_CONFIG.databaseURL) {
      if (!firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      rtdb = firebase.database();

      // Ulanish holatini kuzatish
      rtdb.ref('.info/connected').on('value', (snap) => {
        isFirebaseConnected = snap.val() === true;
        updateCloudBadge();
      });

      // Bulutdagi barcha o'zgarishlarni jonli tinglash
      rtdb.ref('uniglass_shared').on('value', (snapshot) => {
        const cloudData = snapshot.val();
        if (cloudData) {
          db.users = cloudData.users ? Object.values(cloudData.users) : [];
          db.schedules = cloudData.schedules ? Object.values(cloudData.schedules) : [];
          db.news = cloudData.news ? Object.values(cloudData.news) : [];

          if (cloudData.subjects) {
            db.subjects = Object.values(cloudData.subjects).map((sub) => ({
              ...sub,
              pdfs: sub.pdfs ? Object.values(sub.pdfs) : []
            }));
          } else {
            db.subjects = [];
          }

          saveDbLocally();
          if (currentUser) refreshAllViews();
        } else {
          // Baza birinchi marta ochilganda boshlang'ich ma'lumotlarni bulutga yozish
          syncLocalToCloud();
        }
      });
    }
  } catch (err) {
    console.warn('Firebase ulanmadi, lokal rejim ishlamoqda:', err);
  }
}

function updateCloudBadge() {
  const badge = document.getElementById('cloud-status');
  if (!badge) return;
  if (isFirebaseConnected) {
    badge.textContent = '● Bulut';
    badge.className = 'sync-pill sync-online';
  } else {
    badge.textContent = '● Offline';
    badge.className = 'sync-pill sync-offline';
  }
}

function syncLocalToCloud() {
  if (!rtdb) return;
  const usersObj = {};
  db.users.forEach((u) => { usersObj[u.id] = u; });

  const schedulesObj = {};
  db.schedules.forEach((s) => { schedulesObj[s.id] = s; });

  const newsObj = {};
  db.news.forEach((n) => { newsObj[n.id] = n; });

  const subjectsObj = {};
  db.subjects.forEach((sub) => {
    const pdfsObj = {};
    (sub.pdfs || []).forEach((p) => { pdfsObj[p.id] = p; });
    subjectsObj[sub.id] = { ...sub, pdfs: pdfsObj };
  });

  rtdb.ref('uniglass_shared').set({
    users: usersObj,
    schedules: schedulesObj,
    subjects: subjectsObj,
    news: newsObj
  });
}

function syncLocalToCloudNow() {
  if (!rtdb) {
    alert("Bulutli baza ulanmagan! Internetni tekshiring.");
    return;
  }
  syncLocalToCloud();
  alert("Barcha ma'lumotlar bulutli bazaga muvaffaqiyatli yuklandi!");
}

// =========================================================================
// 2. OFFLINE ISHLAYDIGAN HAQIQIY PDF GENERATOR
// =========================================================================
function generateSamplePdfDataUri(title, subtitle, paragraphs) {
  const cleanText = (str) =>
    str
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\(/g, '[')
      .replace(/\)/g, ']');

  const lines = [
    `BT /F1 18 Tf 50 770 Td (${cleanText(title)}) Tj ET`,
    `BT /F1 12 Tf 50 745 Td (${cleanText(subtitle)}) Tj ET`,
    `BT /F1 11 Tf 50 715 Td (------------------------------------------------------------) Tj ET`
  ];

  let y = 690;
  paragraphs.forEach((p) => {
    lines.push(`BT /F1 11 Tf 50 ${y} Td (${cleanText(p)}) Tj ET`);
    y -= 22;
  });

  const streamContent = lines.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return 'data:application/pdf;base64,' + btoa(pdf);
}

// BOSHLANG'ICH UNIVERSITET BAZASI
function getDefaultDatabase() {
  return {
    users: [],
    schedules: [
      {
        id: 'sch-1',
        day: 'Dushanba',
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Matematik analiz',
        type: "Ma'ruza",
        room: '201-auditoriya',
        teacher: 'prof. M. Olimov',
        group: 'Barcha'
      },
      {
        id: 'sch-2',
        day: 'Dushanba',
        startTime: '10:00',
        endTime: '11:20',
        subject: 'Topologiya va metrik fazolar',
        type: 'Amaliyot',
        room: '305-xona',
        teacher: 'dots. Rajabboy ustoz',
        group: 'MAT-CU-25'
      },
      {
        id: 'sch-3',
        day: 'Seshanba',
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Differensial tenglamalar',
        type: "Ma'ruza",
        room: '104-auditoriya',
        teacher: 'dots. A. Karimov',
        group: 'Barcha'
      },
      {
        id: 'sch-4',
        day: 'Chorshanba',
        startTime: '11:30',
        endTime: '12:50',
        subject: 'Chiziqli algebra va geometriya',
        type: 'Seminar',
        room: '212-xona',
        teacher: 'katta o‘qit. S. Tursunov',
        group: 'Barcha'
      },
      {
        id: 'sch-5',
        day: 'Payshanba',
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Ehtimollar nazariyasi',
        type: "Ma'ruza",
        room: '302-auditoriya',
        teacher: 'prof. N. Yusupov',
        group: 'Barcha'
      },
      {
        id: 'sch-6',
        day: 'Juma',
        startTime: '10:00',
        endTime: '11:20',
        subject: 'Dasturlash va algoritmlar',
        type: 'Laboratoriya',
        room: '401-kompyuter xonasi',
        teacher: 'o‘qit. D. Raximov',
        group: 'Barcha'
      },
      {
        id: 'sch-7',
        day: 'Shanba',
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Falsafa va mantiq',
        type: 'Seminar',
        room: '108-xona',
        teacher: 'dots. G. Sobirova',
        group: 'Barcha'
      }
    ],
    subjects: [
      {
        id: 'sub-1',
        code: 'MAT-201',
        name: 'Topologiya va metrik fazolar',
        credits: 6,
        teacher: 'dots. Rajabboy ustoz',
        pdfs: [
          {
            id: 'pdf-101',
            title: "1-Ma'ruza: Metrik va topologik fazolar",
            desc: 'Ochiq va yopiq to‘plamlar, kompaktlik ta’riflari',
            dataUrl: generateSamplePdfDataUri(
              '1-Maruza: Metrik va Topologik Fazolar',
              'Fan: Topologiya | Guruh: MAT-CU-25',
              [
                '1. Metrik fazo tushunchasi va uchburchak tengsizligi.',
                '2. Ochiq sharlar va topologik fazo aksiomalari.',
                '3. Kompakt toplamlarga oid asosiy teoremalar.',
                '4. Mustaqil ishlash uchun 32 ta amaliy masala.'
              ]
            )
          }
        ]
      },
      {
        id: 'sub-2',
        code: 'MAT-202',
        name: 'Matematik analiz (Qatorlar nazariyasi)',
        credits: 6,
        teacher: 'prof. M. Olimov',
        pdfs: [
          {
            id: 'pdf-201',
            title: 'Sonli qatorlar yaqinlashish alomatlari',
            desc: 'Dalamber, Koshi, Raabe va Gauss alomatlari',
            dataUrl: generateSamplePdfDataUri(
              'Sonli Qatorlar Yaqinlashish Alomatlari',
              'Matematik analiz | Maruza matni',
              [
                '1. Musbat hadli qatorlar uchun taqqoslash alomatlari.',
                '2. Dalamber va Koshi integral alomatlari.',
                '3. Raabe va Gauss yuqori tartibli yaqinlashish alomatlari.'
              ]
            )
          }
        ]
      }
    ],
    news: [
      {
        id: 'news-1',
        title: 'UniGlass bulutli tizimi ishga tushdi',
        body: 'Endi admin tomonidan qo‘shilgan barcha dars jadvallari va PDF ma’ruzalar barcha talabalarda avtomatik yangilanadi.',
        date: 'Bugun, 09:00'
      }
    ]
  };
}

let db = JSON.parse(localStorage.getItem('uniglass_db_v2')) || getDefaultDatabase();
let currentUser = JSON.parse(localStorage.getItem('uniglass_user_v2')) || null;
let selectedDay = getTodayUzbekName();
let activeSubjectId = null;

function saveDbLocally() {
  localStorage.setItem('uniglass_db_v2', JSON.stringify(db));
}

function getTodayUzbekName() {
  const days = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const today = days[new Date().getDay()];
  return today === 'Yakshanba' ? 'Dushanba' : today;
}

// =========================================================================
// 3. KIRISH VA RO'YXATDAN O'TISH
// =========================================================================
function switchAuthTab(tab) {
  const alertBox = document.getElementById('auth-alert');
  alertBox.classList.add('hidden');

  if (tab === 'login') {
    document.getElementById('tab-login').classList.add('active');
    document.getElementById('tab-register').classList.remove('active');
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('register-form').classList.add('hidden');
  } else {
    document.getElementById('tab-register').classList.add('active');
    document.getElementById('tab-login').classList.remove('active');
    document.getElementById('register-form').classList.remove('hidden');
    document.getElementById('login-form').classList.add('hidden');
  }
}

function showAuthError(msg) {
  const box = document.getElementById('auth-alert');
  box.textContent = msg;
  box.classList.remove('hidden');
}

function togglePassVisibility(inputId) {
  const el = document.getElementById(inputId);
  el.type = el.type === 'password' ? 'text' : 'password';
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
    currentUser = { ...ADMIN_CREDENTIALS, isAdmin: true };
    localStorage.setItem('uniglass_user_v2', JSON.stringify(currentUser));
    initApp();
    return;
  }

  let foundUser = db.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase() && u.password === password
  );

  // Yangi telefonda kirganda bulutdan ham tekshirish
  if (!foundUser && rtdb) {
    try {
      const snap = await rtdb.ref('uniglass_shared/users').once('value');
      const cloudUsers = snap.val() ? Object.values(snap.val()) : [];
      db.users = cloudUsers;
      saveDbLocally();
      foundUser = cloudUsers.find(
        (u) => u.username.toLowerCase() === username.toLowerCase() && u.password === password
      );
    } catch (_) {}
  }

  if (!foundUser) {
    showAuthError("Login yoki parol noto'g'ri! Yangi bo'lsangiz ro'yxatdan o'ting.");
    return;
  }

  currentUser = { ...foundUser, isAdmin: false };
  localStorage.setItem('uniglass_user_v2', JSON.stringify(currentUser));
  initApp();
}

function handleRegister(e) {
  e.preventDefault();
  const firstName = document.getElementById('reg-firstname').value.trim();
  const lastName = document.getElementById('reg-lastname').value.trim();
  const faculty = document.getElementById('reg-faculty').value.trim();
  const group = document.getElementById('reg-group').value.trim().toUpperCase();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;

  if (password !== confirm) {
    showAuthError('Parol va tasdiqlash paroli bir xil emas! Qayta tekshiring.');
    return;
  }

  if (
    username.toLowerCase() === ADMIN_CREDENTIALS.username.toLowerCase() ||
    db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())
  ) {
    showAuthError('Bu login band! Iltimos, boshqa login tanlang.');
    return;
  }

  const newUser = {
    id: 'usr-' + Date.now(),
    firstName,
    lastName,
    faculty,
    group,
    username,
    password,
    studentCode: 'ID: 2026-' + Math.floor(1000 + Math.random() * 9000)
  };

  db.users.push(newUser);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/users/${newUser.id}`).set(newUser);
  }

  currentUser = { ...newUser, isAdmin: false };
  localStorage.setItem('uniglass_user_v2', JSON.stringify(currentUser));
  initApp();
}

function handleLogout() {
  currentUser = null;
  localStorage.removeItem('uniglass_user_v2');
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('login-password').value = '';
}

// =========================================================================
// 4. ASOSIY ILOVA VA REAL-TIME YANGILANISH
// =========================================================================
function initApp() {
  if (!currentUser) return;

  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');

  const initials = (currentUser.firstName[0] + currentUser.lastName[0]).toUpperCase();
  const fullName = `${currentUser.firstName} ${currentUser.lastName}`;

  document.getElementById('header-avatar').textContent = initials;
  document.getElementById('header-fullname').textContent = fullName;
  document.getElementById('header-meta').textContent = `${currentUser.faculty} • ${currentUser.group}`;

  document.getElementById('profile-avatar').textContent = initials;
  document.getElementById('profile-fullname').textContent = fullName;
  document.getElementById('profile-faculty').textContent = currentUser.faculty;
  document.getElementById('profile-group').textContent = currentUser.group;
  document.getElementById('profile-username').textContent = currentUser.username;
  document.getElementById('profile-student-code').textContent = currentUser.studentCode || 'ID: 2026-0001';

  const adminElements = document.querySelectorAll('.admin-only');
  if (currentUser.isAdmin) {
    document.getElementById('admin-badge').classList.remove('hidden');
    document.getElementById('admin-control-panel').classList.remove('hidden');
    adminElements.forEach((el) => el.classList.remove('hidden'));
  } else {
    document.getElementById('admin-badge').classList.add('hidden');
    document.getElementById('admin-control-panel').classList.add('hidden');
    adminElements.forEach((el) => el.classList.add('hidden'));
  }

  refreshAllViews();
  initGpaCalculator();
  renderTasks();
}

function refreshAllViews() {
  selectDay(selectedDay);
  renderNews();
  renderSubjects();
  if (activeSubjectId) {
    const sub = db.subjects.find((s) => s.id === activeSubjectId);
    if (sub) renderSubjectPdfs(sub);
    else closeSubjectDetail();
  }
  renderRegisteredUsers();
  updateStats();
}

setInterval(() => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const clockEl = document.getElementById('live-clock');
  if (clockEl) clockEl.textContent = `${hh}:${mm}`;
}, 1000);

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach((sec) => sec.classList.add('hidden'));
  document.getElementById(`view-${viewName}`).classList.remove('hidden');

  document.querySelectorAll('.dock-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
}

// =========================================================================
// 5. DARS JADVALI (BULUT BILAN)
// =========================================================================
function selectDay(day) {
  selectedDay = day;
  document.querySelectorAll('.day-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.day === day);
  });
  renderSchedule();
}

function getLessonTimeStatus(day, startTime, endTime) {
  if (day !== getTodayUzbekName()) {
    return { text: day, cls: 'status-upcoming' };
  }
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (currentMins >= startMins && currentMins <= endMins) {
    return { text: '● Hozir dars ketmoqda', cls: 'status-live' };
  } else if (currentMins < startMins) {
    return { text: '⏳ Kutilmoqda', cls: 'status-upcoming' };
  } else {
    return { text: '✓ Yakunlangan', cls: 'status-done' };
  }
}

function renderSchedule() {
  const container = document.getElementById('schedule-list');
  const items = db.schedules
    .filter((s) => s.day === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  if (items.length === 0) {
    container.innerHTML = `
      <div class="glass-card schedule-card" style="text-align:center; padding: 28px;">
        <p class="sub-text">${selectedDay} kuni uchun darslar kiritilmagan.</p>
      </div>`;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const status = getLessonTimeStatus(item.day, item.startTime, item.endTime);
      const adminDel = currentUser?.isAdmin
        ? `<button class="delete-mini-btn" onclick="deleteSchedule('${item.id}')">🗑️ Darsni o'chirish</button>`
        : '';

      return `
        <div class="glass-card schedule-card">
          <div class="schedule-top">
            <span class="time-badge">🕒 ${item.startTime} — ${item.endTime}</span>
            <span class="status-tag ${status.cls}">${status.text}</span>
          </div>
          <h4>${item.subject}</h4>
          <div class="schedule-meta">
            <span class="meta-chip">📍 ${item.room}</span>
            <span class="meta-chip">📘 ${item.type}</span>
            <span class="meta-chip">👨‍🏫 ${item.teacher}</span>
            <span class="meta-chip">👥 ${item.group || 'Barcha'}</span>
          </div>
          ${adminDel}
        </div>
      `;
    })
    .join('');
}

function handleAddSchedule(e) {
  e.preventDefault();
  const newSch = {
    id: 'sch-' + Date.now(),
    day: document.getElementById('sch-day').value,
    type: document.getElementById('sch-type').value,
    subject: document.getElementById('sch-subject').value.trim(),
    startTime: document.getElementById('sch-start').value,
    endTime: document.getElementById('sch-end').value,
    room: document.getElementById('sch-room').value.trim(),
    group: document.getElementById('sch-group').value.trim() || 'Barcha',
    teacher: document.getElementById('sch-teacher').value.trim()
  };

  db.schedules.push(newSch);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/schedules/${newSch.id}`).set(newSch);
  }

  closeModal('modal-schedule');
  e.target.reset();
  selectDay(newSch.day);
  updateStats();
}

function deleteSchedule(id) {
  db.schedules = db.schedules.filter((s) => s.id !== id);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/schedules/${id}`).remove();
  }
  renderSchedule();
  updateStats();
}

// =========================================================================
// 6. E'LONLAR (BULUT BILAN)
// =========================================================================
function renderNews() {
  const list = document.getElementById('news-list');
  list.innerHTML = db.news
    .map(
      (n) => `
      <div class="glass-card schedule-card">
        <div class="schedule-top">
          <span class="badge-pill">📢 E'lon</span>
          <span class="sub-text">${n.date}</span>
        </div>
        <h4>${n.title}</h4>
        <p class="sub-text">${n.body}</p>
        ${
          currentUser?.isAdmin
            ? `<button class="delete-mini-btn" onclick="deleteNews('${n.id}')">🗑️ O'chirish</button>`
            : ''
        }
      </div>
    `
    )
    .join('');
}

function handleAddNews(e) {
  e.preventDefault();
  const item = {
    id: 'news-' + Date.now(),
    title: document.getElementById('news-title').value.trim(),
    body: document.getElementById('news-body').value.trim(),
    date: new Date().toLocaleDateString('uz-UZ')
  };
  db.news.unshift(item);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/news/${item.id}`).set(item);
  }
  closeModal('modal-news');
  e.target.reset();
  renderNews();
}

function deleteNews(id) {
  db.news = db.news.filter((n) => n.id !== id);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/news/${id}`).remove();
  }
  renderNews();
}

// =========================================================================
// 7. FANLAR VA PDF KUTUBXONA
// =========================================================================
function renderSubjects() {
  const query = (document.getElementById('subject-search')?.value || '').toLowerCase();
  const grid = document.getElementById('subjects-grid');

  const filtered = db.subjects.filter(
    (s) => s.name.toLowerCase().includes(query) || s.code.toLowerCase().includes(query)
  );

  grid.innerHTML = filtered
    .map(
      (sub) => `
      <div class="glass-card subject-card" onclick="openSubjectDetail('${sub.id}')">
        <div>
          <span class="badge-pill">${sub.code} • ${sub.credits} kredit</span>
          <h4 class="mt-6">${sub.name}</h4>
          <p class="sub-text">👨‍🏫 ${sub.teacher} • 📄 ${(sub.pdfs || []).length} ta PDF</p>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          ${
            currentUser?.isAdmin
              ? `<button class="delete-mini-btn" style="margin:0" onclick="event.stopPropagation(); deleteSubject('${sub.id}')">🗑️</button>`
              : ''
          }
          <span style="font-size:1.2rem;">›</span>
        </div>
      </div>
    `
    )
    .join('');
}

function openSubjectDetail(subId) {
  activeSubjectId = subId;
  const sub = db.subjects.find((s) => s.id === subId);
  if (!sub) return;

  document.getElementById('subjects-overview').classList.add('hidden');
  document.getElementById('subject-detail-view').classList.remove('hidden');

  document.getElementById('detail-subject-code').textContent = `${sub.code} • ${sub.credits} kredit`;
  document.getElementById('detail-subject-name').textContent = sub.name;
  document.getElementById('detail-subject-teacher').textContent = `O'qituvchi: ${sub.teacher}`;
  document.getElementById('detail-pdf-count').textContent = `${(sub.pdfs || []).length} ta fayl`;

  renderSubjectPdfs(sub);
}

function closeSubjectDetail() {
  activeSubjectId = null;
  document.getElementById('subject-detail-view').classList.add('hidden');
  document.getElementById('subjects-overview').classList.remove('hidden');
}

function renderSubjectPdfs(sub) {
  const list = document.getElementById('subject-pdf-list');
  const pdfs = sub.pdfs || [];
  if (pdfs.length === 0) {
    list.innerHTML = `<div class="glass-card schedule-card"><p class="sub-text">Ushbu fanga hali PDF fayllar yuklanmagan.</p></div>`;
    return;
  }

  list.innerHTML = pdfs
    .map(
      (pdf) => `
      <div class="glass-card pdf-card">
        <div class="pdf-info">
          <div class="pdf-icon-box">PDF</div>
          <div>
            <h4>${pdf.title}</h4>
            <p class="sub-text">${pdf.desc}</p>
          </div>
        </div>
        <div class="pdf-actions">
          <button class="glass-btn-sm" onclick="openPdfViewer('${sub.id}', '${pdf.id}')">Ochish</button>
          ${
            currentUser?.isAdmin
              ? `<button class="delete-mini-btn" style="margin:0" onclick="deletePdf('${sub.id}', '${pdf.id}')">🗑️</button>`
              : ''
          }
        </div>
      </div>
    `
    )
    .join('');
}

function base64ToBlobUrl(dataUrl) {
  try {
    if (!dataUrl.startsWith('data:')) return dataUrl;
    const parts = dataUrl.split(',');
    const mime = parts[0].match(/:(.*?);/)[1];
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], { type: mime });
    return URL.createObjectURL(blob);
  } catch (e) {
    return dataUrl;
  }
}

function openPdfViewer(subId, pdfId) {
  const sub = db.subjects.find((s) => s.id === subId);
  const pdf = (sub?.pdfs || []).find((p) => p.id === pdfId);
  if (!pdf) return;

  document.getElementById('pdf-viewer-title').textContent = pdf.title;
  const frame = document.getElementById('pdf-viewer-frame');
  const dlLink = document.getElementById('pdf-download-link');

  const viewUrl = pdf.dataUrl.startsWith('http')
    ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(pdf.dataUrl)}`
    : base64ToBlobUrl(pdf.dataUrl);

  frame.src = viewUrl;
  dlLink.href = pdf.dataUrl.startsWith('http') ? pdf.dataUrl : base64ToBlobUrl(pdf.dataUrl);
  dlLink.download = `${pdf.title.replace(/\s+/g, '_')}.pdf`;

  openModal('modal-pdf-viewer');
}

function handleAddSubject(e) {
  e.preventDefault();
  const newSub = {
    id: 'sub-' + Date.now(),
    name: document.getElementById('sub-name').value.trim(),
    code: document.getElementById('sub-code').value.trim().toUpperCase(),
    credits: Number(document.getElementById('sub-credits').value) || 4,
    teacher: document.getElementById('sub-teacher').value.trim(),
    pdfs: []
  };
  db.subjects.push(newSub);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/subjects/${newSub.id}`).set(newSub);
  }
  closeModal('modal-subject');
  e.target.reset();
  renderSubjects();
  updateStats();
}

function deleteSubject(subId) {
  db.subjects = db.subjects.filter((s) => s.id !== subId);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/subjects/${subId}`).remove();
  }
  renderSubjects();
  updateStats();
}

function handleAddPdf(e) {
  e.preventDefault();
  const sub = db.subjects.find((s) => s.id === activeSubjectId);
  if (!sub) return;

  const title = document.getElementById('pdf-title').value.trim();
  const desc = document.getElementById('pdf-desc').value.trim();
  const fileInput = document.getElementById('pdf-file-input');
  const urlInput = document.getElementById('pdf-url-input').value.trim();

  if (fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    if (file.size > 3.5 * 1024 * 1024) {
      alert("Fayl hajmi 3.5 MB dan katta! Bulutga tez yuklanishi uchun kichikroq PDF tanlang yoki Google Drive / Telegram havolasini kiriting.");
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const newPdf = {
        id: 'pdf-' + Date.now(),
        title,
        desc,
        dataUrl: ev.target.result
      };
      if (!sub.pdfs) sub.pdfs = [];
      sub.pdfs.push(newPdf);
      saveDbLocally();
      if (rtdb) {
        rtdb.ref(`uniglass_shared/subjects/${sub.id}/pdfs/${newPdf.id}`).set(newPdf);
      }
      closeModal('modal-pdf');
      e.target.reset();
      openSubjectDetail(sub.id);
      renderSubjects();
    };
    reader.readAsDataURL(file);
  } else {
    const newPdf = {
      id: 'pdf-' + Date.now(),
      title,
      desc,
      dataUrl:
        urlInput ||
        generateSamplePdfDataUri(title, `Fan: ${sub.name}`, [
          desc,
          'Ushbu hujjat administrator tomonidan tizimga biriktirildi.'
        ])
    };
    if (!sub.pdfs) sub.pdfs = [];
    sub.pdfs.push(newPdf);
    saveDbLocally();
    if (rtdb) {
      rtdb.ref(`uniglass_shared/subjects/${sub.id}/pdfs/${newPdf.id}`).set(newPdf);
    }
    closeModal('modal-pdf');
    e.target.reset();
    openSubjectDetail(sub.id);
    renderSubjects();
  }
}

function deletePdf(subId, pdfId) {
  const sub = db.subjects.find((s) => s.id === subId);
  if (!sub) return;
  sub.pdfs = (sub.pdfs || []).filter((p) => p.id !== pdfId);
  saveDbLocally();
  if (rtdb) {
    rtdb.ref(`uniglass_shared/subjects/${subId}/pdfs/${pdfId}`).remove();
  }
  openSubjectDetail(sub.id);
  renderSubjects();
}

// =========================================================================
// 8. GPA KALKULYATOR VA SHAXSIY VAZIFALAR
// =========================================================================
let gpaItems = [
  { name: 'Matematik analiz', credit: 6, score: 92 },
  { name: 'Topologiya', credit: 6, score: 95 },
  { name: 'Differensial tenglamalar', credit: 5, score: 88 },
  { name: 'Falsafa', credit: 4, score: 90 }
];

function initGpaCalculator() {
  renderGpaRows();
  calculateGpa();
}

function renderGpaRows() {
  const container = document.getElementById('gpa-rows-container');
  container.innerHTML = gpaItems
    .map(
      (item, idx) => `
      <div class="glass-card gpa-row-card">
        <div class="gpa-row-grid">
          <div class="glass-input-wrap">
            <input type="text" value="${item.name}" placeholder="Fan nomi" oninput="updateGpaItem(${idx}, 'name', this.value)" />
          </div>
          <div class="glass-input-wrap">
            <input type="number" value="${item.credit}" min="1" max="15" placeholder="Kredit" oninput="updateGpaItem(${idx}, 'credit', Number(this.value))" />
          </div>
          <div class="glass-input-wrap">
            <input type="number" value="${item.score}" min="0" max="100" placeholder="Ball (0-100)" oninput="updateGpaItem(${idx}, 'score', Number(this.value))" />
          </div>
          <button class="icon-glass-btn" onclick="removeGpaRow(${idx})">✕</button>
        </div>
      </div>
    `
    )
    .join('');
}

function updateGpaItem(index, field, value) {
  gpaItems[index][field] = value;
  calculateGpa();
}

function addGpaRow() {
  gpaItems.push({ name: 'Yangi fan', credit: 4, score: 86 });
  renderGpaRows();
  calculateGpa();
}

function removeGpaRow(index) {
  if (gpaItems.length <= 1) return;
  gpaItems.splice(index, 1);
  renderGpaRows();
  calculateGpa();
}

function scoreToGpaPoint(score) {
  if (score >= 90) return 5.0;
  if (score >= 86) return 4.5;
  if (score >= 71) return 4.0;
  if (score >= 60) return 3.0;
  return 0.0;
}

function calculateGpa() {
  let totalCredits = 0;
  let weightedPoints = 0;
  let weightedScores = 0;

  gpaItems.forEach((item) => {
    const cr = Math.max(0, Number(item.credit) || 0);
    const sc = Math.min(100, Math.max(0, Number(item.score) || 0));
    totalCredits += cr;
    weightedPoints += cr * scoreToGpaPoint(sc);
    weightedScores += cr * sc;
  });

  const gpa = totalCredits > 0 ? (weightedPoints / totalCredits).toFixed(2) : '0.00';
  const avgPct = totalCredits > 0 ? Math.round(weightedScores / totalCredits) : 0;

  document.getElementById('gpa-result-value').textContent = gpa;
  document.getElementById('gpa-total-credits').textContent = totalCredits;
  document.getElementById('gpa-avg-percent').textContent = `${avgPct}%`;

  const statusEl = document.getElementById('gpa-status-text');
  if (Number(gpa) >= 4.5) statusEl.textContent = "A'lo (Stipendiya +)";
  else if (Number(gpa) >= 3.5) statusEl.textContent = 'Yaxshi';
  else statusEl.textContent = 'Qoniqarli';
}

function saveCurrentGpa() {
  const val = document.getElementById('gpa-result-value').textContent;
  localStorage.setItem('uniglass_saved_gpa', val);
  document.getElementById('stat-saved-gpa').textContent = val;
  alert(`GPA (${val}) muvaffaqiyatli saqlandi!`);
}

function renderTasks() {
  const key = `uniglass_tasks_${currentUser.username}`;
  const tasks = JSON.parse(localStorage.getItem(key)) || [
    { id: 1, text: 'Topologiya misollarini daftarga yechish', done: false },
    { id: 2, text: 'Falsafa seminariga tayyorlanish', done: true }
  ];

  const list = document.getElementById('student-tasks-list');
  list.innerHTML = tasks
    .map(
      (t) => `
      <div class="glass-card task-item ${t.done ? 'completed' : ''}">
        <div style="display:flex; align-items:center; gap:10px; cursor:pointer;" onclick="toggleTask(${t.id})">
          <input type="checkbox" ${t.done ? 'checked' : ''} />
          <span>${t.text}</span>
        </div>
        <button class="delete-mini-btn" style="margin:0" onclick="deleteTask(${t.id})">✕</button>
      </div>
    `
    )
    .join('');
}

function addStudentTask(e) {
  e.preventDefault();
  const input = document.getElementById('new-task-input');
  const key = `uniglass_tasks_${currentUser.username}`;
  const tasks = JSON.parse(localStorage.getItem(key)) || [];
  tasks.unshift({ id: Date.now(), text: input.value.trim(), done: false });
  localStorage.setItem(key, JSON.stringify(tasks));
  input.value = '';
  renderTasks();
}

function toggleTask(id) {
  const key = `uniglass_tasks_${currentUser.username}`;
  const tasks = JSON.parse(localStorage.getItem(key)) || [];
  const target = tasks.find((t) => t.id === id);
  if (target) target.done = !target.done;
  localStorage.setItem(key, JSON.stringify(tasks));
  renderTasks();
}

function deleteTask(id) {
  const key = `uniglass_tasks_${currentUser.username}`;
  const tasks = (JSON.parse(localStorage.getItem(key)) || []).filter((t) => t.id !== id);
  localStorage.setItem(key, JSON.stringify(tasks));
  renderTasks();
}

function renderRegisteredUsers() {
  if (!currentUser?.isAdmin) return;
  document.getElementById('registered-users-count').textContent = db.users.length;
  const list = document.getElementById('registered-users-list');
  if (db.users.length === 0) {
    list.innerHTML = `<div class="glass-card schedule-card"><p class="sub-text">Hozircha yangi talabalar ro'yxatdan o'tmagan.</p></div>`;
    return;
  }
  list.innerHTML = db.users
    .map(
      (u) => `
      <div class="glass-card schedule-card">
        <h4>${u.firstName} ${u.lastName}</h4>
        <p class="sub-text">Login: <b>${u.username}</b> • ${u.faculty} (${u.group})</p>
      </div>
    `
    )
    .join('');
}

function updateStats() {
  const todayClasses = db.schedules.filter((s) => s.day === getTodayUzbekName()).length;
  document.getElementById('stat-today-classes').textContent = `${todayClasses} ta`;
  document.getElementById('stat-total-subjects').textContent = `${db.subjects.length} ta`;
  const savedGpa = localStorage.getItem('uniglass_saved_gpa') || '4.85';
  document.getElementById('stat-saved-gpa').textContent = savedGpa;
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

window.addEventListener('DOMContentLoaded', () => {
  initFirebase();
  if (currentUser) {
    initApp();
  }
});

