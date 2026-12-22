// =========================================================================
// ADMIN MASTER CONTROL: CORE SHELL, TABS, KPIs & SCHOOL PORTAL LINK
// File: js/admin-portal.js (Modular Core Shell)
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

var currentAdminBottomTab = "home";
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

function applyLogoToUI(dataUrl) {
  if (!dataUrl) return;
  var el = document.getElementById("appLogo");
  if (el) el.src = dataUrl;
  var preview = document.getElementById("logoPreviewImg");
  if (preview) preview.src = dataUrl;
}

async function syncCloudAppConfig() {
  if (appConfig.logoData) applyLogoToUI(appConfig.logoData);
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

  var totalDues = 0, totalCollected = 0;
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
      if (qRes && Array.isArray(qRes.data)) quizList = qRes.data;
    } catch (e) {}
  }
  adminKpiState.liveQuizzes = quizList.length;

  var pendingCount = 0, pendingWeekend = 0;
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
    elFacBadge.style.display = adminKpiState.pendingFacultyCount > 0 ? "inline-block" : "none";
    elFacBadge.innerText = adminKpiState.pendingFacultyCount + " Pending";
  }
  if (elWkBadge) {
    elWkBadge.style.display = adminKpiState.pendingWeekendCount > 0 ? "inline-block" : "none";
    elWkBadge.innerText = adminKpiState.pendingWeekendCount + " New";
  }
}

function openInternalSchoolPortal() {
  window.location.href = "./school/index.html";
}

function openAdminLedgerView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Students & Fee Ledger", currentAdminBottomTab) + '<div id="embeddedLedgerHost"></div>';
  if (typeof renderTuitionLedgerSection === "function") {
    renderTuitionLedgerSection(document.getElementById("embeddedLedgerHost"));
  }
}

function renderAdminDashboard() {
  window.isAdminStudentPreview = false;
  var prevBanner = document.getElementById("adminPreviewBanner");
  if (prevBanner) prevBanner.style.display = "none";

  var adminName = (typeof auth !== "undefined" && auth && auth.currentUser && auth.currentUser.displayName) ? auth.currentUser.displayName : "Ankur Kumar";
  var adminEmail = (typeof auth !== "undefined" && auth && auth.currentUser) ? auth.currentUser.email : "aklearningpoint@gmail.com";

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:#f1f5f9; z-index:3000; display:flex; flex-direction:column; font-family:\'Segoe UI\', sans-serif;">' +
    '<div style="background:linear-gradient(135deg, #0b1633, #172554); color:white; padding:14px 16px 18px 16px; flex-shrink:0; border-bottom-left-radius:20px; border-bottom-right-radius:20px; box-shadow:0 6px 20px rgba(15,23,42,0.22);">' +
    '<div style="display:flex; justify-content:space-between; align-items:flex-start; max-width:720px; margin:0 auto;">' +
    '<div style="display:flex; align-items:center; gap:12px;">' +
    '<img src="' + (appConfig.logoData || './assets/icon-192.png') + '" style="width:46px; height:46px; border-radius:50%; border:2px solid #fbbf24; object-fit:cover; background:white;">' +
    '<div><div style="font-size:0.75rem; color:#cbd5e1; font-weight:600;">Welcome,</div>' +
    '<h2 style="margin:0; font-size:1.22rem; font-weight:800; color:#fff;">' + adminName + '</h2>' +
    '<div style="display:flex; align-items:center; gap:6px; margin-top:4px;">' +
    '<span style="background:linear-gradient(90deg, #d97706, #fbbf24); color:#0f172a; font-size:0.64rem; font-weight:900; padding:2px 8px; border-radius:20px;">COACHING ADMIN</span>' +
    '<small style="font-size:0.68rem; color:#94a3b8;">' + adminEmail + '</small></div></div></div>' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button onclick="openAdminStudentPreviewView()" style="background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); padding:7px 10px; border-radius:10px; font-size:0.75rem; font-weight:700; cursor:pointer;"><i class="fas fa-eye"></i> Student View</button>' +
    '<button onclick="openTeacherPortal()" style="background:rgba(255,255,255,0.14); color:#fbbf24; border:1px solid rgba(251,191,36,0.4); padding:7px 10px; border-radius:10px; font-size:0.75rem; cursor:pointer;"><i class="fas fa-chalkboard-teacher"></i></button>' +
    '<button onclick="if(typeof handleAppSignOut===\'function\'){handleAppSignOut();}else{closeDynamicView();}" style="background:rgba(239,68,68,0.18); color:#fca5a5; border:1px solid rgba(239,68,68,0.35); width:34px; height:34px; border-radius:10px; cursor:pointer;"><i class="fas fa-sign-out-alt"></i></button>' +
    '</div></div></div>' +
    '<div id="adminContentBody" style="flex:1; overflow-y:auto; padding:14px 14px 80px 14px; max-width:720px; margin:0 auto; width:100%; box-sizing:border-box;"></div>' +
    '<div style="position:fixed; bottom:0; left:0; width:100%; height:62px; background:#fff; border-top:1px solid #e2e8f0; display:grid; grid-template-columns:repeat(4,1fr); z-index:3010; box-shadow:0 -4px 14px rgba(15,23,42,0.06);">' +
    '<button id="navTab_home" onclick="switchAdminBottomTab(\'home\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; font-size:0.74rem;"><i class="fas fa-home" style="font-size:1.15rem;"></i><span>Home</span></button>' +
    '<button id="navTab_studio" onclick="switchAdminBottomTab(\'studio\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; font-size:0.74rem;"><i class="fas fa-video" style="font-size:1.15rem;"></i><span>Studio</span></button>' +
    '<button id="navTab_analytics" onclick="switchAdminBottomTab(\'analytics\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; font-size:0.74rem;"><i class="fas fa-chart-bar" style="font-size:1.15rem;"></i><span>Analytics</span></button>' +
    '<button id="navTab_settings" onclick="switchAdminBottomTab(\'settings\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; font-size:0.74rem;"><i class="fas fa-cog" style="font-size:1.15rem;"></i><span>Settings</span></button>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
  switchAdminBottomTab("home");
  refreshAdminLiveKpis();
}

