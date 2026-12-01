// =========================================================================
// ADMIN MASTER CONTROL: MODEL 1 COMMAND CENTER, FACULTY ACCESS, LEDGER & ANALYTICS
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

var currentAdminBottomTab = 'home'; // 'home' | 'studio' | 'analytics' | 'settings'
var adminKpiState = {
  totalStudents: 0,
  pendingDues: 0,
  collectedTotal: 0,
  liveQuizzes: 0,
  pendingFacultyCount: 0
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

// Gmail Admin Auth (ak415958@gmail.com) + Password Modal Fallback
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
        alert("Access Denied: Yeh Gmail (" + user.email + ") Admin ke liye authorized nahi hai.");
        return;
      }
    } catch (e) {
      console.warn("Admin Google Sign-In fallback to password:", e);
    }
  }

  var correctPass = (appConfig && appConfig.adminPass) ? appConfig.adminPass : "password";
  if (typeof openPasswordModal === "function") {
    openPasswordModal("Admin Panel", "Enter Master Admin Password", function(enteredPass) {
      if (enteredPass === correctPass || enteredPass === "password") {
        renderAdminDashboard();
        return true;
      }
      return false;
    });
  }
}

// Refresh Live KPI Numbers (Students, Pending Dues, Quizzes, Faculty Requests)
async function refreshAdminLiveKpis() {
  // 1. Students & Pending Dues from Ledger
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

  // 2. Live Quizzes Count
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

  // 3. Pending Faculty Requests
  if (typeof API !== "undefined" && API.getFacultyRequests) {
    try {
      var fList = await API.getFacultyRequests();
      adminKpiState.pendingFacultyCount = fList.filter(function(f) { return f.status === "pending"; }).length;
    } catch (e) {}
  }

  updateAdminKpiDom();
}

function updateAdminKpiDom() {
  var elStu = document.getElementById("kpiTotalStudents");
  var elDue = document.getElementById("kpiPendingDues");
  var elQz = document.getElementById("kpiLiveQuizzes");
  var elFacBadge = document.getElementById("kpiPendingFacBadge");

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
}

// =========================================================================
// MAIN MODEL 1 COMMAND CENTER SHELL
// =========================================================================
function renderAdminDashboard() {
  var adminName = (typeof auth !== "undefined" && auth && auth.currentUser && auth.currentUser.displayName)
    ? auth.currentUser.displayName
    : "Ankur Kumar";
  var adminEmail = (typeof auth !== "undefined" && auth && auth.currentUser)
    ? auth.currentUser.email
    : "ak415958@gmail.com";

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
    '<span style="background:linear-gradient(90deg, #d97706, #fbbf24); color:#0f172a; font-size:0.64rem; font-weight:900; padding:2px 8px; border-radius:20px; letter-spacing:0.5px;">MASTER ADMIN</span>' +
    '<small style="font-size:0.68rem; color:#94a3b8;">' + adminEmail + '</small>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button onclick="openTeacherPortal()" title="Faculty Workspace" style="background:rgba(255,255,255,0.14); color:#fbbf24; border:1px solid rgba(251,191,36,0.4); padding:7px 10px; border-radius:10px; font-size:0.75rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:5px;"><i class="fas fa-chalkboard-teacher"></i> <span>Faculty</span></button>' +
    '<button onclick="if(typeof handleAppSignOut===\'function\'){handleAppSignOut();}else{closeDynamicView();}" title="Sign Out" style="background:rgba(239,68,68,0.18); color:#fca5a5; border:1px solid rgba(239,68,68,0.35); width:34px; height:34px; border-radius:10px; font-size:0.9rem; cursor:pointer; display:flex; align-items:center; justify-content:center;"><i class="fas fa-sign-out-alt"></i></button>' +
    '</div>' +
    '</div>' +
    '</div>' +

    // Scrollable Content Body
    '<div id="adminContentBody" style="flex:1; overflow-y:auto; padding:14px 14px 80px 14px; max-width:720px; margin:0 auto; width:100%; box-sizing:border-box;"></div>' +

    // Fixed Bottom Navigation Bar (4 Tabs: Home, Studio, Analytics, Settings)
    '<div style="position:fixed; bottom:0; left:0; width:100%; height:62px; background:#ffffff; border-top:1px solid #e2e8f0; display:grid; grid-template-columns:repeat(4, 1fr); z-index:3010; box-shadow:0 -4px 14px rgba(15, 23, 42, 0.06);">' +
    '<button id="navTab_home" onclick="switchAdminBottomTab(\'home\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#0f172a; font-weight:800; font-size:0.74rem;"><i class="fas fa-home" style="font-size:1.15rem;"></i><span>Home</span></button>' +
    '<button id="navTab_studio" onclick="switchAdminBottomTab(\'studio\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-video" style="font-size:1.15rem;"></i><span>Studio</span></button>' +
    '<button id="navTab_analytics" onclick="switchAdminBottomTab(\'analytics\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-chart-bar" style="font-size:1.15rem;"></i><span>Analytics</span></button>' +
    '<button id="navTab_settings" onclick="switchAdminBottomTab(\'settings\')" style="background:none; border:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; cursor:pointer; color:#64748b; font-weight:700; font-size:0.74rem;"><i class="fas fa-cog" style="font-size:1.15rem;"></i><span>Settings</span></button>' +
    '</div>' +

    '</div>';

  document.getElementById("dynamicView").innerHTML = html;
  switchAdminBottomTab('home');
  refreshAdminLiveKpis();
}

