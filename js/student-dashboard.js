// =========================================================================
// PART 2: STUDENT DASHBOARD UI, SUBJECTS HUB & ANNOUNCEMENTS
// File: js/student-dashboard.js
// =========================================================================

async function renderStudentAccountDashboard(profile) {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var allQuizzes = getSafeAccountData("ak_teacher_quizzes") || [];
  var allAttempts = getSafeAccountData("ak_student_attempts") || [];
  var notices = [];
  var userRole = "student";

  try {
    if (!window.isAdminStudentPreview && typeof AuthManager !== "undefined" && AuthManager.currentUser && typeof AuthManager.checkUserRole === "function") {
      userRole = await AuthManager.checkUserRole(AuthManager.currentUser);
    }
    if (typeof API !== "undefined" && API.get) {
      var qRes = await API.get("getQuizzes");
      if (qRes && Array.isArray(qRes.data)) allQuizzes = qRes.data;

      var nRes = await API.get("getNotifications");
      if (nRes && Array.isArray(nRes.data)) notices = nRes.data;
    }
  } catch (e) {}

  var cleanMob = String(profile.mobile || "").replace(/\D/g, "");
  var myAttempts = allAttempts.filter(function(a) {
    var aMob = String(a.mobile || a.Mobile || "").replace(/\D/g, "");
    return cleanMob && (aMob.endsWith(cleanMob) || cleanMob.endsWith(aMob));
  });

  var myClassQuizzes = allQuizzes.filter(function(q) {
    var qClass = String(q.className || "").toLowerCase().trim();
    var pClass = String(profile.className || "").toLowerCase().trim();
    var classMatch = (qClass.includes(pClass) || pClass.includes(qClass) || qClass === "all");

    var qBoard = String(q.board || "").toLowerCase().trim();
    var pBoard = String(profile.board || "BSEB").toLowerCase().trim();
    var boardMatch = (!q.board || qBoard === "all" || qBoard === pBoard);

    return classMatch && boardMatch;
  });

  var filteredNotices = notices.filter(function(n) {
    var tc = String(n.targetClass || "All Classes").toLowerCase().trim();
    var pc = String(profile.className || "").toLowerCase().trim();
    return tc === "all classes" || tc === pc || tc.includes(pc);
  });

  window.currentAccountQuizzes = myClassQuizzes;
  window.currentAccountAttempts = myAttempts;
  window.currentStudentProfile = profile;
  window.currentClassNotices = filteredNotices;
  window.currentAccountRole = userRole;

  renderEnhancedStudentUI();
}

