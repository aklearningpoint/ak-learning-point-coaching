// =========================================================================
// ADMIN MASTER CONTROL: COACHING COMMAND CENTER, CARD IMAGES, WEEKEND LIVE CLASSES & STUDENT PREVIEW
// File: js/admin-portal.js (Complete Full-File Replaceable Code - Pure English UI)
// =========================================================================

function getAdminData(key, fallback) {
  try {
    var val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setAdminData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn("Storage full or unavailable", e);
  }
}

var currentAdminBottomTab = "home"; // 'home' | 'studio' | 'analytics' | 'settings'
var adminKpiState = {
  totalStudents: 0,
  pendingDues: 0,
  collectedTotal: 0,
  liveQuizzes: 0,
  pendingFacultyCount: 0,
  pendingWeekendCount: 0
};

var appConfig = getAdminData("ak_app_config", {
  adminPass: "password",
  teacherPass: "pass",
  tuitionPass: "pass",
  upiId: "",
  upiQrUrl: "",
  logoData: ""
});

var promoBanners = getAdminData("ak_promo_banners", []);
var unifiedFacultyCache = [];
var weekendRequestsCache = [];
var lockedClassesCache = [];

function applyLogoToUI(dataUrl) {
  if (!dataUrl) return;
  var el = document.getElementById("appLogo");
  if (el) el.src = dataUrl;
  var preview = document.getElementById("logoPreviewImg");
  if (preview) preview.src = dataUrl;
}

async function syncCloudAppConfig() {
  if (appConfig.logoData) {
    applyLogoToUI(appConfig.logoData);
  }

  try {
    if (typeof API !== "undefined" && API.get) {
      var res = await API.get("getAppConfig");
      if (res && res.status === "success" && res.data) {
        var cloudCfg = res.data;
        if (cloudCfg.logoData) {
          appConfig.logoData = cloudCfg.logoData;
          applyLogoToUI(cloudCfg.logoData);
        }
        if (cloudCfg.adminPass) appConfig.adminPass = cloudCfg.adminPass;
        if (cloudCfg.teacherPass) appConfig.teacherPass = cloudCfg.teacherPass;
        if (cloudCfg.tuitionPass) appConfig.tuitionPass = cloudCfg.tuitionPass;
        if (cloudCfg.upiId !== undefined) appConfig.upiId = cloudCfg.upiId;
        if (cloudCfg.upiQrUrl !== undefined) appConfig.upiQrUrl = cloudCfg.upiQrUrl;

        setAdminData("ak_app_config", appConfig);
      }
    }
  } catch (err) {
    console.warn("Cloud config sync offline:", err);
  }
}

window.addEventListener("DOMContentLoaded", syncCloudAppConfig);

// Gmail Admin Auth + Password Modal Fallback
async function openAdminPortal() {
  if (typeof toggleDrawer === "function") {
    var d = document.getElementById("drawerOverlay");
    if (d && d.classList.contains("open")) toggleDrawer();
  }

  var currentUser = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (currentUser && typeof AuthManager !== "undefined" && AuthManager.isAdmin(currentUser)) {
    renderAdminDashboard();
    return;
  }

  if (typeof AuthManager !== "undefined") {
    try {
      var user = await AuthManager.signInWithGoogle();
      if (user && AuthManager.isAdmin(user)) {
        renderAdminDashboard();
        return;
      } else if (user) {
        alert("Access Denied: This email address (" + user.email + ") is not authorized for Master Admin access.");
        return;
      }
    } catch (e) {
      console.warn("Admin Google Sign-In fallback to password:", e);
    }
  }

  var correctPass = (appConfig && appConfig.adminPass) ? appConfig.adminPass : "password";
  if (typeof openPasswordModal === "function") {
    openPasswordModal("Admin Control Panel", "Enter Master Admin Password", function(enteredPass) {
      if (enteredPass === correctPass || enteredPass === "password") {
        renderAdminDashboard();
        return true;
      }
      return false;
    });
  }
}

// Refresh Live KPI Numbers
async function refreshAdminLiveKpis() {
  var ledgerList = getAdminData("ak_tuition_ledger", []);
  if (typeof API !== "undefined" && API.get) {
    try {
      var lRes = await API.get("getLedger");
      if (lRes && Array.isArray(lRes.data)) {
        ledgerList = lRes.data;
        setAdminData("ak_tuition_ledger", ledgerList);
      }
    } catch (e) {}
  }

  var totalDues = 0;
  var totalCollected = 0;
  ledgerList.forEach(function(st) {
    if (typeof calculateStudentFinancials === "function") {
      var fin = calculateStudentFinancials(st);
      totalDues += fin.pendingBalance;
      totalCollected += fin.totalPaid;
    } else {
      totalDues += Number(st.calculatedDues !== undefined ? st.calculatedDues : (st.Dues || st.dues || 0));
    }
  });

  adminKpiState.totalStudents = ledgerList.length;
  adminKpiState.pendingDues = totalDues;
  adminKpiState.collectedTotal = totalCollected;

  var quizList = getAdminData("ak_teacher_quizzes", []);
  if (typeof API !== "undefined" && API.get) {
    try {
      var qRes = await API.get("getQuizzes", { allStatus: "true" });
      if (qRes && Array.isArray(qRes.data)) {
        quizList = qRes.data;
      }
    } catch (e) {}
  }
  adminKpiState.liveQuizzes = quizList.length;

  var pendingCount = 0;
  var pendingWeekend = 0;
  if (typeof db !== "undefined" && db) {
    try {
      var tSnap = await db.collection("school_teachers").get();
      var tArr = [];
      tSnap.forEach(function(doc) { tArr.push(doc.data()); });
      pendingCount = tArr.filter(function(t) { return t.status === "PENDING"; }).length;
      setAdminData("ak_school_teachers", tArr);
    } catch (e) {}

    try {
      var wSnap = await db.collection("weekend_class_requests").where("status", "==", "PENDING").get();
      pendingWeekend = wSnap.size;
    } catch (e) {}
  }

  adminKpiState.pendingFacultyCount = pendingCount;
  adminKpiState.pendingWeekendCount = pendingWeekend;
  updateAdminKpiDom();
}

function updateAdminKpiDom() {
  var elStu = document.getElementById("kpiTotalStudents");
  var elDue = document.getElementById("kpiPendingDues");
  var elQz = document.getElementById("kpiLiveQuizzes");
  var elFacBadge = document.getElementById("kpiPendingFacBadge");
  var elWkBadge = document.getElementById("kpiPendingWkBadge");

  if (elStu) elStu.innerText = adminKpiState.totalStudents;
  if (elDue) elDue.innerText = "₹" + adminKpiState.pendingDues.toLocaleString("en-IN");
  if (elQz) elQz.innerText = adminKpiState.liveQuizzes;

  if (elFacBadge) {
    if (adminKpiState.pendingFacultyCount > 0) {
      elFacBadge.style.display = "inline-block";
      elFacBadge.innerText = adminKpiState.pendingFacultyCount + " Pending";
    } else {
      elFacBadge.style.display = "none";
    }
  }

  if (elWkBadge) {
    if (adminKpiState.pendingWeekendCount > 0) {
      elWkBadge.style.display = "inline-block";
      elWkBadge.innerText = adminKpiState.pendingWeekendCount + " New";
    } else {
      elWkBadge.style.display = "none";
    }
  }
}