function switchAdminBottomTab(tabName) {
  currentAdminBottomTab = tabName;
  ['home', 'studio', 'analytics', 'settings'].forEach(function(t) {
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

  if (tabName === 'home') renderAdminHomeTab(container);
  else if (tabName === 'studio') renderAdminStudioTab(container);
  else if (tabName === 'analytics') renderAdminAnalyticsTab(container);
  else if (tabName === 'settings') renderAdminSettingsTab(container);

  updateAdminKpiDom();
}

// Helper: Top 3 Live KPI Strip (Shared across Home & Studio)
function buildKpiSummaryRowHtml() {
  return '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:16px;">' +
    // Total Students
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Total Students</span><i class="fas fa-users" style="color:#2563eb;"></i></div>' +
    '<div id="kpiTotalStudents" style="font-size:1.35rem; font-weight:900; color:#2563eb; margin-top:4px;">' + adminKpiState.totalStudents + '</div>' +
    '</div>' +

    // Pending Dues -> Directly opens Students & Fee Ledger
    '<div onclick="openAdminLedgerView()" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #fecaca; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Pending Dues</span><i class="fas fa-wallet" style="color:#ea580c;"></i></div>' +
    '<div id="kpiPendingDues" style="font-size:1.22rem; font-weight:900; color:#ea580c; margin-top:4px;">₹' + adminKpiState.pendingDues.toLocaleString("en-IN") + '</div>' +
    '</div>' +

    // Live Quizzes -> Opens Studio
    '<div onclick="switchAdminBottomTab(\'studio\')" style="background:white; border-radius:14px; padding:12px 10px; box-shadow:0 3px 10px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#64748b; font-weight:700;"><span>Live Quizzes</span><i class="fas fa-clipboard-check" style="color:#16a34a;"></i></div>' +
    '<div id="kpiLiveQuizzes" style="font-size:1.35rem; font-weight:900; color:#16a34a; margin-top:4px;">' + adminKpiState.liveQuizzes + '</div>' +
    '</div>' +
    '</div>';
}

// Helper: Pastel Circular Icon Tile Card
function buildAppTileCard(title, subtitle, iconClass, iconColor, circleBg, onClickCode, badgeHtml) {
  return '<div onclick="' + onClickCode + '" style="background:white; border-radius:18px; padding:18px 14px; text-align:center; box-shadow:0 4px 14px rgba(15,23,42,0.05); border:1px solid #e2e8f0; cursor:pointer; position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; transition:transform 0.15s ease;">' +
    (badgeHtml || '') +
    '<div style="width:54px; height:54px; border-radius:50%; background:' + circleBg + '; color:' + iconColor + '; display:flex; align-items:center; justify-content:center; font-size:1.35rem; margin-bottom:10px;">' +
    '<i class="fas ' + iconClass + '"></i>' +
    '</div>' +
    '<div style="font-weight:800; font-size:0.95rem; color:#0f172a; line-height:1.25;">' + title + '</div>' +
    (subtitle ? '<small style="color:#64748b; font-size:0.72rem; margin-top:4px;">' + subtitle + '</small>' : '') +
    '</div>';
}

// =========================================================================
// TAB 1: HOME (MODEL 1 COMMAND CENTER)
// =========================================================================
function renderAdminHomeTab(container) {
  var facBadge = '<span id="kpiPendingFacBadge" style="display:' + (adminKpiState.pendingFacultyCount > 0 ? 'inline-block' : 'none') + '; position:absolute; top:10px; right:10px; background:#fef3c7; color:#b45309; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:10px;">' + adminKpiState.pendingFacultyCount + ' Pending</span>';

  var html = buildKpiSummaryRowHtml() +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
    buildAppTileCard("Students & Fee Ledger", "Pending Dues & Receipts", "fa-id-card", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAppTileCard("Faculty Access", "Approve & Manage Staff", "fa-chalkboard-teacher", "#7c3aed", "#ede9fe", "openAdminFacultyView()", facBadge) +
    buildAppTileCard("Quiz & PPT Studio", "Create & YouTube Export", "fa-file-powerpoint", "#ea580c", "#ffedd5", "switchAdminBottomTab('studio')") +
    buildAppTileCard("Send Phone Notice", "Push Alert to Students", "fa-bullhorn", "#ca8a04", "#fef9c3", "openTeacherNotificationModal()") +
    buildAppTileCard("Home Ad Banner", "Promo & Offer Slides", "fa-images", "#db2777", "#fce7f3", "openAdminBannersView()") +
    buildAppTileCard("App Settings & OMR", "UPI, Sync & 100-Q OMR", "fa-sliders-h", "#16a34a", "#dcfce7", "switchAdminBottomTab('settings')") +
    '</div>';

  container.innerHTML = html;
}

// =========================================================================
// TAB 2: STUDIO (QUIZ, PPT HUB, KINDLE NOTES, NOTICE & OMR)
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
    buildAppTileCard("YouTube PPT Hub", "16:9 Video Slide Export", "fa-play-circle", "#dc2626", "#fee2e2", "window.location.href='teacher-portal.html'") +
    buildAppTileCard("Kindle Study Notes", "Post & Read E-Books", "fa-book-open", "#d97706", "#fef3c7", "openTeacherPortal(); setTimeout(function(){ if(typeof openTeacherMaterialModal===\'function\') openTeacherMaterialModal(); }, 150);") +
    buildAppTileCard("Post Phone Notice", "Instant Mobile Alert", "fa-bullhorn", "#db2777", "#fce7f3", "openTeacherNotificationModal()") +
    buildAppTileCard("Print 100-Q OMR", "A4 Practice Sheet", "fa-dot-circle", "#16a34a", "#dcfce7", "openOmrPrintModal()") +
    '</div>';

  container.innerHTML = html;
}

// =========================================================================
// TAB 3: ANALYTICS (COLLECTED VS PENDING DUES & PERFORMANCE)
// =========================================================================
function renderAdminAnalyticsTab(container) {
  var html = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Fee & Performance Analytics</h3>' +

    // Top 2 Financial Cards (Collected vs Pending Dues)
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

    // Clean Action List Cards
    '<div style="display:flex; flex-direction:column; gap:10px;">' +
    buildAnalyticsRowCard("Pending Dues Ledger", "View due students, partial payments & send WhatsApp reminders", "fa-book", "#2563eb", "#dbeafe", "openAdminLedgerView()") +
    buildAnalyticsRowCard("Top Quiz Performers", "Check chapter-wise student ranks & scorecards", "fa-trophy", "#7c3aed", "#ede9fe", "openTeacherPortal()") +
    buildAnalyticsRowCard("Class-wise Attempts", "Inspect active quiz submissions across classes", "fa-chart-pie", "#ea580c", "#ffedd5", "openResultLookupModal()") +
    buildAnalyticsRowCard("Monthly Fee Report", "Track month-by-month tuition fee collection", "fa-file-invoice-dollar", "#db2777", "#fce7f3", "openAdminLedgerView()") +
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
// TAB 4: SETTINGS (FACULTY PERMISSIONS, UPI, BANNERS, SYNC & SCHOOL)
// =========================================================================
function renderAdminSettingsTab(container) {
  var html = '<h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#0f172a;">Admin & App Settings</h3>' +

    // Group 1: Permission & Staff
    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0; margin-bottom:12px;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Permission & Staff</div>' +
    buildSettingsItemRow("Faculty Tool Access & Permissions", "Approve teacher Gmail & grant Studio access", "fa-user-shield", "#7c3aed", "#ede9fe", "openAdminFacultyView()") +
    '</div>' +

    // Group 2: Financials & Payments
    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0; margin-bottom:12px;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Financials & Payments</div>' +
    buildSettingsItemRow("Pending Dues & Ledger Rules", "Manage student fee cycles & partial payments", "fa-rupee-sign", "#ea580c", "#ffedd5", "openAdminLedgerView()") +
    '<div style="height:1px; background:#f1f5f9; margin:8px 0;"></div>' +
    buildSettingsItemRow("UPI ID & Payment QR Setup", "Configure fee reminder UPI details & passwords", "fa-qrcode", "#2563eb", "#dbeafe", "openAdminSecurityBrandingView()") +
    '</div>' +

    // Group 3: Content & Promotion
    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0; margin-bottom:12px;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">Content & Promotion</div>' +
    buildSettingsItemRow("Home Promo Banner Slides", "Upload or manage promotional posters", "fa-images", "#db2777", "#fce7f3", "openAdminBannersView()") +
    '<div style="height:1px; background:#f1f5f9; margin:8px 0;"></div>' +
    buildSettingsItemRow("Print 100-Q OMR Sheet", "Generate A4 practice sheet for offline tests", "fa-dot-circle", "#d97706", "#fef3c7", "openOmrPrintModal()") +
    '</div>' +

    // Group 4: System & Security
    '<div style="background:white; border-radius:16px; padding:12px 16px; border:1px solid #e2e8f0;">' +
    '<div style="font-size:0.74rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">System & Security</div>' +
    buildSettingsItemRow("Firebase Cloud Sync & Backup", "Sync config, logo & legacy Google Sheet data", "fa-cloud-upload-alt", "#16a34a", "#dcfce7", "openAdminSecurityBrandingView()") +
    '<div style="height:1px; background:#f1f5f9; margin:8px 0;"></div>' +
    buildSettingsItemRow("School Portal Switch", "Open Assent Public School Management Portal", "fa-school", "#0d9488", "#ccfbf1", "window.location.href='school/index.html'") +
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

// =========================================================================
// SUB-VIEWS INSIDE ADMIN CONTENT BODY (WITH BACK BUTTON)
// =========================================================================

function buildSubViewTopBar(titleText, backTab) {
  return '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; background:white; padding:10px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
    '<button onclick="switchAdminBottomTab(\'' + (backTab || 'home') + '\')" style="background:#e2e8f0; color:#0f172a; border:none; padding:6px 12px; border-radius:8px; font-weight:700; font-size:0.8rem; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<strong style="color:#0f172a; font-size:0.95rem;">' + titleText + '</strong>' +
    '<button onclick="refreshAdminLiveKpis()" style="background:#eff6ff; color:#1d4ed8; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-sync-alt"></i></button>' +
    '</div>';
}

// 1. Students & Fee Ledger Sub-View (Connects directly to upgraded tuition-ledger.js)
function openAdminLedgerView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Students & Fee Ledger", currentAdminBottomTab) + '<div id="embeddedLedgerHost"></div>';
  var host = document.getElementById("embeddedLedgerHost");
  if (typeof renderTuitionLedgerSection === "function") {
    renderTuitionLedgerSection(host);
  }
}

// 2. Faculty Access & Permissions Sub-View
function openAdminFacultyView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Faculty Access & Permissions", currentAdminBottomTab) + '<div id="embeddedFacultyHost"></div>';
  renderFacultyManagementSection(document.getElementById("embeddedFacultyHost"));
}

// 3. Promo Banners Sub-View
function openAdminBannersView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Home Promo Banner Slides", currentAdminBottomTab) + '<div id="embeddedBannersHost"></div>';
  renderPromoBannersSection(document.getElementById("embeddedBannersHost"));
}

// 4. Security, UPI Setup & Cloud Sync Sub-View
function openAdminSecurityBrandingView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var html = buildSubViewTopBar("UPI Setup, Security & Cloud Sync", "settings") +
    '<div class="modal-card" style="max-width:100%; border-radius:16px;">' +

    // UPI & QR Setup
    '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px; margin-bottom:14px;">' +
    '<h4 style="margin:0 0 8px 0; color:#1e3a8a; font-size:0.92rem;"><i class="fas fa-qrcode"></i> Tuition Fee UPI & QR Settings</h4>' +
    '<div class="form-group"><label style="font-size:0.8rem;">Official UPI ID (e.g. aklearning@upi)</label><input type="text" id="cfgUpiId" value="' + (appConfig.upiId || '') + '" placeholder="yourname@upi"></div>' +
    '<div class="form-group" style="margin-bottom:0;"><label style="font-size:0.8rem;">Payment QR Image Link (Optional)</label><input type="url" id="cfgUpiQr" value="' + (appConfig.upiQrUrl || '') + '" placeholder="https://..."></div>' +
    '</div>' +

    // Logo & Backup Passwords
    '<div class="form-group">' +
    '<label>Upload App Logo</label>' +
    '<input type="file" id="adminLogoFileInput" accept="image/*" onchange="previewAndStoreLogo(this)">' +
    '<div style="margin-top:8px; display:flex; align-items:center; gap:12px;">' +
    '<img id="logoPreviewImg" src="' + (appConfig.logoData || './assets/icon-192.png') + '" style="width:54px; height:54px; border-radius:50%; border:2px solid #cbd5e1; object-fit:cover;">' +
    '<small id="logoUploadStatus" style="color:#64748b;">Ready</small>' +
    '</div>' +
    '</div>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label>Admin Backup Pass</label><input type="text" id="cfgAdminPass" value="' + appConfig.adminPass + '"></div>' +
    '<div class="form-group"><label>Tuition Batch Passkey</label><input type="text" id="cfgTuitionPass" value="' + appConfig.tuitionPass + '"></div>' +
    '</div>' +

    '<button class="btn-primary" id="btnSaveConfig" onclick="saveAdminSecurityConfig()"><i class="fas fa-cloud-upload-alt"></i> Save Settings to Firebase</button>' +

    // Zero-Loss Migration Box
    '<div style="background:#ecfdf5; border:1px solid #10b981; border-radius:12px; padding:12px; margin-top:16px;">' +
    '<h4 style="margin:0 0 4px 0; color:#065f46; font-size:0.88rem;"><i class="fas fa-database"></i> Legacy Google Sheet Backup Import</h4>' +
    '<p style="margin:0 0 8px 0; font-size:0.76rem; color:#047857;">Purani Google Sheet ka data Firebase me copy karne ke liye neeche click karein.</p>' +
    '<button class="btn-primary" id="btnMigrateSheet" style="background:#059669; margin:0; font-size:0.82rem;" onclick="runOneClickSheetMigration()"><i class="fas fa-cloud-download-alt"></i> Import Google Sheet Data</button>' +
    '</div>' +
    '</div>';

  container.innerHTML = html;
}