function renderEnhancedStudentUI() {
  var profile = window.currentStudentProfile || { name: "Student", mobile: "", className: "Class 10", board: "BSEB", category: "Tuition Student", dues: 0, monthlyFee: 0, billingDate: "Active" };
  var notices = window.currentClassNotices || [];
  var quizzes = window.currentAccountQuizzes || [];
  var featuredQuiz = quizzes.length > 0 ? quizzes[0] : null;
  var siblingCount = (typeof AuthManager !== "undefined" && AuthManager.siblingProfiles) ? AuthManager.siblingProfiles.length : 1;
  var userRole = window.currentAccountRole || "student";
  var isPreview = Boolean(window.isAdminStudentPreview);

  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var subjectsList = [
    { name: "Mathematics", icon: "fa-square-root-alt", color: "#3b82f6", bg: "#eff6ff" },
    { name: "Science", icon: "fa-flask", color: "#10b981", bg: "#ecfdf5" },
    { name: "English", icon: "fa-book", color: "#f59e0b", bg: "#fffbeb" },
    { name: "Social Science", icon: "fa-globe-americas", color: "#8b5cf6", bg: "#f5f3ff" },
    { name: "Hindi", icon: "fa-feather", color: "#ec4899", bg: "#fdf2f8" },
    { name: "Computer", icon: "fa-laptop-code", color: "#06b6d4", bg: "#ecfeff" }
  ];

  var subjectsGridHtml = subjectsList.map(function(sub) {
    return '<div onclick="openSubjectHubModal(\'' + sub.name + '\')" style="background:' + sub.bg + '; border:1.5px solid ' + sub.color + '40; border-radius:14px; padding:14px 10px; text-align:center; cursor:pointer; box-shadow:0 2px 5px rgba(0,0,0,0.03);">' +
      '<div style="width:42px; height:42px; border-radius:10px; background:' + sub.color + '; color:white; display:flex; align-items:center; justify-content:center; margin:0 auto 8px auto; font-size:1.2rem;"><i class="fas ' + sub.icon + '"></i></div>' +
      '<div style="font-weight:700; color:#1e293b; font-size:0.85rem;">' + sub.name + '</div>' +
      '<small style="color:#64748b; font-size:0.7rem;">Quizzes & Notes</small>' +
      '</div>';
  }).join("");

  var topOffset = isPreview ? "36px" : "0px";
  var containerHeight = isPreview ? "calc(100vh - 36px)" : "100vh";

  var html = '<div style="position:fixed; top:' + topOffset + '; left:0; width:100vw; height:' + containerHeight + '; background:#f8fafc; z-index:9999; display:flex; flex-direction:column; overflow:hidden;">' +

    // Top Header with Direct Logout Button
    '<div style="height:56px; background:#0f172a; color:white; display:flex; align-items:center; justify-content:space-between; padding:0 14px; flex-shrink:0;">' +
      '<div style="display:flex; align-items:center; gap:10px;">' +
        '<button onclick="' + (isPreview ? "exitStudentPreviewMode()" : "closeDynamicView()") + '" style="background:rgba(255,255,255,0.15); border:none; color:white; width:32px; height:32px; border-radius:8px; cursor:pointer;"><i class="fas fa-arrow-left"></i></button>' +
        '<span style="font-weight:700; font-size:1rem;">Student Portal</span>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:8px;">' +
        '<div onclick="openStudentNoticeModal()" style="position:relative; cursor:pointer; padding:4px;">' +
          '<i class="fas fa-bell" style="font-size:1.15rem; color:#fde047;"></i>' +
          (notices.length > 0 ? '<span style="position:absolute; top:-2px; right:-4px; background:#ef4444; color:white; border-radius:50%; font-size:0.65rem; font-weight:800; width:17px; height:17px; display:flex; align-items:center; justify-content:center; border:2px solid #0f172a;">' + notices.length + '</span>' : '') +
        '</div>' +
        (!isPreview ?
          '<button onclick="openSwitchStudentModal()" style="background:#0284c7; border:none; color:white; padding:6px 10px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px;"><i class="fas fa-users"></i> (' + siblingCount + ')</button>' +
          '<button onclick="logoutCurrentStudent()" style="background:#dc2626; border:none; color:white; padding:6px 10px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px;"><i class="fas fa-sign-out-alt"></i> Logout</button>' :
          '<span style="background:#f59e0b; color:#0f172a; padding:4px 8px; border-radius:6px; font-size:0.72rem; font-weight:800;">READ-ONLY</span>') +
      '</div>' +
    '</div>' +

    // Body
    '<div style="flex:1; overflow-y:auto; padding:14px; max-width:850px; margin:0 auto; width:100%; box-sizing:border-box;">' +

      // Identity Card
      '<div style="background:white; border-radius:16px; padding:16px; border:1px solid #e2e8f0; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.04); gap:10px;">' +
        '<div style="display:flex; align-items:center; gap:12px;">' +
          '<div style="width:50px; height:50px; border-radius:50%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:white; font-size:1.5rem; font-weight:800; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' + (profile.name ? profile.name.charAt(0).toUpperCase() : "S") + '</div>' +
          '<div>' +
            '<h3 style="margin:0; color:#0f172a; font-size:1.08rem; font-weight:800;">' + profile.name + '</h3>' +
            '<div style="font-size:0.78rem; color:#64748b; margin-top:2px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
              '<span>📱 +91 ' + (profile.mobile || "Not Set") + '</span>' +
              (!isPreview ? '<button onclick="openUpdateMobileSyncModal()" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:2px 7px; border-radius:6px; font-size:0.68rem; font-weight:700; cursor:pointer;"><i class="fas fa-edit"></i> Update / Sync</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:right; flex-shrink:0;">' +
          '<div onclick="toggleStudentBoard()" style="background:#e0f2fe; color:#0369a1; padding:4px 10px; border-radius:12px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:5px; cursor:pointer; border:1px solid #bae6fd; margin-bottom:4px;">' + profile.className + ' (' + (profile.board || "BSEB") + ') <i class="fas fa-sync-alt" style="font-size:0.65rem;"></i></div><br>' +
          '<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:6px; font-weight:700; font-size:0.7rem;">' + (profile.category || "Tuition Student") + '</span>' +
        '</div>' +
      '</div>' +

      // Fee Status Card
      '<div style="background:linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%); color:white; border-radius:16px; padding:16px; margin-bottom:14px; box-shadow:0 4px 14px rgba(30,58,138,0.2);">' +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start;">' +
          '<div>' +
            '<small style="opacity:0.85; font-size:0.75rem; letter-spacing:0.5px;">TUITION FEE & DUES STATUS</small>' +
            '<div style="font-size:1.45rem; font-weight:800; margin-top:2px;">' + (Number(profile.dues) > 0 ? '<span style="color:#f87171;">₹' + profile.dues + ' Pending</span>' : '<span style="color:#4ade80;">₹0 (All Clear)</span>') + '</div>' +
          '</div>' +
          '<button onclick="switchAccountSubTab(\'purchase\')" style="background:#fbbf24; color:#0f172a; border:none; padding:7px 14px; border-radius:8px; font-weight:800; font-size:0.8rem; cursor:pointer;"><i class="fas fa-wallet"></i> Pay Fee</button>' +
        '</div>' +
        '<div style="display:flex; justify-content:space-between; margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.15); font-size:0.78rem; opacity:0.9;">' +
          '<span>Monthly Fee: <strong>₹' + (profile.monthlyFee || 0) + '</strong></span>' +
          '<span>Next Cycle: <strong>' + (profile.billingDate || "Active") + '</strong></span>' +
        '</div>' +
      '</div>' +

      // Weekend Paid Live Class & My Locked Classes Cards
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">' +
        '<div onclick="renderWeekendClassRequestModal()" style="background:#f5f3ff; border:1.5px solid #ddd6fe; border-radius:14px; padding:12px; cursor:pointer; display:flex; align-items:center; gap:10px;">' +
          '<div style="width:38px; height:38px; border-radius:10px; background:#7c3aed; color:white; display:flex; align-items:center; justify-content:center; font-size:1rem; flex-shrink:0;"><i class="fas fa-video"></i></div>' +
          '<div><div style="font-weight:800; color:#4c1d95; font-size:0.84rem;">Weekend Live Class</div><small style="color:#6d28d9; font-size:0.7rem;">Book with chapter photo</small></div>' +
        '</div>' +
        '<div onclick="renderMyLockedClassesModal()" style="background:#fffbeb; border:1.5px solid #fde68a; border-radius:14px; padding:12px; cursor:pointer; display:flex; align-items:center; gap:10px;">' +
          '<div style="width:38px; height:38px; border-radius:10px; background:#0f172a; color:#fbbf24; display:flex; align-items:center; justify-content:center; font-size:1rem; flex-shrink:0;"><i class="fas fa-lock"></i></div>' +
          '<div><div style="font-weight:800; color:#0f172a; font-size:0.84rem;">My Locked Classes</div><small style="color:#b45309; font-size:0.7rem;">Private video vault</small></div>' +
        '</div>' +
      '</div>' +

      // Featured Quiz
      (featuredQuiz ?
      '<div style="background:white; border:1.5px solid #fed7aa; border-radius:14px; padding:14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">' +
        '<div><span style="background:#ffedd5; color:#c2410c; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:10px;">TODAY\'S FEATURED QUIZ (' + (profile.board || "BSEB") + ')</span><h4 style="margin:4px 0 2px 0; color:#0f172a; font-size:0.95rem;">' + featuredQuiz.title + '</h4><small style="color:#64748b;">' + (featuredQuiz.subject || "All") + ' • ' + (featuredQuiz.questions ? featuredQuiz.questions.length : 10) + ' Questions</small></div>' +
        '<button onclick="startQuizDirectlyFromAccount(\'' + featuredQuiz.id + '\')" style="background:#16a34a; color:white; border:none; padding:8px 14px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">Start Now</button>' +
      '</div>' : '') +

      // Subjects Grid
      '<h3 style="color:#0f172a; font-size:1rem; margin:14px 0 10px 0; display:flex; align-items:center; justify-content:space-between;">' +
        '<span><i class="fas fa-layer-group" style="color:#2563eb;"></i> ' + profile.className + ' Subjects Hub</span>' +
        '<span style="font-size:0.75rem; color:#2563eb; font-weight:700; cursor:pointer;" onclick="toggleStudentBoard()">Board: ' + (profile.board || "BSEB") + ' (Switch)</span>' +
      '</h3>' +
      '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:14px;">' + subjectsGridHtml + '</div>' +

      // Quick Actions
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">' +
        '<div class="section-card" onclick="openResultLookupModal()" style="padding:12px; margin:0; border-left:4px solid #d97706; cursor:pointer;"><div style="font-weight:700; color:#0f172a; font-size:0.85rem;"><i class="fas fa-poll" style="color:#d97706;"></i> My Results</div><small style="color:#64748b; font-size:0.72rem;">Scorecard & Solutions</small></div>' +
        '<div class="section-card" onclick="openOnlineCoachingModal()" style="padding:12px; margin:0; border-left:4px solid #7c3aed; cursor:pointer;"><div style="font-weight:700; color:#0f172a; font-size:0.85rem;"><i class="fas fa-chalkboard" style="color:#7c3aed;"></i> Live Batches</div><small style="color:#64748b; font-size:0.72rem;">Schedule & Lectures</small></div>' +
      '</div>' +

      // WhatsApp Doubt
      '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">' +
        '<div style="display:flex; align-items:center; gap:10px;"><i class="fab fa-whatsapp" style="font-size:1.8rem; color:#16a34a;"></i><div><strong style="color:#14532d; font-size:0.88rem;">Have a Question or Doubt?</strong><div style="color:#166534; font-size:0.75rem;">Chat directly with teachers on WhatsApp</div></div></div>' +
        '<a href="https://api.whatsapp.com/send?phone=918826011682&text=Hello%20Teacher,%20I%20have%20a%20question%20doubt" target="_blank" style="background:#16a34a; color:white; text-decoration:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem;">Ask Doubt</a>' +
      '</div>' +

      // Faculty Banner
      (userRole === "faculty" || userRole === "admin" ?
        '<div style="background:#eef2ff; border:1px solid #c7d2fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;"><div><strong style="color:#1e1b4b; font-size:0.88rem;"><i class="fas fa-chalkboard-teacher" style="color:#4f46e5;"></i> Faculty Access Active</strong><div style="color:#4338ca; font-size:0.74rem;">Your account is approved for teacher tools</div></div><button onclick="openTeacherPortal()" style="background:#4f46e5; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Open Faculty Panel</button></div>' :
        '<div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;"><div><strong style="color:#4c1d95; font-size:0.86rem;"><i class="fas fa-user-tie" style="color:#7c3aed;"></i> Are you a Teacher / Faculty?</strong><div style="color:#6d28d9; font-size:0.73rem;">Apply to upload quizzes and study notes</div></div><button onclick="openFacultyRequestModal()" style="background:#7c3aed; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Apply Now</button></div>') +

    '</div></div>';

  dv.innerHTML = html;
}

async function toggleStudentBoard() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Board switching is disabled.");
    return;
  }
  var prof = window.currentStudentProfile;
  if (!prof) return;
  prof.board = ((prof.board || "BSEB") === "CBSE") ? "BSEB" : "CBSE";
  if (typeof AuthManager !== "undefined" && AuthManager.currentUser && prof.profileId) {
    await AuthManager.addOrUpdateSiblingProfile(prof);
  }
  setSafeAccountData("ak_student_profile", prof);
  renderStudentAccountDashboard(prof);
}