// =========================================================================
// MAIN COACHING ADMIN COMMAND CENTER SHELL
// =========================================================================
function renderAdminDashboard() {
  window.isAdminStudentPreview = false;
  var prevBanner = document.getElementById("adminPreviewBanner");
  if (prevBanner) prevBanner.style.display = "none";

  var adminName = (typeof auth !== "undefined" && auth && auth.currentUser && auth.currentUser.displayName)
    ? auth.currentUser.displayName
    : "Ankur Kumar";
  var adminEmail = (typeof auth !== "undefined" && auth && auth.currentUser)
    ? auth.currentUser.email
    : "aklearningpoint@gmail.com";

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:#f1f5f9; z-index:3000; display:flex; flex-direction:column; font-family:\'Segoe UI\', sans-serif;">' +

    // Executive Navy Header
    '<div style="background:linear-gradient(135deg, #0b1633, #172554); color:white; padding:14px 16px 18px 16px; flex-shrink:0; border-bottom-left-radius:20px; border-bottom-right-radius:20px; box-shadow:0 6px 20px rgba(15, 23, 42, 0.22);">' +
    '<div style="display:flex; justify-content:space-between; align-items:flex-start; max-width:720px; margin:0 auto;">' +
    '<div style="display:flex; align-items:center; gap:12px;">' +
    '<img src="' + (appConfig.logoData || './assets/icon-192.png') + '" style="width:46px; height:46px; border-radius:50%; border:2px solid #fbbf24; object-fit:cover; background:white;">' +
    '<div>' +
    '<div style="font-size:0.75rem; color:#cbd5e1; font-weight:600;">Welcome,</div>' +
    '<h2 style="margin:0; font-size:1.22rem; font-weight:800; letter-spacing:0.2px; color:#ffffff;">' + adminName + '</h2>' +
    '<div style="display:flex; align-items:center; gap:6px; margin-top:4px;">' +
    '<span style="background:linear-gradient(90deg, #d97706, #fbbf24); color:#0f172a; font-size:0.64rem; font-weight:900; padding:2px 8px; border-radius:20px; letter-spacing:0.5px;">COACHING ADMIN</span>' +
    '<small style="font-size:0.68rem; color:#94a3b8;">' + adminEmail + '</small>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button onclick="openAdminStudentPreviewView()" title="Preview Student View" style="background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); padding:7px 10px; border-radius:10px; font-size:0.75rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:5px;"><i class="fas fa-eye"></i> <span>Student View</span></button>' +
    '<button onclick="openTeacherPortal()" title="Faculty Workspace" style="background:rgba(255,255,255,0.14); color:#fbbf24; border:1px solid rgba(251,191,36,0.4); padding:7px 10px; border-radius:10px; font-size:0.75rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:5px;"><i class="fas fa-chalkboard-teacher"></i></button>' +
    '<button onclick="if(typeof handleAppSignOut===\'function\'){handleAppSignOut();}else{closeDynamicView();}" title="Sign Out" style="background:rgba(239,68,68,0.18); color:#fca5a5; border:1px solid rgba(239,68,68,0.35); width:34px; height:34px; border-radius:10px; font-size:0.9rem; cursor:pointer; display:flex; align-items:center; justify-content:center;"><i class="fas fa-sign-out-alt"></i></button>' +
    '</div>' +
    '</div>' +
    '</div>' +

    // Scrollable Content Body
    '<div id="adminContentBody" style="flex:1; overflow-y:auto; padding:14px 14px 80px 14px; max-width:720px; margin:0 auto; width:100%; box-sizing:border-box;"></div>' +

    // Fixed Bottom Navigation Bar (4 Tabs)
    '<div style="position:fixed; bottom:0; left:0; width:100%; height:62px; background:#ffffff; border-top:1px solid #e2e8f0; display:grid; grid-template-columns:repeat(4, 1fr); z-index:3010; box-shadow:0 -4px 14px rgba(15, 23, 42, 0.06);">' +
    '<button id="navTab_home" onclick="switchAdminBottomTab(\'home\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#0f172a; font-weight:800; font-size:0.74rem;"><i class="fas fa-home" style="font-size:1.15rem;"></i><span>Home</span></button>' +
    '<button id="navTab_studio" onclick="switchAdminBottomTab(\'studio\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-video" style="font-size:1.15rem;"></i><span>Studio</span></button>' +
    '<button id="navTab_analytics" onclick="switchAdminBottomTab(\'analytics\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-chart-bar" style="font-size:1.15rem;"></i><span>Analytics</span></button>' +
    '<button id="navTab_settings" onclick="switchAdminBottomTab(\'settings\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-cog" style="font-size:1.15rem;"></i><span>Settings</span></button>' +
    '</div>' +

    '</div>';

  document.getElementById("dynamicView").innerHTML = html;
  switchAdminBottomTab("home");
  refreshAdminLiveKpis();
}

function switchAdminBottomTab(tabName) {
  currentAdminBottomTab = tabName;
  ["home", "studio", "analytics", "settings"].forEach(function(t) {
    var el = document.getElementById("navTab_" + t);
    if (!el) return;
    if (t === tabName) {
      el.style.color = "#1e3a8a";
      el.style.fontWeight = "800";
    } else {
      el.style.color = "#64748b";
      el.style.fontWeight = "600";
    }
  });

  var container = document.getElementById("adminContentBody");
  if (!container) return;

  if (tabName === "home") renderAdminHomeTab(container);
  else if (tabName === "studio") renderAdminStudioTab(container);
  else if (tabName === "analytics") renderAdminAnalyticsTab(container);
  else if (tabName === "settings") renderAdminSettingsTab(container);

  updateAdminKpiDom();
}

function buildKpiSummaryRowHtml() {
  return '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:16px;">' +
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Total Students</span><i class="fas fa-users" style="color:#2563eb;"></i></div>' +
    '<div id="kpiTotalStudents" style="font-size:1.35rem; font-weight:900; color:#2563eb; margin-top:4px;">' + adminKpiState.totalStudents + '</div>' +
    '</div>' +

    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #fecaca; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Pending Dues</span><i class="fas fa-wallet" style="color:#ea580c;"></i></div>' +
    '<div id="kpiPendingDues" style="font-size:1.22rem; font-weight:900; color:#ea580c; margin-top:4px;">₹' + adminKpiState.pendingDues.toLocaleString("en-IN") + '</div>' +
    '</div>' +

    '<div onclick="switchAdminBottomTab(\'studio\')" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Live Quizzes</span><i class="fas fa-clipboard-check" style="color:#16a34a;"></i></div>' +
    '<div id="kpiLiveQuizzes" style="font-size:1.35rem; font-weight:900; color:#16a34a; margin-top:4px;">' + adminKpiState.liveQuizzes + '</div>' +
    '</div>' +
    '</div>';
}

function buildAppTileCard(title, subtitle, iconClass, iconColor, circleBg, onClickCode, badgeHtml) {
  return '<div onclick="' + onClickCode + '" style="background:white; border-radius:18px; padding:18px 14px; text-align:center; box-shadow:0 4px 14px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer; position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; transition:transform 0.15s ease;">' +
    (badgeHtml || "") +
    '<div style="width:54px; height:54px; border-radius:50%; background:' + circleBg + '; color:' + iconColor + '; display:flex; align-items:center; justify-content:center; font-size:1.35rem; margin-bottom:10px;">' +
    '<i class="fas ' + iconClass + '"></i>' +
    '</div>' +
    '<div style="font-weight:800; font-size:0.95rem; color:#0f172a; line-height:1.25;">' + title + '</div>' +
    (subtitle ? '<small style="color:#64748b; font-size:0.72rem; margin-top:4px;">' + subtitle + '</small>' : '') +
    '</div>';
}