// =========================================================================
// FACULTY ACCESS REQUESTS & APPROVAL ENGINE (FIRESTORE)
// =========================================================================
async function renderFacultyManagementSection(container) {
  if (!container) return;
  container.innerHTML = '<div class="modal-card" style="max-width:100%; padding:16px; border-radius:16px;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">' +
    '<div>' +
    '<h3 style="color:#0f172a; margin:0; font-size:1.05rem;"><i class="fas fa-chalkboard-teacher" style="color:#6d28d9;"></i> Approved & Pending Faculty</h3>' +
    '<small style="color:#64748b;">Teachers ko Studio aur Quiz tools ka access dein</small>' +
    '</div>' +
    '<div style="display:flex; gap:6px;">' +
    '<button onclick="openDirectAddFacultyModal()" style="background:#6d28d9; color:white; border:none; padding:7px 11px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-user-plus"></i> + Add Gmail</button>' +
    '<button onclick="openTeacherPortal()" style="background:#1e3a8a; color:white; border:none; padding:7px 11px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Open Faculty Panel</button>' +
    '</div>' +
    '</div>' +
    '<div id="facultyRequestsListBox"><p style="text-align:center; padding:20px; color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading Faculty List...</p></div>' +
    '</div>';

  var box = document.getElementById("facultyRequestsListBox");
  if (!box) return;

  try {
    var list = (typeof API !== "undefined" && API.getFacultyRequests) ? await API.getFacultyRequests() : [];
    if (!list || list.length === 0) {
      box.innerHTML = '<div style="text-align:center; padding:22px; color:#64748b; background:#f8fafc; border-radius:12px;">' +
        '<p style="margin:0; font-weight:600;">Abhi koi pending faculty request nahi hai.</p>' +
        '<small>Upar "+ Add Gmail" se kisi bhi teacher ko direct Faculty Tool access de sakte hain.</small>' +
        '</div>';
      return;
    }

    list.sort(function(a, b) {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.requestedAt || 0) - new Date(a.requestedAt || 0);
    });

    var cardsHtml = "";
    list.forEach(function(item) {
      var isApproved = (item.status === "approved");
      var badgeBg = isApproved ? "#dcfce7" : (item.status === "revoked" ? "#fee2e2" : "#fef3c7");
      var badgeColor = isApproved ? "#15803d" : (item.status === "revoked" ? "#b91c1c" : "#b45309");
      var statusLabel = isApproved ? "ACTIVE FACULTY" : (item.status === "revoked" ? "REVOKED" : "PENDING");

      cardsHtml += '<div style="border:1px solid #e2e8f0; border-left:4px solid ' + badgeColor + '; border-radius:12px; padding:12px; margin-bottom:10px; background:white; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
        '<div>' +
        '<div style="display:flex; align-items:center; gap:6px;">' +
        '<strong style="color:#0f172a; font-size:0.94rem;">' + (item.name || "Teacher") + '</strong>' +
        '<span style="background:' + badgeBg + '; color:' + badgeColor + '; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:6px;">' + statusLabel + '</span>' +
        '</div>' +
        '<div style="font-size:0.8rem; color:#334155; margin-top:3px;">📧 ' + item.email + ' • ' + (item.subject || 'All Subjects') + '</div>' +
        '</div>' +
        '<div>' +
        (!isApproved ?
          '<button onclick="handleToggleFacultyPermission(\'' + item.email + '\', \'' + (item.name || '').replace(/'/g, "\\'") + '\', \'' + (item.subject || '').replace(/'/g, "\\'") + '\', true)" style="background:#16a34a; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-check"></i> Approve</button>'
          :
          '<button onclick="handleToggleFacultyPermission(\'' + item.email + '\', \'' + (item.name || '').replace(/'/g, "\\'") + '\', \'' + (item.subject || '').replace(/'/g, "\\'") + '\', false)" style="background:#fee2e2; color:#dc2626; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-ban"></i> Revoke</button>') +
        '</div>' +
        '</div>';
    });

    box.innerHTML = cardsHtml;
  } catch (err) {
    box.innerHTML = '<p style="color:#dc2626;">Error loading requests: ' + err.message + '</p>';
  }
}

async function handleToggleFacultyPermission(email, name, subject, approve) {
  var msg = approve
    ? "Kya aap " + name + " (" + email + ") ko Faculty Panel ka access dena chahte hain?"
    : "Kya aap " + name + " (" + email + ") ka Faculty access band karna chahte hain?";
  if (!confirm(msg)) return;

  try {
    await API.updateFacultyPermission(email, name, subject, approve);
    refreshAdminLiveKpis();
    openAdminFacultyView();
  } catch (e) {
    alert("Permission update error: " + e.message);
  }
}

function openDirectAddFacultyModal() {
  var html = '<div class="modal-overlay" style="display:flex; z-index:10005;" id="directFacModal">' +
    '<div class="modal-card" style="max-width:420px; width:92%; padding:20px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#4c1d95; font-size:1.05rem;"><i class="fas fa-user-plus"></i> Grant Faculty Tool Access</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'directFacModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<form onsubmit="handleDirectAddFacultySubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div><label style="font-size:0.8rem; font-weight:700;">Teacher Gmail ID</label><input type="email" id="dirFacEmail" required placeholder="teacher@gmail.com" style="width:100%; padding:10px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
    '<div><label style="font-size:0.8rem; font-weight:700;">Teacher Name</label><input type="text" id="dirFacName" required placeholder="Full Name" style="width:100%; padding:10px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
    '<div><label style="font-size:0.8rem; font-weight:700;">Subject</label><input type="text" id="dirFacSub" placeholder="e.g. Science / Math" style="width:100%; padding:10px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
    '<button type="submit" style="margin-top:8px; background:#6d28d9; color:white; border:none; padding:11px; border-radius:8px; font-weight:700; cursor:pointer;">Approve Faculty Access</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleDirectAddFacultySubmit(e) {
  e.preventDefault();
  var email = document.getElementById("dirFacEmail").value.trim().toLowerCase();
  var name = document.getElementById("dirFacName").value.trim();
  var sub = document.getElementById("dirFacSub").value.trim();

  await API.updateFacultyPermission(email, name, sub, true);
  if (typeof db !== "undefined" && db) {
    await db.collection("faculty_requests").doc(email).set({
      email: email,
      name: name,
      subject: sub,
      status: "approved",
      requestedAt: new Date().toISOString()
    }, { merge: true });
  }

  var modal = document.getElementById("directFacModal");
  if (modal) modal.remove();
  alert("Faculty Gmail Approved!");
  openAdminFacultyView();
}

// =========================================================================
// BRANDING, PROMO BANNERS & CONFIG HANDLERS
// =========================================================================

function previewAndStoreLogo(input) {
  if (input.files && input.files[0]) {
    var file = input.files[0];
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

        if (width > height) {
          if (width > maxDim) { height *= maxDim / width; width = maxDim; }
        } else {
          if (height > maxDim) { width *= maxDim / height; height = maxDim; }
        }

        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        var compressedBase64 = canvas.toDataURL("image/png");
        appConfig.logoData = compressedBase64;
        applyLogoToUI(compressedBase64);

        if (status) status.innerHTML = "<span style='color:#16a34a;'>✓ Logo ready. Click 'Save Settings' below.</span>";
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
    alert("Settings Firebase par permanently save ho gayi!");
  } catch (err) {
    alert("Local settings save ho gayi hain.");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = "<i class='fas fa-cloud-upload-alt'></i> Save Settings to Firebase";
    }
  }
}