function openStudentNoticeModal() {
  var notices = window.currentClassNotices || [];
  var listHtml = notices.length === 0
    ? '<div style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-bell-slash fa-2x" style="color:#cbd5e1; margin-bottom:8px;"></i><p>No new announcements for your class at the moment.</p></div>'
    : notices.map(function(n) {
        return '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #f59e0b; border-radius:8px; padding:12px; margin-bottom:10px; text-align:left;"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;"><strong style="color:#0f172a; font-size:0.95rem;">' + n.title + '</strong><small style="color:#94a3b8; font-size:0.75rem;">' + (n.date || "Recent") + '</small></div><p style="color:#334155; font-size:0.85rem; margin:0 0 6px 0; line-height:1.4;">' + n.message + '</p><span style="background:#e0f2fe; color:#0369a1; font-size:0.7rem; font-weight:700; padding:1px 6px; border-radius:4px;">Class: ' + (n.targetClass || "All Classes") + '</span></div>';
      }).join("");

  var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="stNoticeModal"><div class="modal-card" style="max-width:520px; width:92%; max-height:85vh; overflow-y:auto;"><div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;"><h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fas fa-bullhorn" style="color:#f59e0b;"></i> Class Announcements</h3><button class="close-btn" onclick="document.getElementById(\'stNoticeModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button></div><div style="margin-top:12px;">' + listHtml + '</div></div></div>';
  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

function openSubjectHubModal(subjectName) {
  var profile = window.currentStudentProfile || { className: "Class 10" };
  var allQuizzes = window.currentAccountQuizzes || [];
  var subQuizzes = allQuizzes.filter(function(q) { return String(q.subject || "").toLowerCase().includes(subjectName.toLowerCase()); });

  var qListHtml = subQuizzes.length === 0
    ? '<p style="color:#64748b; font-size:0.85rem; padding:10px 0;">No quizzes are currently scheduled for this subject.</p>'
    : subQuizzes.map(function(q) {
        return '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;"><div><strong style="color:#0f172a; font-size:0.9rem;">' + q.title + '</strong><br><small style="color:#64748b;">' + (q.questions ? q.questions.length : 10) + ' Questions</small></div><button onclick="startQuizDirectlyFromAccount(\'' + q.id + '\')" style="background:#16a34a; color:white; border:none; padding:6px 12px; border-radius:6px; font-size:0.8rem; font-weight:700; cursor:pointer;">Start</button></div>';
      }).join("");

  var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="subHubModal"><div class="modal-card" style="max-width:540px; width:92%; max-height:85vh; overflow-y:auto;"><div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;"><h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fas fa-book-reader" style="color:#2563eb;"></i> ' + profile.className + ' - ' + subjectName + '</h3><button class="close-btn" onclick="document.getElementById(\'subHubModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button></div><div style="margin-top:12px;"><h4 style="margin:0 0 8px 0; color:#1e293b; font-size:0.95rem;">Subject Practice Tests</h4>' + qListHtml + '<div style="margin-top:14px; padding-top:12px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;"><div><strong style="color:#0f766e; font-size:0.88rem;">' + subjectName + ' Revision Notes</strong><br><small style="color:#64748b;">Formula sheets & smart reading</small></div><a href="learning-hub.html" style="background:#0d9488; color:white; text-decoration:none; padding:6px 14px; border-radius:6px; font-size:0.8rem; font-weight:700;">Open Hub</a></div></div></div></div>';
  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

function startQuizDirectlyFromAccount(quizId) {
  closeDynamicView();
  var quizzes = window.currentAccountQuizzes || [];
  var target = quizzes.find(function(q) { return String(q.id) === String(quizId); });
  if (target && typeof openQuizEntryModalByIndex === "function") {
    window.activeLoadedQuizzes = [target];
    openQuizEntryModalByIndex(0);
  } else if (target) {
    var appBaseUrl = window.location.origin + window.location.pathname.replace("index.html", "");
    window.location.href = appBaseUrl + "index.html?quizId=" + encodeURIComponent(target.id || target.title);
  }
}