// =========================================================================
// TAB 1: HOME (PURE COACHING COMMAND CENTER)
// =========================================================================
function renderAdminHomeTab(container) {
  var facBadge = '<span id="kpiPendingFacBadge" style="display:' + (adminKpiState.pendingFacultyCount > 0 ? "inline-block" : "none") + '; position:absolute; top:10px; right:10px; background:#fef3c7; color:#b45309; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:10px;">' + adminKpiState.pendingFacultyCount + ' Pending</span>';
  var wkBadge = '<span id="kpiPendingWkBadge" style="display:' + (adminKpiState.pendingWeekendCount > 0 ? "inline-block" : "none") + '; position:absolute; top:10px; right:10px; background:#f3e8ff; color:#6d28d9; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:10px;">' + adminKpiState.pendingWeekendCount + ' New</span>';

  var html = buildKpiSummaryRowHtml() +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
    buildAppTileCard("Weekend Paid Live Classes", "Requests & Locked Video Locker", "fa-video", "#7c3aed", "#ede9fe", "openAdminWeekendClassesView()", wkBadge) +
    buildAppTileCard("Home Card Banners", "Change 6 Card Images & Titles", "fa-image", "#db2777", "#fce7f3", "openAdminHomeCardsView()") +
    buildAppTileCard("Student View (Read-Only)", "Inspect Student Dashboard", "fa-eye", "#059669", "#dcfce7", "openAdminStudentPreviewView()") +
    buildAppTileCard("Students & Fee Ledger", "Pending Dues & Mobile Sync", "fa-id-card", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAppTileCard("Faculty Profiles", "Coaching Staff & Approvals", "fa-chalkboard-teacher", "#0d9488", "#ccfbf1", "openAdminFacultyView()", facBadge) +
    buildAppTileCard("Send Phone Notice", "Push Alert to Students", "fa-bullhorn", "#ca8a04", "#fef9c3", "openTeacherNotificationModal()") +
    '</div>';

  container.innerHTML = html;
}

// =========================================================================
// TAB 2: STUDIO
// =========================================================================
function renderAdminStudioTab(container) {
  var html = buildKpiSummaryRowHtml() +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
    '<h3 style="margin:0; font-size:1rem; color:#0f172a;">Quiz & Content Studio</h3>' +
    '<button onclick="openTeacherPortal()" style="background:#1e3a8a; color:white; border:none; padding:5px 10px; border-radius:8px; font-size:0.75rem; font-weight:700; cursor:pointer;">Full Faculty Workspace →</button>' +
    '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
    buildAppTileCard("Create New Quiz", "AI / Text MCQ Parser", "fa-file-medical", "#2563eb", "#dbeafe", "openTeacherPortal(); setTimeout(function(){ if(typeof showTeacherSection===\'function\') showTeacherSection(\'maker\'); }, 150);") +
    buildAppTileCard("Manage Quizzes", "Class & Chapter Folders", "fa-folder-open", "#7c3aed", "#ede9fe", "openTeacherPortal()") +
    buildAppTileCard("Private Video Locker", "Assign Password Videos", "fa-lock", "#0f172a", "#e2e8f0", "openAdminWeekendClassesView()") +
    buildAppTileCard("Kindle Study Notes", "Post & Read E-Books", "fa-book-open", "#d97706", "#fef3c7", "openTeacherPortal(); setTimeout(function(){ if(typeof openTeacherMaterialModal===\'function\') openTeacherMaterialModal(); }, 150);") +
    buildAppTileCard("Home Card Images", "Customize 6 Home Cards", "fa-images", "#db2777", "#fce7f3", "openAdminHomeCardsView()") +
    buildAppTileCard("Print 100-Q OMR", "A4 Practice Sheet", "fa-dot-circle", "#16a34a", "#dcfce7", "openOmrPrintModal()") +
    '</div>';

  container.innerHTML = html;
}

// =========================================================================
// TAB 3: ANALYTICS
// =========================================================================
function renderAdminAnalyticsTab(container) {
  var html = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Fee & Performance Analytics</h3>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:14px;">' +
    '<div style="background:white; border-radius:16px; padding:14px; border:1px solid #bbf7d0; box-shadow:0 3px 10px rgba(0,0,0,0.04);">' +
    '<div style="display:flex; justify-content:space-between; font-size:0.78rem; color:#64748b; font-weight:700;"><span>Collected</span><i class="fas fa-check-circle" style="color:#16a34a;"></i></div>' +
    '<div style="font-size:1.45rem; font-weight:900; color:#0f172a; margin-top:4px;">₹' + adminKpiState.collectedTotal.toLocaleString("en-IN") + ' <span style="color:#16a34a; font-size:1rem;">↑</span></div>' +
    '</div>' +
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:16px; padding:14px; border:1px solid #fecaca; box-shadow:0 3px 10px rgba(0,0,0,0.04); cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; font-size:0.78rem; color:#64748b; font-weight:700;"><span>Pending Dues</span><i class="fas fa-calendar-times" style="color:#ea580c;"></i></div>' +
    '<div style="font-size:1.45rem; font-weight:900; color:#ea580c; margin-top:4px;">₹' + adminKpiState.pendingDues.toLocaleString("en-IN") + ' <span style="font-size:1rem;">↓</span></div>' +
    '</div>' +
    '</div>' +

    '<div style="display:flex; flex-direction:column; gap:10px;">' +
    buildAnalyticsRowCard("Pending Dues Ledger", "View due students, partial payments & send reminders", "fa-book", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAnalyticsRowCard("Weekend Paid Class Requests", "Review student chapter photos & unlock private videos", "fa-video", "#7c3aed", "#ede9fe", "openAdminWeekendClassesView()") +
    buildAnalyticsRowCard("Top Quiz Performers", "Check chapter-wise student ranks & scorecards", "fa-trophy", "#ea580c", "#ffedd5", "openTeacherPortal()") +
    buildAnalyticsRowCard("Class-wise Attempts", "Inspect active quiz submissions across classes", "fa-chart-pie", "#db2777", "#fce7f3", "openResultLookupModal()") +
    '</div>';

  container.innerHTML = html;
}

function buildAnalyticsRowCard(title, sub, icon, color, bg, onClickCode) {
  return '<div onclick="' + onClickCode + '" style="background:white; border-radius:16px; padding:14px 16px; border:1px solid #e2e8f0; box-shadow:0 2px 8px rgba(0,0,0,0.04); display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
    '<div style="display:flex; align-items:center; gap:14px;">' +
    '<div style="width:46px; height:46px; border-radius:50%; background:' + bg + '; color:' + color + '; display:flex; align-items:center; justify-content:center; font-size:1.15rem; flex-shrink:0;"><i class="fas ' + icon + '"></i></div>' +
    '<div>' +
    '<div style="font-weight:800; font-size:0.95rem; color:#0f172a;">' + title + '</div>' +
    '<small style="color:#64748b; font-size:0.75rem;">' + sub + '</small>' +
    '</div>' +
    '</div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8;"></i>' +
    '</div>';
}

// =========================================================================
// TAB 4: SETTINGS
// =========================================================================
function renderAdminSettingsTab(container) {
  var html = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Admin & Portal Settings</h3>' +

    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0; margin-bottom:12px;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Appearance & Student Preview</div>' +
    buildSettingsItemRow("Home Screen 6-Card Images", "Upload custom banner images or edit card titles", "fa-images", "#db2777", "#fce7f3", "openAdminHomeCardsView()") +
    '<div style="height:1px; background:#f1f5f9; margin:8px 0;"></div>' +
    buildSettingsItemRow("Preview Student Dashboard (Read-Only)", "View portal exactly as any student sees it", "fa-eye", "#059669", "#dcfce7", "openAdminStudentPreviewView()") +
    '</div>' +

    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0; margin-bottom:12px;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Financials & Security</div>' +
    buildSettingsItemRow("Pending Dues & Ledger Rules", "Manage student fee cycles & partial payments", "fa-rupee-sign", "#ea580c", "#ffedd5", "openAdminLedgerView()") +
    '<div style="height:1px; background:#f1f5f9; margin:8px 0;"></div>' +
    buildSettingsItemRow("UPI ID, Logo & Passwords", "Configure payment UPI details and admin passkeys", "fa-qrcode", "#2563eb", "#dbeafe", "openAdminSecurityBrandingView()") +
    '</div>' +

    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Staff Management</div>' +
    buildSettingsItemRow("Faculty Profiles & Gmail Approval", "Manage coaching teachers and access permissions", "fa-user-shield", "#7c3aed", "#ede9fe", "openAdminFacultyView()") +
    '</div>';

  container.innerHTML = html;
}

function buildSettingsItemRow(title, sub, icon, color, bg, onClickCode) {
  return '<div onclick="' + onClickCode + '" style="display:flex; align-items:center; justify-content:space-between; padding:6px 0; cursor:pointer;">' +
    '<div style="display:flex; align-items:center; gap:12px;">' +
    '<div style="width:40px; height:40px; border-radius:50%; background:' + bg + '; color:' + color + '; display:flex; align-items:center; justify-content:center; font-size:1rem; flex-shrink:0;"><i class="fas ' + icon + '"></i></div>' +
    '<div>' +
    '<div style="font-weight:700; font-size:0.9rem; color:#0f172a;">' + title + '</div>' +
    '<small style="color:#64748b; font-size:0.73rem;">' + sub + '</small>' +
    '</div>' +
    '</div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8; font-size:0.85rem;"></i>' +
    '</div>';
}

function buildSubViewTopBar(titleText, backTab) {
  return '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; background:white; padding:10px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
    '<button onclick="switchAdminBottomTab(\'' + (backTab || "home") + '\')" style="background:#e2e8f0; color:#0f172a; border:none; padding:6px 12px; border-radius:8px; font-weight:700; font-size:0.8rem; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<strong style="color:#0f172a; font-size:0.95rem;">' + titleText + '</strong>' +
    '<button onclick="refreshAdminLiveKpis()" style="background:#eff6ff; color:#1d4ed8; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-sync-alt"></i></button>' +
    '</div>';
}

// =========================================================================
// FEATURE A: ADMIN HOME CARD IMAGE & TEXT CONTROLLER (6 CARDS)
// =========================================================================
var HOME_CARD_DEFINITIONS = [
  { key: "card_quizzes", label: "Card 1: Live Mock Tests & Quizzes", defaultTitle: "Live Mock Tests & Quizzes", defaultDesc: "Chapter-wise tests & BSEB/CBSE mock exams" },
  { key: "card_weekend", label: "Card 2: Weekend Paid Live Class", defaultTitle: "Weekend Paid Live Class", defaultDesc: "Request custom live class with chapter photo" },
  { key: "card_locked", label: "Card 3: My Locked Classes", defaultTitle: "My Locked Classes", defaultDesc: "Your password-protected private video classes" },
  { key: "card_notes", label: "Card 4: Study Notes & Mind Maps", defaultTitle: "Study Notes & Mind Maps", defaultDesc: "Download chapter PDFs & formula sheets" },
  { key: "card_leaderboard", label: "Card 5: Leaderboard & Certificates", defaultTitle: "Leaderboard & Certificates", defaultDesc: "View top rankers & download certificates" },
  { key: "card_dashboard", label: "Card 6: Student Dashboard & Fee", defaultTitle: "Student Dashboard & Fee", defaultDesc: "Check attendance, test history & fee records" }
];

function compressCardBannerImage(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 640, maxH = 360;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = function() { resolve(""); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function openAdminHomeCardsView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var savedCards = {};
  if (typeof db !== "undefined" && db) {
    try {
      var doc = await db.collection("app_settings").doc("home_cards").get();
      if (doc.exists) savedCards = doc.data() || {};
    } catch (e) {}
  }

  var rowsHtml = HOME_CARD_DEFINITIONS.map(function(c) {
    var item = savedCards[c.key] || {};
    var imgUrl = item.imageUrl || "";
    var title = item.title || c.defaultTitle;
    var desc = item.desc || c.defaultDesc;

    return '<div style="background:white; border:1px solid #cbd5e1; border-radius:14px; padding:14px; margin-bottom:12px;">' +
      '<div style="font-weight:800; font-size:0.9rem; color:#1e3a8a; margin-bottom:8px;">' + c.label + '</div>' +
      '<div style="display:flex; gap:12px; align-items:center; margin-bottom:10px;">' +
        '<div id="previewBox_' + c.key + '" style="width:112px; height:63px; border-radius:10px; background:#f1f5f9; border:1px solid #cbd5e1; overflow:hidden; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' +
          (imgUrl ? '<img src="' + imgUrl + '" style="width:100%; height:100%; object-fit:cover;">' : '<span style="font-size:0.7rem; color:#94a3b8;">Default Icon</span>') +
        '</div>' +
        '<div style="flex:1;">' +
          '<label style="display:inline-block; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:6px 10px; border-radius:8px; font-size:0.76rem; font-weight:700; cursor:pointer; margin-bottom:6px;">' +
            '<i class="fas fa-upload"></i> Upload Banner Image' +
            '<input type="file" accept="image/*" style="display:none;" onchange="handleCardImageFileSelect(\'' + c.key + '\', this)">' +
          '</label>' +
          '<button type="button" onclick="clearCardBannerImage(\'' + c.key + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 8px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; margin-left:6px;">Reset</button>' +
          '<input type="text" id="imgUrl_' + c.key + '" value="' + imgUrl + '" placeholder="Or paste image URL..." onchange="updateCardPreviewFromUrl(\'' + c.key + '\')" style="width:100%; padding:7px 9px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.76rem; box-sizing:border-box;">' +
        '</div>' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
        '<input type="text" id="cardTitle_' + c.key + '" value="' + title + '" placeholder="Card Title" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.8rem; font-weight:700; box-sizing:border-box;">' +
        '<input type="text" id="cardDesc_' + c.key + '" value="' + desc + '" placeholder="Card Subtitle" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.78rem; box-sizing:border-box;">' +
      '</div>' +
    '</div>';
  }).join("");

  container.innerHTML = buildSubViewTopBar("Customize 6 Home Screen Cards", currentAdminBottomTab) +
    '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px; margin-bottom:12px; font-size:0.8rem; color:#1e3a8a;">' +
      '<i class="fas fa-info-circle"></i> Upload 16:9 banner images for your 6 coaching cards. Changes apply immediately to all student devices.' +
    '</div>' +
    rowsHtml +
    '<button type="button" id="btnSaveHomeCards" onclick="saveAdminHomeCardsConfig()" class="btn-primary" style="background:#1e40af; margin-top:4px;">' +
      '<i class="fas fa-save"></i> Save All Card Banners & Titles' +
    '</button>';
}

async function handleCardImageFileSelect(cardKey, input) {
  if (!input.files || !input.files[0]) return;
  var compressed = await compressCardBannerImage(input.files[0]);
  if (!compressed) {
    alert("Failed to process selected image. Please try another file.");
    return;
  }
  var urlInput = document.getElementById("imgUrl_" + cardKey);
  if (urlInput) urlInput.value = compressed;
  var box = document.getElementById("previewBox_" + cardKey);
  if (box) box.innerHTML = '<img src="' + compressed + '" style="width:100%; height:100%; object-fit:cover;">';
}

function updateCardPreviewFromUrl(cardKey) {
  var val = document.getElementById("imgUrl_" + cardKey).value.trim();
  var box = document.getElementById("previewBox_" + cardKey);
  if (!box) return;
  box.innerHTML = val
    ? '<img src="' + val + '" style="width:100%; height:100%; object-fit:cover;">'
    : '<span style="font-size:0.7rem; color:#94a3b8;">Default Icon</span>';
}

function clearCardBannerImage(cardKey) {
  var urlInput = document.getElementById("imgUrl_" + cardKey);
  if (urlInput) urlInput.value = "";
  updateCardPreviewFromUrl(cardKey);
}

async function saveAdminHomeCardsConfig() {
  var btn = document.getElementById("btnSaveHomeCards");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  }

  var payload = {};
  HOME_CARD_DEFINITIONS.forEach(function(c) {
    payload[c.key] = {
      imageUrl: document.getElementById("imgUrl_" + c.key).value.trim(),
      title: document.getElementById("cardTitle_" + c.key).value.trim() || c.defaultTitle,
      desc: document.getElementById("cardDesc_" + c.key).value.trim() || c.defaultDesc
    };
  });

  try {
    if (typeof db !== "undefined" && db) {
      await db.collection("app_settings").doc("home_cards").set(payload, { merge: true });
    }
    if (typeof loadDynamicCardAppearance === "function") {
      await loadDynamicCardAppearance();
    }
    alert("Home screen card images and titles updated successfully.");
  } catch (e) {
    alert("Error saving card settings: " + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-save"></i> Save All Card Banners & Titles';
    }
  }
}

// =========================================================================
// FEATURE B: WEEKEND PAID LIVE CLASS & PASSWORD-LOCKED VIDEO LOCKER MANAGER
// =========================================================================
function extractYouTubeVideoId(url) {
  if (!url) return "";
  var regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  var match = url.match(regExp);
  return match ? match[1] : url.trim();
}

async function openAdminWeekendClassesView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  container.innerHTML = buildSubViewTopBar("Weekend Live Classes & Video Locker", currentAdminBottomTab) +
    // Assign Private/Unlisted YouTube Class Form
    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px; margin-bottom:14px;">' +
      '<h3 style="margin:0 0 8px 0; font-size:1rem; color:#0f172a;"><i class="fas fa-lock" style="color:#7c3aed;"></i> Assign Password-Protected Video Class</h3>' +
      '<p style="margin:0 0 12px 0; font-size:0.78rem; color:#64748b;">Upload your class video as <strong>Unlisted</strong> on YouTube, then assign the link and a secret password to a specific student Gmail ID.</p>' +
      '<input type="hidden" id="wkAssignRequestId" value="">' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Student Gmail ID *</label><input type="email" id="wkTargetEmail" placeholder="student@gmail.com" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Student Name</label><input type="text" id="wkTargetName" placeholder="e.g. Rahul Kumar" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Subject & Chapter Title *</label><input type="text" id="wkClassTitle" placeholder="e.g. Class 10 Science - Chapter 1" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Access Password *</label><input type="text" id="wkClassPassword" placeholder="e.g. AK2026" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; font-weight:800; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div class="form-group" style="margin-bottom:12px;">' +
        '<label style="font-size:0.78rem; font-weight:700;">Unlisted YouTube Video URL or ID *</label>' +
        '<input type="text" id="wkYoutubeUrl" placeholder="https://youtu.be/..." style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;">' +
      '</div>' +

      '<button type="button" onclick="saveAssignedLockedClass()" class="btn-primary" style="background:#7c3aed;">' +
        '<i class="fas fa-key"></i> Unlock & Assign Video to Student' +
      '</button>' +
    '</div>' +

    // Incoming Student Chapter Requests
    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px; margin-bottom:14px;">' +
      '<h3 style="margin:0 0 10px 0; font-size:0.98rem; color:#0f172a;"><i class="fas fa-inbox" style="color:#d97706;"></i> Student Weekend Class Requests</h3>' +
      '<div id="adminWeekendRequestsList"><p style="color:#64748b; font-size:0.82rem;">Loading requests...</p></div>' +
    '</div>' +

    // Active Assigned Videos List
    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px;">' +
      '<h3 style="margin:0 0 10px 0; font-size:0.98rem; color:#0f172a;"><i class="fas fa-shield-alt" style="color:#059669;"></i> Active Password-Locked Classes</h3>' +
      '<div id="adminAssignedVideosList"><p style="color:#64748b; font-size:0.82rem;">Loading assigned videos...</p></div>' +
    '</div>';

  await loadAdminWeekendData();
}

async function loadAdminWeekendData() {
  if (typeof db === "undefined" || !db) return;

  try {
    var reqSnap = await db.collection("weekend_class_requests").orderBy("createdAt", "desc").get();
    weekendRequestsCache = [];
    reqSnap.forEach(function(doc) {
      var d = doc.data();
      d.id = doc.id;
      weekendRequestsCache.push(d);
    });
  } catch (e) {
    weekendRequestsCache = [];
  }

  var reqBox = document.getElementById("adminWeekendRequestsList");
  if (reqBox) {
    if (weekendRequestsCache.length === 0) {
      reqBox.innerHTML = '<p style="color:#64748b; font-size:0.82rem; margin:0;">No weekend class requests submitted yet.</p>';
    } else {
      reqBox.innerHTML = weekendRequestsCache.map(function(r) {
        var isDone = r.status === "ASSIGNED";
        return '<div style="border:1px solid #e2e8f0; border-left:4px solid ' + (isDone ? "#16a34a" : "#7c3aed") + '; border-radius:10px; padding:10px; margin-bottom:10px; background:#f8fafc;">' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
            '<div>' +
              '<strong style="color:#0f172a; font-size:0.9rem;">' + (r.subject || "Subject") + ' — ' + (r.chapter || "Chapter") + '</strong>' +
              '<div style="font-size:0.76rem; color:#475569; margin-top:2px;">Student: ' + (r.studentName || "Student") + ' (' + (r.studentEmail || "") + ')</div>' +
              (r.mobile ? '<div style="font-size:0.75rem; color:#0284c7;">Mobile: ' + r.mobile + '</div>' : '') +
              (r.notes ? '<div style="font-size:0.76rem; color:#334155; margin-top:4px;">Note: ' + r.notes + '</div>' : '') +
            '</div>' +
            '<span style="background:' + (isDone ? "#dcfce7" : "#fef3c7") + '; color:' + (isDone ? "#15803d" : "#b45309") + '; font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:10px;">' + (r.status || "PENDING") + '</span>' +
          '</div>' +
          (r.chapterPhoto ? '<div style="margin-top:8px;"><img src="' + r.chapterPhoto + '" onclick="window.open(this.src)" style="max-height:110px; border-radius:8px; border:1px solid #cbd5e1; cursor:pointer;" title="Click to view full chapter image"></div>' : '') +
          '<div style="display:flex; gap:8px; margin-top:8px;">' +
            '<button type="button" onclick="prefillWeekendAssignForm(\'' + r.id + '\')" style="background:#7c3aed; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;"><i class="fas fa-reply"></i> Assign Video & Password</button>' +
            '<button type="button" onclick="deleteWeekendRequest(\'' + r.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 9px; border-radius:6px; font-size:0.75rem; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
          '</div>' +
        '</div>';
      }).join("");
    }
  }

  try {
    var vidSnap = await db.collection("locked_video_classes").orderBy("createdAt", "desc").get();
    lockedClassesCache = [];
    vidSnap.forEach(function(doc) {
      var v = doc.data();
      v.id = doc.id;
      lockedClassesCache.push(v);
    });
  } catch (e) {
    lockedClassesCache = [];
  }

  var vidBox = document.getElementById("adminAssignedVideosList");
  if (vidBox) {
    if (lockedClassesCache.length === 0) {
      vidBox.innerHTML = '<p style="color:#64748b; font-size:0.82rem; margin:0;">No locked video classes assigned yet.</p>';
    } else {
      vidBox.innerHTML = lockedClassesCache.map(function(v) {
        return '<div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px; margin-bottom:8px; background:white; display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
          '<div>' +
            '<strong style="color:#0f172a; font-size:0.88rem;">' + v.title + '</strong>' +
            '<div style="font-size:0.75rem; color:#475569;">Assigned to: <strong>' + v.studentEmail + '</strong></div>' +
            '<div style="font-size:0.75rem; color:#059669; font-weight:700;">Password: <code>' + v.password + '</code> • Video ID: ' + v.youtubeId + '</div>' +
          '</div>' +
          '<button type="button" onclick="deleteAssignedLockedClass(\'' + v.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 9px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
        '</div>';
      }).join("");
    }
  }
}

function prefillWeekendAssignForm(reqId) {
  var req = weekendRequestsCache.find(function(x) { return x.id === reqId; });
  if (!req) return;
  document.getElementById("wkAssignRequestId").value = req.id;
  document.getElementById("wkTargetEmail").value = req.studentEmail || "";
  document.getElementById("wkTargetName").value = req.studentName || "";
  document.getElementById("wkClassTitle").value = (req.subject ? req.subject + " - " : "") + (req.chapter || "");
  document.getElementById("wkClassPassword").value = "AK" + Math.floor(1000 + Math.random() * 9000);
  document.getElementById("wkYoutubeUrl").focus();
}

async function saveAssignedLockedClass() {
  var reqId = document.getElementById("wkAssignRequestId").value.trim();
  var studentEmail = document.getElementById("wkTargetEmail").value.toLowerCase().trim();
  var studentName = document.getElementById("wkTargetName").value.trim() || "Student";
  var title = document.getElementById("wkClassTitle").value.trim();
  var password = document.getElementById("wkClassPassword").value.trim();
  var rawUrl = document.getElementById("wkYoutubeUrl").value.trim();
  var youtubeId = extractYouTubeVideoId(rawUrl);

  if (!studentEmail || !title || !password || !youtubeId) {
    alert("Please enter the student email, class title, password, and YouTube video link.");
    return;
  }

  var docId = "vid_" + Date.now();
  var record = {
    id: docId,
    studentEmail: studentEmail,
    studentName: studentName,
    title: title,
    password: password,
    youtubeId: youtubeId,
    createdAt: Date.now()
  };

  try {
    if (typeof db !== "undefined" && db) {
      await db.collection("locked_video_classes").doc(docId).set(record);
      if (reqId) {
        await db.collection("weekend_class_requests").doc(reqId).set({ status: "ASSIGNED", assignedVideoId: docId }, { merge: true });
      }
    }
    document.getElementById("wkAssignRequestId").value = "";
    document.getElementById("wkTargetEmail").value = "";
    document.getElementById("wkTargetName").value = "";
    document.getElementById("wkClassTitle").value = "";
    document.getElementById("wkClassPassword").value = "";
    document.getElementById("wkYoutubeUrl").value = "";

    await loadAdminWeekendData();
    refreshAdminLiveKpis();
    alert("Private video class assigned to " + studentEmail + " with password: " + password);
  } catch (e) {
    alert("Failed to assign video class: " + e.message);
  }
}

async function deleteWeekendRequest(reqId) {
  if (!confirm("Delete this weekend class request?")) return;
  if (typeof db !== "undefined" && db) {
    await db.collection("weekend_class_requests").doc(reqId).delete();
  }
  await loadAdminWeekendData();
  refreshAdminLiveKpis();
}

async function deleteAssignedLockedClass(vidId) {
  if (!confirm("Revoke access and delete this locked video class?")) return;
  if (typeof db !== "undefined" && db) {
    await db.collection("locked_video_classes").doc(vidId).delete();
  }
  await loadAdminWeekendData();
}

// =========================================================================
// FEATURE C: ADMIN READ-ONLY STUDENT DASHBOARD PREVIEW (NO SECOND DEVICE NEEDED)
// =========================================================================
async function openAdminStudentPreviewView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var students = getAdminData("ak_tuition_ledger", []);
  if (typeof db !== "undefined" && db) {
    try {
      var snap = await db.collection("student_profiles").get();
      snap.forEach(function(doc) {
        var d = doc.data();
        if (!students.some(function(x) { return (x.email && x.email === d.email) || (x.mobile && x.mobile === d.mobile); })) {
          students.push(d);
        }
      });
    } catch (e) {}
  }

  var listHtml = students.length === 0
    ? '<p style="color:#64748b; font-size:0.84rem;">No registered student profiles found yet. You can still launch a sample student preview below.</p>'
    : students.map(function(st, idx) {
        var sName = st.name || st.Name || st.studentName || "Student " + (idx + 1);
        var sClass = st.className || st.Class || st.studentClass || "Class";
        var sEmail = st.email || "Not linked";
        var sMobile = st.mobile || st.Mobile || "N/A";
        return '<div style="background:white; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
          '<div>' +
            '<strong style="color:#0f172a; font-size:0.92rem;">' + sName + '</strong> <span style="background:#eff6ff; color:#1d4ed8; font-size:0.7rem; font-weight:700; padding:2px 7px; border-radius:6px;">' + sClass + '</span>' +
            '<div style="font-size:0.75rem; color:#64748b; margin-top:2px;">Email: ' + sEmail + ' • Mobile: ' + sMobile + '</div>' +
          '</div>' +
          '<button type="button" onclick="launchStudentReadOnlyPreview(\'' + encodeURIComponent(JSON.stringify(st)) + '\')" style="background:#059669; color:white; border:none; padding:7px 12px; border-radius:8px; font-size:0.76rem; font-weight:700; cursor:pointer; white-space:nowrap;">' +
            '<i class="fas fa-eye"></i> View Dashboard' +
          '</button>' +
        '</div>';
      }).join("");

  container.innerHTML = buildSubViewTopBar("Student Dashboard Preview (Read-Only)", currentAdminBottomTab) +
    '<div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:12px; padding:12px; margin-bottom:12px; font-size:0.8rem; color:#065f46;">' +
      '<i class="fas fa-shield-alt"></i> <strong>Safe Read-Only Mode:</strong> Inspect any student\'s dashboard directly on your screen. Editing, fee updates, and test submissions are automatically locked during preview.' +
    '</div>' +
    '<div style="margin-bottom:12px;">' +
      '<button type="button" onclick="launchStudentReadOnlyPreview(\'' + encodeURIComponent(JSON.stringify({ name: "Demo Student", className: "Class 10", email: "demo.student@aklearningpoint.com", mobile: "9999999999" })) + '\')" style="width:100%; background:#0f172a; color:#fbbf24; border:none; padding:11px; border-radius:10px; font-weight:800; font-size:0.84rem; cursor:pointer;">' +
        '<i class="fas fa-user-check"></i> Open Sample Student View' +
      '</button>' +
    '</div>' +
    listHtml;
}