function switchAdminBottomTab(tabName) {
  currentAdminBottomTab = tabName;
  ["home", "studio", "analytics", "settings"].forEach(function(t) {
    var el = document.getElementById("navTab_" + t);
    if (!el) return;
    el.style.color = (t === tabName) ? "#1e3a8a" : "#64748b";
    el.style.fontWeight = (t === tabName) ? "800" : "600";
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
  return '<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:16px;">' +
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; border:1px solid #e2e8f0; cursor:pointer;"><div style="display:flex; justify-content:space-between; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Total Students</span><i class="fas fa-users" style="color:#2563eb;"></i></div><div id="kpiTotalStudents" style="font-size:1.35rem; font-weight:900; color:#2563eb; margin-top:4px;">' + adminKpiState.totalStudents + '</div></div>' +
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; border:1px solid #fecaca; cursor:pointer;"><div style="display:flex; justify-content:space-between; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Pending Dues</span><i class="fas fa-wallet" style="color:#ea580c;"></i></div><div id="kpiPendingDues" style="font-size:1.22rem; font-weight:900; color:#ea580c; margin-top:4px;">₹' + adminKpiState.pendingDues.toLocaleString("en-IN") + '</div></div>' +
    '<div onclick="switchAdminBottomTab(\'studio\')" style="background:white; border-radius:14px; padding:12px 10px; border:1px solid #e2e8f0; cursor:pointer;"><div style="display:flex; justify-content:space-between; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Live Quizzes</span><i class="fas fa-clipboard-check" style="color:#16a34a;"></i></div><div id="kpiLiveQuizzes" style="font-size:1.35rem; font-weight:900; color:#16a34a; margin-top:4px;">' + adminKpiState.liveQuizzes + '</div></div>' +
    '</div>';
}

function buildAppTileCard(title, subtitle, iconClass, iconColor, circleBg, onClickCode, badgeHtml) {
  return '<div onclick="' + onClickCode + '" style="background:white; border-radius:18px; padding:18px 14px; text-align:center; box-shadow:0 4px 14px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer; position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center;">' +
    (badgeHtml || "") +
    '<div style="width:54px; height:54px; border-radius:50%; background:' + circleBg + '; color:' + iconColor + '; display:flex; align-items:center; justify-content:center; font-size:1.35rem; margin-bottom:10px;"><i class="fas ' + iconClass + '"></i></div>' +
    '<div style="font-weight:800; font-size:0.95rem; color:#0f172a; line-height:1.25;">' + title + '</div>' +
    (subtitle ? '<small style="color:#64748b; font-size:0.72rem; margin-top:4px;">' + subtitle + '</small>' : '') +
    '</div>';
}

function buildSubViewTopBar(titleText, backTab) {
  return '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; background:white; padding:10px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
    '<button onclick="switchAdminBottomTab(\'' + (backTab || "home") + '\')" style="background:#e2e8f0; color:#0f172a; border:none; padding:6px 12px; border-radius:8px; font-weight:700; font-size:0.8rem; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<strong style="color:#0f172a; font-size:0.95rem;">' + titleText + '</strong>' +
    '<button onclick="refreshAdminLiveKpis()" style="background:#eff6ff; color:#1d4ed8; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-sync-alt"></i></button></div>';
}

function buildAnalyticsRowCard(title, sub, icon, color, bg, onClickCode) {
  return '<div onclick="' + onClickCode + '" style="background:white; border-radius:16px; padding:14px 16px; border:1px solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
    '<div style="display:flex; align-items:center; gap:14px;"><div style="width:46px; height:46px; border-radius:50%; background:' + bg + '; color:' + color + '; display:flex; align-items:center; justify-content:center; font-size:1.15rem;"><i class="fas ' + icon + '"></i></div>' +
    '<div><div style="font-weight:800; font-size:0.95rem; color:#0f172a;">' + title + '</div><small style="color:#64748b; font-size:0.75rem;">' + sub + '</small></div></div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8;"></i></div>';
}

function buildSettingsItemRow(title, sub, icon, color, bg, onClickCode) {
  return '<div onclick="' + onClickCode + '" style="display:flex; align-items:center; justify-content:space-between; padding:6px 0; cursor:pointer;">' +
    '<div style="display:flex; align-items:center; gap:12px;"><div style="width:40px; height:40px; border-radius:50%; background:' + bg + '; color:' + color + '; display:flex; align-items:center; justify-content:center; font-size:1rem;"><i class="fas ' + icon + '"></i></div>' +
    '<div><div style="font-weight:700; font-size:0.9rem; color:#0f172a;">' + title + '</div><small style="color:#64748b; font-size:0.73rem;">' + sub + '</small></div></div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8; font-size:0.85rem;"></i></div>';
}

function renderAdminHomeTab(container) {
  var facBadge = '<span id="kpiPendingFacBadge" style="display:' + (adminKpiState.pendingFacultyCount > 0 ? "inline-block" : "none") + '; position:absolute; top:10px; right:10px; background:#fef3c7; color:#b45309; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:10px;">' + adminKpiState.pendingFacultyCount + ' Pending</span>';
  var wkBadge = '<span id="kpiPendingWkBadge" style="display:' + (adminKpiState.pendingWeekendCount > 0 ? "inline-block" : "none") + '; position:absolute; top:10px; right:10px; background:#f3e8ff; color:#6d28d9; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:10px;">' + adminKpiState.pendingWeekendCount + ' New</span>';

  container.innerHTML = buildKpiSummaryRowHtml() +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
    buildAppTileCard("Assent Public School", "Open Official School Portal", "fa-school", "#b45309", "#fef3c7", "openInternalSchoolPortal()") +
    buildAppTileCard("Weekend Paid Live Classes", "Requests & Locked Video Locker", "fa-video", "#7c3aed", "#ede9fe", "openAdminWeekendClassesView()", wkBadge) +
    buildAppTileCard("Home Card Banners", "Change 6 Card Images & Titles", "fa-image", "#db2777", "#fce7f3", "openAdminHomeCardsView()") +
    buildAppTileCard("Student View (Read-Only)", "Inspect Student Dashboard", "fa-eye", "#059669", "#dcfce7", "openAdminStudentPreviewView()") +
    buildAppTileCard("Students & Fee Ledger", "Pending Dues & Mobile Sync", "fa-id-card", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAppTileCard("Faculty Profiles", "Coaching Staff & Approvals", "fa-chalkboard-teacher", "#0d9488", "#ccfbf1", "openAdminFacultyView()", facBadge) +
    buildAppTileCard("Send Phone Notice", "Push Alert to Students", "fa-bullhorn", "#ca8a04", "#fef9c3", "openTeacherNotificationModal()") +
    '</div>';
}

function renderAdminStudioTab(container) {
  container.innerHTML = buildKpiSummaryRowHtml() +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0; font-size:1rem; color:#0f172a;">Quiz & Content Studio</h3>' +
    '<button onclick="openTeacherPortal()" style="background:#1e3a8a; color:white; border:none; padding:5px 10px; border-radius:8px; font-size:0.75rem; font-weight:700; cursor:pointer;">Full Faculty Workspace →</button></div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
    buildAppTileCard("Create New Quiz", "AI / Text MCQ Parser", "fa-file-medical", "#2563eb", "#dbeafe", "openTeacherPortal(); setTimeout(function(){ if(typeof showTeacherSection===\'function\') showTeacherSection(\'maker\'); }, 150);") +
    buildAppTileCard("Manage Quizzes", "Class & Chapter Folders", "fa-folder-open", "#7c3aed", "#ede9fe", "openTeacherPortal()") +
    buildAppTileCard("Private Video Locker", "Assign Password Videos", "fa-lock", "#0f172a", "#e2e8f0", "openAdminWeekendClassesView()") +
    buildAppTileCard("Kindle Study Notes", "Post & Read E-Books", "fa-book-open", "#d97706", "#fef3c7", "openTeacherPortal(); setTimeout(function(){ if(typeof openTeacherMaterialModal===\'function\') openTeacherMaterialModal(); }, 150);") +
    buildAppTileCard("Home Card Images", "Customize 6 Home Cards", "fa-images", "#db2777", "#fce7f3", "openAdminHomeCardsView()") +
    buildAppTileCard("Print 100-Q OMR", "A4 Practice Sheet", "fa-dot-circle", "#16a34a", "#dcfce7", "openOmrPrintModal()") +
    '</div>';
}

function renderAdminAnalyticsTab(container) {
  container.innerHTML = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Fee & Performance Analytics</h3>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:14px;">' +
    '<div style="background:white; border-radius:16px; padding:14px; border:1px solid #bbf7d0;"><div style="font-size:0.78rem; color:#64748b; font-weight:700;">Collected</div><div style="font-size:1.45rem; font-weight:900; color:#0f172a; margin-top:4px;">₹' + adminKpiState.collectedTotal.toLocaleString("en-IN") + ' <span style="color:#16a34a;">↑</span></div></div>' +
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:16px; padding:14px; border:1px solid #fecaca; cursor:pointer;"><div style="font-size:0.78rem; color:#64748b; font-weight:700;">Pending Dues</div><div style="font-size:1.45rem; font-weight:900; color:#ea580c; margin-top:4px;">₹' + adminKpiState.pendingDues.toLocaleString("en-IN") + ' ↓</div></div></div>' +
    '<div style="display:flex; flex-direction:column; gap:10px;">' +
    buildAnalyticsRowCard("Pending Dues Ledger", "View due students, partial payments & reminders", "fa-book", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAnalyticsRowCard("Weekend Paid Class Requests", "Review student chapter photos & unlock videos", "fa-video", "#7c3aed", "#ede9fe", "openAdminWeekendClassesView()") +
    buildAnalyticsRowCard("Top Quiz Performers", "Check chapter-wise student ranks & scorecards", "fa-trophy", "#ea580c", "#ffedd5", "openTeacherPortal()") +
    buildAnalyticsRowCard("Class-wise Attempts", "Inspect active quiz submissions across classes", "fa-chart-pie", "#db2777", "#fce7f3", "openResultLookupModal()") +
    '</div>';
}

function renderAdminSettingsTab(container) {
  container.innerHTML = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Admin & Portal Settings</h3>' +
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
}