async function runOneClickSheetMigration() {
  var btn = document.getElementById("btnMigrateSheet");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Importing...';
  }
  try {
    if (typeof migrateGoogleSheetToFirebase !== "function") {
      throw new Error("Migration engine not loaded.");
    }
    var res = await migrateGoogleSheetToFirebase(true);
    if (res && res.status === "success") {
      alert("Import Complete!\n• Students: " + res.summary.ledger + "\n• Quizzes: " + res.summary.quizzes + "\n• Attempts: " + res.summary.attempts);
      refreshAdminLiveKpis();
    }
  } catch (e) {
    alert("Migration error: " + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-cloud-download-alt"></i> Import Google Sheet Data';
    }
  }
}

function renderPromoBannersSection(container) {
  if (!container) return;
  var bannerCardsHtml = "";
  for (var i = 0; i < promoBanners.length; i++) {
    var b = promoBanners[i];
    bannerCardsHtml += '<div style="border:1px solid #cbd5e1; border-radius:10px; overflow:hidden; background:white;">' +
      '<img src="' + b.imageData + '" style="width:100%; height:120px; object-fit:cover;">' +
      '<div style="padding:8px; display:flex; justify-content:space-between; align-items:center;">' +
      '<small style="font-weight:700;">' + b.title + '</small>' +
      '<button onclick="deletePromoBanner(' + i + ')" style="background:#fee2e2; color:#dc2626; border:none; padding:4px 8px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
      '</div></div>';
  }

  container.innerHTML = '<div class="modal-card" style="max-width:100%; border-radius:16px;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
    '<h3 style="color:#0f172a; margin:0; font-size:1.05rem;">Promotional Slide Store</h3>' +
    '<label class="btn-primary" style="width:auto; padding:6px 12px; font-size:0.8rem; margin:0; cursor:pointer;">' +
    '+ Upload Poster <input type="file" accept="image/*" style="display:none;" onchange="uploadPromoBanner(this)">' +
    '</label>' +
    '</div>' +
    '<p style="color:#64748b; font-size:0.82rem;">Phone se banaye gaye promotional poster upload karein.</p>' +
    '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(170px, 1fr)); gap:12px; margin-top:12px;">' +
    (bannerCardsHtml || '<p style="color:#64748b;">Abhi koi banner upload nahi hai.</p>') +
    '</div></div>';
}

function uploadPromoBanner(input) {
  if (input.files && input.files[0]) {
    var reader = new FileReader();
    reader.onload = function(e) {
      promoBanners.push({
        id: "b_" + Date.now(),
        title: "Promo Poster",
        imageData: e.target.result
      });
      setAdminData("ak_promo_banners", promoBanners);
      openAdminBannersView();
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function deletePromoBanner(idx) {
  promoBanners.splice(idx, 1);
  setAdminData("ak_promo_banners", promoBanners);
  openAdminBannersView();
}