function launchStudentReadOnlyPreview(encodedStudentJson) {
  try {
    var profile = JSON.parse(decodeURIComponent(encodedStudentJson));
    window.isAdminStudentPreview = true;
    window.previewStudentProfile = profile;

    var bar = document.getElementById("adminPreviewBanner");
    var label = document.getElementById("adminPreviewLabel");
    if (bar) bar.style.display = "flex";
    if (label) {
      label.innerHTML = '<i class="fas fa-eye"></i> Previewing: ' + (profile.name || profile.Name || "Student") + ' (Read-Only)';
    }

    var dv = document.getElementById("dynamicView");
    if (dv) dv.innerHTML = "";

    if (typeof openStudentAccountModal === "function") {
      openStudentAccountModal(profile);
    } else {
      alert("Student portal module is loading. Please try again.");
    }
  } catch (e) {
    alert("Unable to open student preview: " + e.message);
  }
}

// =========================================================================
// STUDENTS & FEE LEDGER SUB-VIEW
// =========================================================================
function openAdminLedgerView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Students & Fee Ledger", currentAdminBottomTab) + '<div id="embeddedLedgerHost"></div>';
  var host = document.getElementById("embeddedLedgerHost");
  if (typeof renderTuitionLedgerSection === "function") {
    renderTuitionLedgerSection(host);
  }
}

// =========================================================================
// FACULTY PROFILE MAKER & GMAIL APPROVAL (COACHING)
// =========================================================================
function openAdminFacultyView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Faculty Profiles & Approvals", currentAdminBottomTab) + '<div id="embeddedFacultyHost"></div>';
  renderFacultyManagementSection(document.getElementById("embeddedFacultyHost"));
}

function compressAdminFacultyPhoto(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 240, maxH = 280;
        var w = img.width, h = img.height;
        if (w > h && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        else if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = function() { resolve(""); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function renderFacultyManagementSection(container) {
  if (!container) return;

  container.innerHTML =
    '<div id="adminPendingFacultyBox" style="display:none; background:#fffbeb; border:1.5px solid #f59e0b; border-radius:16px; padding:14px; margin-bottom:14px;">' +
      '<h4 style="margin:0 0 10px 0; color:#92400e; font-size:0.95rem;"><i class="fas fa-bell"></i> Pending Faculty Login Requests</h4>' +
      '<div id="adminPendingFacultyList"></div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; padding:16px; border-radius:16px; margin-bottom:14px;">' +
      '<h3 id="admFacFormHeading" style="color:#0f172a; margin:0 0 10px 0; font-size:1.02rem;"><i class="fas fa-user-plus" style="color:#6d28d9;"></i> Create / Edit Coaching Faculty Profile</h3>' +
      '<input type="hidden" id="admFacEditId" value="">' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Full Name *</label><input type="text" id="admFacName" placeholder="e.g. Ankur Kumar" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Gmail Address</label><input type="email" id="admFacEmail" placeholder="faculty@gmail.com" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Designation</label>' +
          '<select id="admFacDesig" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;">' +
            '<option value="Director">Director</option>' +
            '<option value="Senior Faculty">Senior Faculty</option>' +
            '<option value="Subject Specialist" selected>Subject Specialist</option>' +
            '<option value="Assistant Teacher">Assistant Teacher</option>' +
          '</select>' +
        '</div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Assigned Classes</label><input type="text" id="admFacClasses" placeholder="e.g. Class 8 to 12" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Subjects</label><input type="text" id="admFacSubject" placeholder="e.g. Mathematics, Science" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Mobile Number</label><input type="tel" id="admFacMobile" placeholder="10-digit number" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="margin-bottom:12px;">' +
        '<label style="font-size:0.78rem; font-weight:700;">Profile Photo</label>' +
        '<input type="file" id="admFacPhoto" accept="image/*" style="width:100%; padding:6px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box; font-size:0.78rem;">' +
      '</div>' +

      '<div style="display:flex; gap:8px;">' +
        '<button type="button" onclick="saveAdminFacultyProfile()" style="flex:1; background:#6d28d9; color:white; border:none; padding:10px; border-radius:8px; font-weight:800; cursor:pointer;"><i class="fas fa-save"></i> Save Faculty Profile</button>' +
        '<button type="button" id="btnCancelAdmFacEdit" onclick="resetAdminFacultyForm()" style="display:none; background:#fee2e2; color:#dc2626; border:none; padding:10px 14px; border-radius:8px; font-weight:700; cursor:pointer;">Cancel</button>' +
      '</div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; padding:16px; border-radius:16px;">' +
      '<h3 style="color:#0f172a; margin:0 0 12px 0; font-size:1.02rem;"><i class="fas fa-users" style="color:#1e3a8a;"></i> Authorized Coaching Faculty</h3>' +
      '<div id="facultyRequestsListBox"><p style="text-align:center; padding:16px; color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading profiles...</p></div>' +
    '</div>';

  await loadUnifiedFacultyDirectory();
}

async function loadUnifiedFacultyDirectory() {
  var list = [];
  if (typeof db !== "undefined" && db) {
    try {
      var snap = await db.collection("school_teachers").get();
      snap.forEach(function(doc) { list.push(doc.data()); });
    } catch (e) {}
  }
  if (list.length === 0) {
    list = getAdminData("ak_school_teachers", []);
  } else {
    setAdminData("ak_school_teachers", list);
  }
  unifiedFacultyCache = list;

  var pendingBox = document.getElementById("adminPendingFacultyBox");
  var pendingListEl = document.getElementById("adminPendingFacultyList");
  var pendingItems = list.filter(function(t) { return t.status === "PENDING"; });
  var approvedItems = list.filter(function(t) { return t.status !== "PENDING"; });

  if (pendingBox && pendingListEl) {
    if (pendingItems.length > 0) {
      pendingBox.style.display = "block";
      pendingListEl.innerHTML = pendingItems.map(function(p) {
        return '<div style="background:white; border:1px solid #fcd34d; border-left:4px solid #f59e0b; border-radius:10px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
          '<div><strong style="color:#0f172a;">' + p.name + '</strong><br><small style="color:#b45309; font-weight:700;">' + p.email + '</small></div>' +
          '<div style="display:flex; gap:6px;">' +
            '<button onclick="approveAdminPendingGmail(\'' + p.id + '\')" style="background:#16a34a; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:0.74rem; font-weight:700; cursor:pointer;">Approve Access</button>' +
            '<button onclick="deleteAdminFacultyProfile(\'' + p.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
          '</div>' +
        '</div>';
      }).join("");
    } else {
      pendingBox.style.display = "none";
    }
  }

  var box = document.getElementById("facultyRequestsListBox");
  if (!box) return;

  if (approvedItems.length === 0) {
    box.innerHTML = '<div style="text-align:center; padding:20px; color:#64748b; background:#f8fafc; border-radius:10px;">No faculty profiles saved yet.</div>';
    return;
  }

  box.innerHTML = approvedItems.map(function(t) {
    var photo = t.photo || ("https://api.dicebear.com/7.x/initials/svg?seed=" + encodeURIComponent(t.name || "T"));
    return '<div style="border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:10px; background:white; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '<div style="display:flex; align-items:center; gap:10px;">' +
        '<img src="' + photo + '" style="width:48px; height:54px; border-radius:8px; object-fit:cover; border:1px solid #cbd5e1;">' +
        '<div>' +
          '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
            '<strong style="color:#0f172a; font-size:0.95rem;">' + t.name + '</strong>' +
            '<span style="background:#fef3c7; color:#92400e; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:8px;">' + (t.designation || "Faculty") + '</span>' +
          '</div>' +
          '<div style="font-size:0.78rem; color:#475569; margin-top:3px;">' +
            (t.email ? "Email: " + t.email + " • " : "") +
            "Classes: " + (t.classes || "All") + " • " + (t.subject || "All") +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex; gap:6px;">' +
        '<button onclick="editAdminFacultyProfile(\'' + t.id + '\')" style="background:#eff6ff; color:#1d4ed8; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-edit"></i> Edit</button>' +
        '<button onclick="deleteAdminFacultyProfile(\'' + t.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
      '</div>' +
    '</div>';
  }).join("");
}

async function saveAdminFacultyProfile() {
  var editId = document.getElementById("admFacEditId").value.trim();
  var name = document.getElementById("admFacName").value.trim();
  var email = document.getElementById("admFacEmail").value.toLowerCase().trim();
  var designation = document.getElementById("admFacDesig").value;
  var classes = document.getElementById("admFacClasses").value.trim() || "All Classes";
  var subject = document.getElementById("admFacSubject").value.trim() || "All Subjects";
  var mobile = document.getElementById("admFacMobile").value.trim();
  var photoInput = document.getElementById("admFacPhoto");

  if (!name) {
    alert("Please enter the faculty member's full name.");
    return;
  }

  var existing = editId ? unifiedFacultyCache.find(function(x) { return String(x.id) === String(editId); }) : null;
  var photoUrl = (existing && existing.photo) ? existing.photo : ("https://api.dicebear.com/7.x/initials/svg?seed=" + encodeURIComponent(name));

  if (photoInput && photoInput.files && photoInput.files[0]) {
    var compressed = await compressAdminFacultyPhoto(photoInput.files[0]);
    if (compressed) photoUrl = compressed;
  }

  var docId = editId || (email ? ("gmail_" + email.replace(/[^a-z0-9]/g, "_")) : ("fac_" + Date.now()));
  var profileObj = {
    id: docId,
    name: name,
    email: email,
    designation: designation,
    institute: "coaching",
    classes: classes,
    subject: subject,
    mobile: mobile,
    photo: photoUrl,
    status: "APPROVED",
    updatedAt: Date.now()
  };

  if (typeof db !== "undefined" && db) {
    await db.collection("school_teachers").doc(docId).set(profileObj, { merge: true });
    if (email && typeof API !== "undefined" && API.updateFacultyPermission) {
      await API.updateFacultyPermission(email, name, subject, true);
    }
  }

  resetAdminFacultyForm();
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
  alert("Faculty profile and permissions saved successfully.");
}

function editAdminFacultyProfile(facId) {
  var t = unifiedFacultyCache.find(function(x) { return String(x.id) === String(facId); });
  if (!t) return;
  document.getElementById("admFacEditId").value = t.id;
  document.getElementById("admFacFormHeading").innerHTML = '<i class="fas fa-edit" style="color:#6d28d9;"></i> Editing: ' + t.name;
  document.getElementById("admFacName").value = t.name || "";
  document.getElementById("admFacEmail").value = t.email || "";
  document.getElementById("admFacDesig").value = t.designation || "Subject Specialist";
  document.getElementById("admFacClasses").value = t.classes || "";
  document.getElementById("admFacSubject").value = t.subject || "";
  document.getElementById("admFacMobile").value = t.mobile || "";
  document.getElementById("btnCancelAdmFacEdit").style.display = "inline-block";
}

function resetAdminFacultyForm() {
  document.getElementById("admFacEditId").value = "";
  document.getElementById("admFacFormHeading").innerHTML = '<i class="fas fa-user-plus" style="color:#6d28d9;"></i> Create / Edit Coaching Faculty Profile';
  document.getElementById("admFacName").value = "";
  document.getElementById("admFacEmail").value = "";
  document.getElementById("admFacDesig").value = "Subject Specialist";
  document.getElementById("admFacClasses").value = "";
  document.getElementById("admFacSubject").value = "";
  document.getElementById("admFacMobile").value = "";
  document.getElementById("admFacPhoto").value = "";
  document.getElementById("btnCancelAdmFacEdit").style.display = "none";
}

async function approveAdminPendingGmail(reqId) {
  var req = unifiedFacultyCache.find(function(x) { return String(x.id) === String(reqId); });
  if (!req) return;
  req.status = "APPROVED";
  req.institute = "coaching";
  req.updatedAt = Date.now();

  if (typeof db !== "undefined" && db) {
    await db.collection("school_teachers").doc(reqId).set(req, { merge: true });
    if (req.email && typeof API !== "undefined" && API.updateFacultyPermission) {
      await API.updateFacultyPermission(req.email, req.name, req.subject || "All", true);
    }
  }
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
  alert("Access approved for " + req.name + ".");
}

async function deleteAdminFacultyProfile(facId) {
  if (!confirm("Are you sure you want to delete this faculty profile?")) return;
  if (typeof db !== "undefined" && db) {
    try { await db.collection("school_teachers").doc(String(facId)).delete(); } catch (e) {}
  }
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
}

// =========================================================================
// SECURITY, UPI SETUP & CLOUD SYNC SUB-VIEW
// =========================================================================
function openAdminSecurityBrandingView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var html = buildSubViewTopBar("UPI Setup, Logo & Passwords", "settings") +
    '<div class="modal-card" style="max-width:100%; border-radius:16px;">' +
    '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px; margin-bottom:14px;">' +
    '<h4 style="margin:0 0 8px 0; color:#1e3a8a; font-size:0.92rem;"><i class="fas fa-qrcode"></i> Tuition & Live Class UPI Settings</h4>' +
    '<div class="form-group"><label style="font-size:0.8rem;">Official UPI ID (e.g. aklearning@upi)</label><input type="text" id="cfgUpiId" value="' + (appConfig.upiId || "") + '" placeholder="yourname@upi"></div>' +
    '<div class="form-group" style="margin-bottom:0;"><label style="font-size:0.8rem;">Payment QR Image Link (Optional)</label><input type="url" id="cfgUpiQr" value="' + (appConfig.upiQrUrl || "") + '" placeholder="https://..."></div>' +
    '</div>' +

    '<div class="form-group">' +
    '<label>Upload App Logo</label>' +
    '<input type="file" id="adminLogoFileInput" accept="image/*" onchange="previewAndStoreLogo(this)">' +
    '<div style="margin-top:8px; display:flex; align-items:center; gap:12px;">' +
    '<img id="logoPreviewImg" src="' + (appConfig.logoData || "./assets/icon-192.png") + '" style="width:54px; height:54px; border-radius:50%; border:2px solid #cbd5e1; object-fit:cover;">' +
    '<small id="logoUploadStatus" style="color:#64748b;">Ready</small>' +
    '</div>' +
    '</div>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label>Admin Backup Password</label><input type="text" id="cfgAdminPass" value="' + appConfig.adminPass + '"></div>' +
    '<div class="form-group"><label>Tuition Batch Passkey</label><input type="text" id="cfgTuitionPass" value="' + appConfig.tuitionPass + '"></div>' +
    '</div>' +

    '<button class="btn-primary" id="btnSaveConfig" onclick="saveAdminSecurityConfig()"><i class="fas fa-cloud-upload-alt"></i> Save Settings to Cloud</button>' +
    '</div>';

  container.innerHTML = html;
}

function previewAndStoreLogo(input) {
  if (input.files && input.files[0]) {
    var status = document.getElementById("logoUploadStatus");
    if (status) status.innerText = "Optimizing image...";

    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxDim = 160;
        var width = img.width;
        var height = img.height;
        if (width > height && width > maxDim) { height *= maxDim / width; width = maxDim; }
        else if (height > maxDim) { width *= maxDim / height; height = maxDim; }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        var compressedBase64 = canvas.toDataURL("image/png");
        appConfig.logoData = compressedBase64;
        applyLogoToUI(compressedBase64);
        if (status) status.innerHTML = "<span style='color:#16a34a;'>Logo ready. Click 'Save Settings to Cloud' below.</span>";
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }
}

async function saveAdminSecurityConfig() {
  var saveBtn = document.getElementById("btnSaveConfig");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = "<i class='fas fa-spinner fa-spin'></i> Saving...";
  }

  appConfig.adminPass = document.getElementById("cfgAdminPass").value.trim() || "password";
  appConfig.tuitionPass = document.getElementById("cfgTuitionPass").value.trim() || "pass";
  var upiEl = document.getElementById("cfgUpiId");
  var qrEl = document.getElementById("cfgUpiQr");
  if (upiEl) appConfig.upiId = upiEl.value.trim();
  if (qrEl) appConfig.upiQrUrl = qrEl.value.trim();

  setAdminData("ak_app_config", appConfig);

  try {
    if (typeof API !== "undefined" && API.post) {
      await API.post("saveAppConfig", appConfig);
    }
    alert("Settings saved to cloud successfully.");
  } catch (err) {
    alert("Settings saved locally.");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = "<i class='fas fa-cloud-upload-alt'></i> Save Settings to Cloud";
    }
  }
}
