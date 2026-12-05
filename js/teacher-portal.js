// =========================================================================
// TEACHER CONTROL PANEL: GMAIL ROLE AUTH, FOLDER HIERARCHY, ECO PRINT & FIRESTORE SYNC
// File: js/teacher-portal.js (Complete Full-File Replaceable Code)
// =========================================================================

var cachedSheetAttempts = [];
var currentTeacherActiveTab = 'list';
var activeTeacherQuizzes = [];
var currentLeaderboardParticipants = [];
var currentLeaderboardQuiz = null;

// Hierarchical Folder Navigation State (Board Filter -> Class -> Subject -> Chapters)
var teacherFolderState = {
  level: "classes", // "classes" | "subjects" | "chapters"
  selectedBoard: "ALL", // "ALL" | "CBSE" | "BSEB"
  selectedClass: "",
  selectedSubject: ""
};

function getTeacherData(key, fallback) {
  try {
    var val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setTeacherData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn("Storage quota or error", e);
  }
}

// Helper: Format Quiz Creation Date cleanly
function formatQuizCreationDate(q) {
  var rawDate = q.createdAt || q.Created_At || q.timestamp || q.Timestamp || q.date || q.Date;
  var dObj = null;

  if (rawDate) {
    var parsed = new Date(rawDate);
    if (!isNaN(parsed.getTime())) dObj = parsed;
  }

  if (!dObj) {
    var idStr = String(q.id || q.Quiz_ID || "");
    var timeMatch = idStr.match(/\d{12,}/);
    if (timeMatch) {
      var fromId = new Date(parseInt(timeMatch[0], 10));
      if (!isNaN(fromId.getTime())) dObj = fromId;
    }
  }

  return dObj
    ? dObj.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    : "Date N/A";
}

// 1. Entry Point: Gmail Role Verification (Admin & Approved Faculty)
async function openTeacherPortal() {
  if (typeof toggleDrawer === "function") toggleDrawer();

  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (!user && typeof AuthManager !== "undefined") {
    try {
      user = await AuthManager.signInWithGoogle();
    } catch (e) {
      console.warn("Google sign-in skipped:", e);
    }
  }

  if (user && typeof AuthManager !== "undefined" && typeof AuthManager.checkUserRole === "function") {
    var role = await AuthManager.checkUserRole(user);
    if (role === "admin" || role === "faculty") {
      teacherFolderState.level = "classes";
      renderTeacherDashboard();
      return;
    } else {
      alert("Aapka Gmail (" + user.email + ") abhi Faculty ke roop me approved nahi hai. Student Portal me jakar 'Apply for Faculty Access' request bhejein.");
      return;
    }
  }

  var appConfig = getTeacherData("ak_app_config", { teacherPass: "pass" });
  var correctPass = (appConfig && appConfig.teacherPass) ? appConfig.teacherPass : "pass";
  if (typeof openPasswordModal === "function") {
    openPasswordModal("Faculty Portal", "Enter Faculty Access Password", function(enteredPass) {
      if (enteredPass === correctPass || enteredPass === "pass") {
        teacherFolderState.level = "classes";
        renderTeacherDashboard();
        return true;
      }
      return false;
    });
  }
}

function renderTeacherDashboard() {
  var userEmail = (typeof auth !== "undefined" && auth && auth.currentUser) ? auth.currentUser.email : "Faculty";

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:#f8fafc; z-index:3000; display:flex; flex-direction:column;">' +
    '<div style="height:55px; background:var(--primary-navy, #0f172a); color:white; display:flex; align-items:center; justify-content:space-between; padding:0 16px; flex-shrink:0;">' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<i class="fas fa-chalkboard-teacher" style="color:#fbbf24;"></i>' +
    '<div><strong style="display:block; line-height:1.1;">Teacher Control Panel</strong><small style="font-size:0.68rem; color:#94a3b8;">' + userEmail + '</small></div>' +
    '</div>' +
    '<div style="display:flex; align-items:center; gap:10px;">' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '<button onclick="closeDynamicView()" style="background:none; border:none; color:white; font-size:1.3rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '</div>' +

    // Balanced 5-Tile Action Bar
    '<div style="background:white; border-bottom:1px solid #e2e8f0; display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); padding:10px 12px; gap:8px; align-items:center; flex-shrink:0;">' +
    '<button id="tabBtn_maker" class="btn-primary" style="padding:8px 10px; font-size:0.82rem; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:#1e40af; border:2px solid transparent; transition:all 0.2s;" onclick="showTeacherSection(\'maker\')"><i class="fas fa-file-alt"></i> <span>+ Create Quiz</span></button>' +
    '<button id="tabBtn_list" class="btn-primary" style="padding:8px 10px; font-size:0.82rem; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:#0284c7; border:2px solid transparent; transition:all 0.2s;" onclick="teacherFolderState.level=\'classes\'; showTeacherSection(\'list\')"><i class="fas fa-folder-open"></i> <span>Manage Quizzes</span></button>' +
    '<button id="tabBtn_material" class="btn-primary" style="padding:8px 10px; font-size:0.82rem; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:#d97706; border:2px solid transparent; transition:all 0.2s;" onclick="openTeacherMaterialModal()"><i class="fas fa-upload"></i> <span>Post Material</span></button>' +
    '<button id="tabBtn_notice" class="btn-primary" style="padding:8px 10px; font-size:0.82rem; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:#eab308; color:#0f172a; font-weight:700; border:2px solid transparent; transition:all 0.2s;" onclick="openTeacherNotificationModal()"><i class="fas fa-bullhorn"></i> <span>Post Notice</span></button>' +
    '<button id="tabBtn_ppt" class="btn-primary" style="padding:8px 10px; font-size:0.82rem; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:#dc2626; border:2px solid transparent; transition:all 0.2s;" onclick="window.location.href=\'teacher-portal.html\'"><i class="fas fa-file-powerpoint"></i> <span>PPT Hub</span></button>' +
    '</div>' +

    '<div id="teacherContentBody" style="flex:1; overflow-y:auto; padding:16px; max-width:850px; margin:0 auto; width:100%; box-sizing:border-box;"></div>' +
    '</div>';

  document.getElementById("dynamicView").innerHTML = html;
  showTeacherSection('list');
}

function updateTeacherTabAppearance(activeSec) {
  currentTeacherActiveTab = activeSec;
  var tabIds = ['maker', 'list', 'material', 'notice', 'ppt'];

  tabIds.forEach(function(sec) {
    var btn = document.getElementById("tabBtn_" + sec);
    if (!btn) return;

    if (sec === activeSec) {
      btn.style.borderColor = "#fbbf24";
      btn.style.boxShadow = "0 0 10px rgba(251, 191, 36, 0.65)";
      btn.style.transform = "scale(1.02)";
      btn.style.fontWeight = "bold";
    } else {
      btn.style.borderColor = "transparent";
      btn.style.boxShadow = "none";
      btn.style.transform = "scale(1)";
      btn.style.opacity = "0.9";
    }
  });
}

function showTeacherSection(sec) {
  updateTeacherTabAppearance(sec);
  var container = document.getElementById("teacherContentBody");
  if (!container) return;

  if (sec === 'maker') {
    var makerHtml = '<div class="modal-card" style="max-width:100%;">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">' +
      '<h3 style="color:var(--primary-navy); margin:0;">Create New Quiz / Examination</h3>' +
      '<button class="nav-pill-btn nav-back-btn" onclick="showTeacherSection(\'list\')"><i class="fas fa-arrow-left"></i> Quiz Folders</button>' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
      '<div class="form-group">' +
      '<label>Quiz Title / Chapter Name</label>' +
      '<input type="text" id="tqTitle" placeholder="e.g. Ch-1 The Pace for Living" required>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>Board</label>' +
      '<select id="tqBoard"><option value="BSEB">BSEB (Bihar Board)</option><option value="CBSE">CBSE Board</option></select>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>Class</label>' +
      '<select id="tqClass">' +
      '<option value="Play">Play</option><option value="Nur">Nursery</option><option value="LKG">LKG</option><option value="UKG">UKG</option>' +
      '<option value="Class 1">Class 1</option><option value="Class 2">Class 2</option><option value="Class 3">Class 3</option>' +
      '<option value="Class 4">Class 4</option><option value="Class 5">Class 5</option><option value="Class 6">Class 6</option>' +
      '<option value="Class 7">Class 7</option><option value="Class 8">Class 8</option><option value="Class 9">Class 9</option>' +
      '<option value="Class 10" selected>Class 10</option><option value="Class 11">Class 11</option><option value="Class 12">Class 12</option>' +
      '</select>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>Subject</label>' +
      '<select id="tqSubject">' +
      '<option value="Science">Science</option><option value="Math">Math</option><option value="Hindi">Hindi</option>' +
      '<option value="English">English</option><option value="S.St">S.St</option><option value="G.K">G.K</option><option value="Computer">Computer</option>' +
      '</select>' +
      '</div>' +
      '</div>' +
      '<div style="background:#f1f5f9; padding:12px; border-radius:8px; margin-top:12px; margin-bottom:12px; border:1px solid #cbd5e1;">' +
      '<h4 style="color:var(--primary-navy); margin-bottom:10px; font-size:0.95rem;"><i class="fas fa-stopwatch" style="color:#d97706;"></i> Exam Settings</h4>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px;">' +
      '<div class="form-group">' +
      '<label>Timer Type</label>' +
      '<select id="tqTimerType" onchange="handleTimerTypeChange()">' +
      '<option value="full">Total Quiz Timer (Minutes)</option>' +
      '<option value="per_question">Per Question Timer (Seconds)</option>' +
      '<option value="none">No Timer</option>' +
      '</select>' +
      '</div>' +
      '<div class="form-group" id="timerValueGroup">' +
      '<label id="timerValueLabel">Total Duration (Minutes)</label>' +
      '<input type="number" id="tqTimerValue" value="15" min="1">' +
      '</div>' +
      '<div class="form-group">' +
      '<label>Negative Marking</label>' +
      '<select id="tqNegativeMarking">' +
      '<option value="0">No Penalty (0)</option><option value="0.25">-0.25 (1/4th)</option><option value="0.33">-0.33 (1/3rd)</option><option value="0.50">-0.50 (1/2)</option>' +
      '</select>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div style="background:#fff7ed; padding:12px; border-radius:8px; border:1px solid #ffedd5; margin-bottom:12px;">' +
      '<label style="display:flex; align-items:center; gap:8px; cursor:pointer;">' +
      '<input type="checkbox" id="tqIsRewarding" onchange="toggleRewardingField()">' +
      '<strong style="color:#c2410c;">🎁 Enable Rewarding Quiz Mode (Passkey Required)</strong>' +
      '</label>' +
      '<div id="rewardingPassContainer" style="display:none; margin-top:8px;">' +
      '<label style="font-size:0.8rem; font-weight:600;">Secret Access Passkey</label>' +
      '<input type="text" id="tqPasskey" placeholder="Enter Quiz Passkey" style="margin-top:4px;">' +
      '</div>' +
      '</div>' +
      '<div style="background:#eef2ff; padding:12px; border-radius:8px; border:1px solid #c7d2fe; margin-bottom:12px;">' +
      '<label style="display:flex; align-items:center; gap:8px; cursor:pointer;">' +
      '<input type="checkbox" id="tqIsAdvertised" checked>' +
      '<strong style="color:#3730a3;"><i class="fas fa-bullhorn"></i> Feature in Today\'s Home Ad Banner (Auto Promotion)</strong>' +
      '</label>' +
      '<small style="color:#6366f1; display:block; margin-top:4px; margin-left:24px;">Tick rakhne par ye quiz direct app dashboard ke Top Ad Banner par live slide karega.</small>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>Paste Questions Text (Any Book / AI Format)</label>' +
      '<textarea id="tqRawText" rows="7" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-family:monospace;" placeholder="Q1. Example Question?\na) Option 1\nb) Option 2\nc) Option 3\nd) Option 4\nAns: b"></textarea>' +
      '</div>' +
      '<button class="btn-primary" style="background:#7c3aed;" onclick="parseRawQuestions()"><i class="fas fa-magic"></i> Parse Questions</button>' +
      '<div id="parsedPreviewArea" style="margin-top:16px;"></div>' +
      '</div>';

    container.innerHTML = makerHtml;
  } else if (sec === 'list') {
    activeTeacherQuizzes = getTeacherData("ak_teacher_quizzes", []);
    renderTeacherQuizList();

    if (typeof API !== "undefined" && API.get) {
      API.get("getQuizzes", { allStatus: "true" }).then(function(res) {
        if (res && Array.isArray(res.data)) {
          activeTeacherQuizzes = res.data;
          setTeacherData("ak_teacher_quizzes", activeTeacherQuizzes);
          renderTeacherQuizList();
        }
      }).catch(function(e) {});
    }
  }
}

// =========================================================================
// HIERARCHICAL CLASS -> SUBJECT -> NAME-WISE CHAPTER (WITH BOARD DROPDOWN)
// =========================================================================

function onTeacherBoardFilterChange(newBoard) {
  teacherFolderState.selectedBoard = newBoard;
  teacherFolderState.level = "classes";
  renderTeacherQuizList();
}

function openTeacherClassFolder(className) {
  teacherFolderState.level = "subjects";
  teacherFolderState.selectedClass = className;
  renderTeacherQuizList();
}

function openTeacherSubjectFolder(subjectName) {
  teacherFolderState.level = "chapters";
  teacherFolderState.selectedSubject = subjectName;
  renderTeacherQuizList();
}

function backTeacherFolder(targetLevel) {
  teacherFolderState.level = targetLevel;
  renderTeacherQuizList();
}

function getBoardFilteredQuizzes() {
  var selBoard = String(teacherFolderState.selectedBoard || "ALL").toUpperCase();
  if (selBoard === "ALL") return activeTeacherQuizzes;
  return activeTeacherQuizzes.filter(function(q) {
    var b = String(q.board || "CBSE").trim().toUpperCase();
    return b === selBoard;
  });
}

function buildBoardDropdownHtml() {
  var b = teacherFolderState.selectedBoard || "ALL";
  return '<div style="display:flex; align-items:center; gap:8px;">' +
    '<label for="teacherBoardFilterSelect" style="font-size:0.8rem; font-weight:700; color:#475569;"><i class="fas fa-filter" style="color:#0284c7;"></i> Board:</label>' +
    '<select id="teacherBoardFilterSelect" onchange="onTeacherBoardFilterChange(this.value)" style="padding:6px 10px; border-radius:8px; border:1.5px solid #cbd5e1; background:white; font-weight:700; font-size:0.82rem; color:#0f172a; cursor:pointer; outline:none;">' +
    '<option value="ALL"' + (b === "ALL" ? " selected" : "") + '>All Boards (CBSE + BSEB)</option>' +
    '<option value="CBSE"' + (b === "CBSE" ? " selected" : "") + '>CBSE Board</option>' +
    '<option value="BSEB"' + (b === "BSEB" ? " selected" : "") + '>BSEB (Bihar Board)</option>' +
    '</select>' +
    '</div>';
}

async function renderTeacherQuizList() {
  var container = document.getElementById("teacherContentBody");
  if (!container) return;

  var blacklist = [];
  try {
    blacklist = JSON.parse(localStorage.getItem("ak_deleted_quizzes_blacklist")) || [];
  } catch (e) { blacklist = []; }

  if (Array.isArray(activeTeacherQuizzes) && blacklist.length > 0) {
    activeTeacherQuizzes = activeTeacherQuizzes.filter(function(q) {
      var key = String(q.id || q.title || "");
      return blacklist.indexOf(key) === -1;
    });
  }

  if (!activeTeacherQuizzes || activeTeacherQuizzes.length === 0) {
    container.innerHTML = '<div class="modal-card" style="text-align:center; padding:30px;">' +
      '<h3>No Quizzes Available</h3>' +
      '<p style="color:#64748b; margin:10px 0;">Create your first test using the Smart Parser!</p>' +
      '<button class="btn-primary" onclick="showTeacherSection(\'maker\')">+ Create Quiz</button>' +
      '</div>';
    return;
  }

  // Fetch attempts from Firestore for live attempt counter
  if (typeof API !== "undefined" && API.get) {
    try {
      var attRes = await API.get("getLeaderboard");
      if (attRes && Array.isArray(attRes.data)) {
        cachedSheetAttempts = attRes.data;
      }
    } catch (e) {}
  }

  var localAttempts = [];
  try {
    var stored1 = JSON.parse(localStorage.getItem("ak_student_attempts") || "[]");
    var stored2 = JSON.parse(localStorage.getItem("ak_quiz_results") || "[]");
    localAttempts = stored1.concat(stored2);
  } catch (e) {}

  var allAttemptsCombined = (cachedSheetAttempts || []).concat(localAttempts);

  function getLiveQuizAttemptCount(quiz) {
    var qId = String(quiz.id || "").trim();
    var qTitle = String(quiz.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");

    var matched = allAttemptsCombined.filter(function(a) {
      var sName = String(a.Student_Name || a.studentName || "").toLowerCase().trim();
      if (sName === "teacher" || sName === "teacher preview") return false;

      var aId = String(a.Quiz_ID || a.quizId || "").trim();
      var aTitle = String(a.Quiz_Title || a.quizTitle || a.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");

      return (qId && aId === qId) || (qTitle && aTitle && (qTitle.includes(aTitle) || aTitle.includes(qTitle)));
    });

    var uMap = {};
    matched.forEach(function(m) {
      var key = String(m.Student_Name || m.studentName || "").toLowerCase() + "_" + String(m.Mobile || m.mobile || "");
      uMap[key] = true;
    });
    return Object.keys(uMap).length;
  }

  var filteredByBoard = getBoardFilteredQuizzes();

  // LEVEL 1: CLASS FOLDERS
  if (teacherFolderState.level === "classes") {
    var classGroups = {};
    filteredByBoard.forEach(function(q) {
      var c = String(q.className || "General").trim();
      if (!classGroups[c]) {
        classGroups[c] = { className: c, count: 0 };
      }
      classGroups[c].count++;
    });

    var sortedClasses = Object.keys(classGroups).sort(function(a, b) {
      return a.localeCompare(b, undefined, { numeric: true });
    });

    var html = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px; background:white; padding:12px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
      '<div style="display:flex; align-items:center; gap:8px;">' +
      '<h3 style="color:var(--primary-navy); margin:0; font-size:1.05rem;"><i class="fas fa-folder-open" style="color:#0284c7;"></i> Select Class</h3>' +
      '<span style="font-size:0.76rem; background:#e0f2fe; color:#0369a1; padding:3px 9px; border-radius:10px; font-weight:700;">' + filteredByBoard.length + ' Tests</span>' +
      '</div>' +
      buildBoardDropdownHtml() +
      '</div>';

    if (sortedClasses.length === 0) {
      html += '<div class="modal-card" style="text-align:center; padding:24px; color:#64748b;">Selected board ke liye abhi koi quiz nahi hai.</div>';
      container.innerHTML = html;
      return;
    }

    html += '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:12px;">';

    sortedClasses.forEach(function(cls) {
      var grp = classGroups[cls];
      html += '<div onclick="openTeacherClassFolder(\'' + grp.className.replace(/'/g, "\\'") + '\')" style="background:white; border:1.5px solid #e2e8f0; border-left:6px solid #0284c7; border-radius:14px; padding:16px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 6px rgba(0,0,0,0.04);">' +
        '<div>' +
        '<h4 style="margin:0 0 3px 0; color:#0f172a; font-size:1.08rem; font-weight:800;">' + grp.className + '</h4>' +
        '<small style="color:#64748b; font-weight:600;">' + grp.count + ' Quizzes • ' + (teacherFolderState.selectedBoard === "ALL" ? "All Boards" : teacherFolderState.selectedBoard) + '</small>' +
        '</div>' +
        '<i class="fas fa-chevron-right" style="color:#94a3b8; font-size:1.1rem;"></i>' +
        '</div>';
    });

    html += '</div>';
    container.innerHTML = html;
    return;
  }

  // LEVEL 2: SUBJECT FOLDERS INSIDE SELECTED CLASS
  if (teacherFolderState.level === "subjects") {
    var classQuizzes = filteredByBoard.filter(function(q) {
      var c = String(q.className || "General").trim();
      return c === teacherFolderState.selectedClass;
    });

    var subjectGroups = {};
    classQuizzes.forEach(function(q) {
      var sub = String(q.subject || "General").trim();
      if (!subjectGroups[sub]) subjectGroups[sub] = 0;
      subjectGroups[sub]++;
    });

    var sortedSubjects = Object.keys(subjectGroups).sort();

    var html = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px; background:white; padding:12px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
      '<div style="display:flex; align-items:center; gap:10px;">' +
      '<button onclick="backTeacherFolder(\'classes\')" style="background:#e2e8f0; border:none; color:#1e293b; padding:6px 12px; border-radius:8px; font-weight:700; cursor:pointer;"><i class="fas fa-arrow-left"></i> Classes</button>' +
      '<h3 style="color:var(--primary-navy); margin:0; font-size:1.05rem;">' + teacherFolderState.selectedClass + ' → Subjects</h3>' +
      '</div>' +
      buildBoardDropdownHtml() +
      '</div>' +
      '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:12px;">';

    sortedSubjects.forEach(function(sub) {
      html += '<div onclick="openTeacherSubjectFolder(\'' + sub.replace(/'/g, "\\'") + '\')" style="background:white; border:1.5px solid #cbd5e1; border-radius:14px; padding:16px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 6px rgba(0,0,0,0.04);">' +
        '<div style="display:flex; align-items:center; gap:12px;">' +
        '<div style="width:42px; height:42px; border-radius:10px; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:1.2rem;"><i class="fas fa-book"></i></div>' +
        '<div>' +
        '<h4 style="margin:0 0 2px 0; color:#0f172a; font-size:1rem; font-weight:800;">' + sub + '</h4>' +
        '<small style="color:#64748b; font-weight:600;">' + subjectGroups[sub] + ' Chapters</small>' +
        '</div>' +
        '</div>' +
        '<i class="fas fa-folder-open" style="color:#0284c7;"></i>' +
        '</div>';
    });

    html += '</div>';
    container.innerHTML = html;
    return;
  }

  // LEVEL 3: ALPHABETICAL (NAME-WISE) CHAPTER LIST
  if (teacherFolderState.level === "chapters") {
    var selBoard = String(teacherFolderState.selectedBoard || "ALL").toUpperCase();
    var chapterEntries = [];

    for (var i = 0; i < activeTeacherQuizzes.length; i++) {
      var q = activeTeacherQuizzes[i];
      var b = String(q.board || "CBSE").trim().toUpperCase();
      var c = String(q.className || "General").trim();
      var s = String(q.subject || "General").trim();
      var boardOk = (selBoard === "ALL" || b === selBoard);

      if (boardOk && c === teacherFolderState.selectedClass && s === teacherFolderState.selectedSubject) {
        chapterEntries.push({ quiz: q, originalIndex: i });
      }
    }

    chapterEntries.sort(function(a, b) {
      return String(a.quiz.title || "").localeCompare(String(b.quiz.title || ""), undefined, { numeric: true, sensitivity: "base" });
    });

    var html = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px; background:white; padding:12px 14px; border-radius:12px; border:1px solid #e2e8f0;">' +
      '<div style="display:flex; align-items:center; gap:10px;">' +
      '<button onclick="backTeacherFolder(\'subjects\')" style="background:#e2e8f0; border:none; color:#1e293b; padding:6px 12px; border-radius:8px; font-weight:700; cursor:pointer;"><i class="fas fa-arrow-left"></i> Subjects</button>' +
      '<div>' +
      '<h3 style="color:var(--primary-navy); margin:0; font-size:1.02rem;">' + teacherFolderState.selectedClass + ' • ' + teacherFolderState.selectedSubject + '</h3>' +
      '<small style="color:#15803d; font-weight:700;">' + chapterEntries.length + ' Chapters (A-Z)</small>' +
      '</div>' +
      '</div>' +
      buildBoardDropdownHtml() +
      '</div>';

    chapterEntries.forEach(function(entry) {
      var q = entry.quiz;
      var idx = entry.originalIndex;
      var isDraft = (q.status === 'draft');
      var borderColor = isDraft ? '#94a3b8' : '#16a34a';
      var qCount = q.questions ? q.questions.length : 0;
      var attCount = getLiveQuizAttemptCount(q);
      var createdDateStr = formatQuizCreationDate(q);

      html += '<div class="modal-card" style="max-width:100%; margin-bottom:10px; border-left: 5px solid ' + borderColor + '; padding:12px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">' +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">' +
        '<div>' +
        '<h4 style="color:var(--primary-navy); margin:0 0 5px 0; display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:0.95rem;">' +
        q.title + ' <span style="background:#e0f2fe; color:#0284c7; padding:1px 7px; border-radius:10px; font-size:0.75rem; font-weight:700;"><i class="fas fa-users"></i> ' + attCount + ' Attempts</span></h4>' +
        '<div style="font-size:0.8rem; color:#64748b; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
        '<span><strong>' + (q.board || 'CBSE') + '</strong> | <strong>' + (q.className || '—') + '</strong> | <strong>' + (q.subject || '—') + '</strong> • ' + qCount + ' Questions</span>' +
        '<span style="background:#f1f5f9; color:#334155; padding:1px 7px; border-radius:6px; font-weight:700; font-size:0.74rem; border:1px solid #cbd5e1;"><i class="far fa-calendar-alt" style="color:#0284c7;"></i> ' + createdDateStr + '</span>' +
        (q.isRewarding ? '<span style="background:#fee2e2; color:#dc2626; padding:1px 5px; border-radius:4px; font-weight:700;">🎁 Passkey: ' + (q.passkey || '') + '</span>' : '') +
        '<span style="background:' + (isDraft ? '#e2e8f0' : '#dcfce7') + '; color:' + (isDraft ? '#475569' : '#16a34a') + '; padding:1px 6px; border-radius:4px; font-weight:700;">' +
        (isDraft ? 'Draft' : 'Live') +
        '</span>' +
        '</div>' +
        '</div>' +
        '<div style="display:flex; gap:5px; flex-wrap:wrap;">' +
        '<button onclick="shareQuizOnWhatsApp(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#25D366; color:#fff;"><i class="fab fa-whatsapp"></i> Share</button>' +
        '<button onclick="startTeacherTestPreview(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#4f46e5;"><i class="fas fa-play"></i> Preview</button>' +
        '<button onclick="togglePublishStatus(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:' + (isDraft ? '#16a34a' : '#64748b') + ';">' + (isDraft ? 'Publish' : 'Unpublish') + '</button>' +
        '<button onclick="openQuizLeaderboard(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#0284c7;">Leaderboard</button>' +
        '<button onclick="openQuizEditorModal(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#d97706;">Edit</button>' +
        '<button onclick="printActualQuizByIndex(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#059669;" title="Eco-Friendly A4 Question Paper + Separate Answer Key Page"><i class="fas fa-print"></i></button>' +
        '<button onclick="deleteQuizPermanently(' + idx + ')" class="btn-primary" style="width:auto; padding:4px 8px; font-size:0.78rem; margin:0; background:#dc2626;"><i class="fas fa-trash"></i></button>' +
        '</div>' +
        '</div>' +
        '</div>';
    });

    container.innerHTML = html;
  }
}

// =========================================================================
// POST STUDY MATERIAL (FIRESTORE SYNCED)
// =========================================================================

function openTeacherMaterialModal() {
  updateTeacherTabAppearance('material');
  var modalHtml = '<div class="modal-overlay" style="display:flex; z-index:3600;" id="teacherMaterialModal">' +
    '<div class="modal-card" style="max-width:680px; width:92%; max-height:90vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:var(--primary-navy, #0f172a);"><i class="fas fa-book-reader" style="color:#d97706;"></i> Post Study Material</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'teacherMaterialModal\').remove(); updateTeacherTabAppearance(currentTeacherActiveTab);" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px; display:flex; flex-direction:column; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Material Title / Chapter Topic</label><input type="text" id="matTitle" placeholder="e.g. Chapter 4: Motion and Force Notes" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Class</label><select id="matClass" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="Class 1">Class 1</option><option value="Class 2">Class 2</option><option value="Class 3">Class 3</option><option value="Class 4">Class 4</option><option value="Class 5">Class 5</option><option value="Class 6">Class 6</option><option value="Class 7">Class 7</option><option value="Class 8">Class 8</option><option value="Class 9">Class 9</option><option value="Class 10">Class 10</option><option value="Class 11">Class 11</option><option value="Class 12">Class 12</option></select></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Subject</label><select id="matSubject" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="Science">Science</option><option value="Math">Math</option><option value="Hindi">Hindi</option><option value="English">English</option><option value="S.St">S.St</option><option value="G.K">G.K</option><option value="Computer">Computer</option></select></div>' +
    '</div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Content Format</label><select id="matType" onchange="toggleMaterialInputFields()" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="TEXT">📝 Text Notes</option><option value="PDF">📄 PDF Link</option><option value="PPT">📊 PPT Link</option><option value="IMAGE">🖼️ Image Link</option><option value="VIDEO">🎥 YouTube Link</option></select></div>' +
    '<div class="form-group" id="matUrlContainer" style="display:none;"><label id="matUrlLabel" style="font-size:0.85rem; font-weight:600;">Link</label><input type="url" id="matUrl" placeholder="https://..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div class="form-group" id="matTextContainer"><label style="font-size:0.85rem; font-weight:600;">Notes Content</label><textarea id="matTextContent" rows="6" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></textarea></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Remarks (Optional)</label><input type="text" id="matDesc" placeholder="e.g. Read before test" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;"><button class="nav-pill-btn nav-back-btn" onclick="document.getElementById(\'teacherMaterialModal\').remove(); updateTeacherTabAppearance(currentTeacherActiveTab);">Cancel</button><button class="btn-primary" style="background:#16a34a; width:auto; padding:6px 18px; margin:0;" onclick="saveTeacherMaterial()"><i class="fas fa-check"></i> Publish Material</button></div>' +
    '</div></div></div>';

  var div = document.createElement("div");
  div.innerHTML = modalHtml;
  document.body.appendChild(div.firstElementChild);
}

function toggleMaterialInputFields() {
  var type = document.getElementById("matType").value;
  var urlGrp = document.getElementById("matUrlContainer");
  var textGrp = document.getElementById("matTextContainer");
  urlGrp.style.display = (type === "TEXT") ? "none" : "block";
  textGrp.style.display = (type === "TEXT") ? "block" : "none";
}

async function saveTeacherMaterial() {
  var title = document.getElementById("matTitle").value.trim();
  var className = document.getElementById("matClass").value;
  var subject = document.getElementById("matSubject").value;
  var type = document.getElementById("matType").value;
  var url = document.getElementById("matUrl") ? document.getElementById("matUrl").value.trim() : "";
  var textContent = document.getElementById("matTextContent") ? document.getElementById("matTextContent").value.trim() : "";
  var desc = document.getElementById("matDesc").value.trim();

  if (!title) { alert("Title bharna zaroori hai!"); return; }
  if (type === "TEXT" && !textContent) { alert("Content likhna zaroori hai!"); return; }
  if (type !== "TEXT" && !url) { alert("Link dalna zaroori hai!"); return; }

  var newMat = {
    id: "mat_" + Date.now(),
    title: title,
    className: className,
    subject: subject,
    type: type,
    url: url,
    content: textContent,
    desc: desc,
    date: new Date().toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }),
    timestamp: new Date().toISOString()
  };

  var materials = getTeacherData("ak_study_materials", []);
  materials.unshift(newMat);
  setTeacherData("ak_study_materials", materials);

  if (typeof API !== "undefined" && API.post) {
    await API.post("saveMaterial", newMat);
  }

  alert("Study Material Firebase par publish ho gaya!");
  var modal = document.getElementById("teacherMaterialModal");
  if (modal) modal.remove();
  updateTeacherTabAppearance(currentTeacherActiveTab);
}

// =========================================================================
// REMAINING LEADERBOARD, ECO-FRIENDLY A4 PRINT & UTILITIES
// =========================================================================

function startTeacherTestPreview(idx) {
  var quiz = activeTeacherQuizzes[idx];
  if (!quiz || !quiz.questions || quiz.questions.length === 0) { alert("No questions!"); return; }
  isTeacherTestingMode = true;
  currentQuiz = JSON.parse(JSON.stringify(quiz));
  currentQuiz.participantName = "Teacher (Preview Mode)";
  currentQuiz.participantMobile = "0000000000";
  startActualExam();
}

function togglePublishStatus(idx) {
  var quiz = activeTeacherQuizzes[idx];
  quiz.status = (quiz.status === 'published') ? 'draft' : 'published';
  setTeacherData("ak_teacher_quizzes", activeTeacherQuizzes);
  if (typeof API !== "undefined" && API.post) API.post("updateQuizMeta", { id: quiz.id, status: quiz.status });
  renderTeacherQuizList();
}

function deleteQuizPermanently(idx) {
  var quiz = activeTeacherQuizzes[idx];
  if (!quiz) return;
  if (confirm("Delete \"" + quiz.title + "\"?")) {
    var quizId = String(quiz.id || quiz.quizId || "");
    var deletedBlacklist = [];
    try { deletedBlacklist = JSON.parse(localStorage.getItem("ak_deleted_quizzes_blacklist")) || []; } catch (e) {}
    if (quizId && deletedBlacklist.indexOf(quizId) === -1) {
      deletedBlacklist.push(quizId);
      localStorage.setItem("ak_deleted_quizzes_blacklist", JSON.stringify(deletedBlacklist));
    }
    activeTeacherQuizzes.splice(idx, 1);
    setTeacherData("ak_teacher_quizzes", activeTeacherQuizzes);
    localStorage.setItem("ak_teacher_quizzes", JSON.stringify(activeTeacherQuizzes));
    if (typeof API !== "undefined" && API.post) API.post("deleteQuiz", { id: quizId });
    renderTeacherQuizList();
  }
}

function openQuizLeaderboard(idx) {
  var quiz = activeTeacherQuizzes[idx];
  currentLeaderboardQuiz = quiz;
  var dynamicView = document.getElementById("dynamicView");
  dynamicView.innerHTML = '<div class="modal-overlay" style="display:flex;"><div class="modal-card" style="max-width:760px; width:92%;"><div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px;"><div><h3 style="color:var(--primary-navy); margin:0;">Leaderboard: ' + quiz.title + '</h3></div><button class="close-btn" onclick="renderTeacherDashboard()"><i class="fas fa-times"></i></button></div><div id="leaderboardListContainer" style="margin-top:12px; max-height:60vh; overflow-y:auto;"><p style="text-align:center; padding:20px;">Loading...</p></div><div style="margin-top:14px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;"><button class="nav-pill-btn nav-back-btn" onclick="renderTeacherDashboard()">Back</button></div></div></div>';
  fetchAndRenderLeaderboard(quiz, idx);
}

async function fetchAndRenderLeaderboard(quiz, quizIdx) {
  var container = document.getElementById("leaderboardListContainer");
  if (!container) return;
  var targetQuizId = String(quiz.id || quiz.Quiz_ID || "").trim();
  var targetTitleClean = String(quiz.title || quiz.Title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  var attempts = [];

  if (typeof API !== "undefined" && API.get) {
    try {
      var res = await API.get("getLeaderboard");
      var rawList = (res && Array.isArray(res.data)) ? res.data : [];
      if (rawList.length > 0) {
        cachedSheetAttempts = rawList;
        attempts = rawList.map(function(r) {
          return {
            id: r.Attempt_ID || r.attemptId || r.id,
            quizId: String(r.Quiz_ID || r.quizId || "").trim(),
            quizTitle: r.Quiz_Title || r.quizTitle || r.title || "",
            studentName: r.Student_Name || r.studentName || r.name || "Student",
            mobile: r.Mobile || r.mobile || "N/A",
            score: Number(r.Score || r.score || 0),
            totalMarks: Number(r.Total_Marks || r.totalMarks || r.total || (quiz.questions ? quiz.questions.length : 10)),
            percentage: r.Percentage || r.percentage || 0
          };
        }).filter(function(r) {
          var sName = String(r.studentName).toLowerCase().trim();
          if (sName === "teacher" || sName === "teacher preview") return false;
          var idMatch = targetQuizId && r.quizId && (r.quizId === targetQuizId);
          var rTitleClean = String(r.quizTitle).toLowerCase().replace(/[^a-z0-9]/g, "");
          return idMatch || (targetTitleClean && rTitleClean && (targetTitleClean.includes(rTitleClean) || rTitleClean.includes(targetTitleClean)));
        });
      }
    } catch (e) {}
  }

  if (!attempts.length) {
    container.innerHTML = '<p style="text-align:center; padding:20px;">Koi attempt nahi mila.</p>';
    return;
  }

  var uniqueMap = {};
  attempts.forEach(function(att) {
    var key = String(att.studentName).toLowerCase() + "_" + String(att.mobile);
    if (!uniqueMap[key] || Number(att.score) > Number(uniqueMap[key].score)) uniqueMap[key] = att;
  });

  var sortedList = Object.values(uniqueMap).sort(function(a, b) { return Number(b.score) - Number(a.score); });
  currentLeaderboardParticipants = sortedList;

  var tbHtml = '<table style="width:100%; border-collapse:collapse; font-size:0.85rem;"><thead><tr style="background:#f1f5f9;"><th style="padding:6px;">Rank</th><th style="padding:6px;">Name</th><th style="padding:6px;">Mobile</th><th style="padding:6px; text-align:center;">Score</th></tr></thead><tbody>';
  for (var pIdx = 0; pIdx < sortedList.length; pIdx++) {
    var p = sortedList[pIdx];
    tbHtml += '<tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:6px;">#' + (pIdx + 1) + '</td><td style="padding:6px;">' + p.studentName + '</td><td style="padding:6px;">' + p.mobile + '</td><td style="padding:6px; text-align:center; font-weight:700; color:#16a34a;">' + p.score + '/' + p.totalMarks + '</td></tr>';
  }
  tbHtml += '</tbody></table>';
  container.innerHTML = tbHtml;
}

function openQuizEditorModal(idx) {
  editingQuizBuffer = JSON.parse(JSON.stringify(activeTeacherQuizzes[idx]));
  var html = '<div class="modal-overlay" style="display:flex;"><div class="modal-card" style="max-width:700px; max-height:85vh; overflow-y:auto;"><div class="modal-header"><h3>Edit: ' + editingQuizBuffer.title + '</h3><button class="close-btn" onclick="renderTeacherDashboard()"><i class="fas fa-times"></i></button></div><div class="form-group" style="margin-top:10px;"><label>Title</label><input type="text" id="editQuizTitle" value="' + editingQuizBuffer.title + '"></div><button class="btn-primary" style="background:#16a34a; margin-top:12px;" onclick="saveEditedQuizChanges(' + idx + ')">Save Title Changes</button></div></div>';
  document.getElementById("dynamicView").innerHTML = html;
}

function saveEditedQuizChanges(idx) {
  editingQuizBuffer.title = document.getElementById("editQuizTitle").value;
  activeTeacherQuizzes[idx] = editingQuizBuffer;
  setTeacherData("ak_teacher_quizzes", activeTeacherQuizzes);
  if (typeof API !== "undefined" && API.post) API.post("updateQuizMeta", { id: editingQuizBuffer.id, title: editingQuizBuffer.title });
  alert("Quiz updated!");
  renderTeacherDashboard();
}

// =========================================================================
// ECO-FRIENDLY 2-COLUMN A4 QUESTION PAPER + SEPARATE PAGE ANSWER KEY PRINT
// =========================================================================
function escapePrintHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveQuestionAnswerLetter(item, opts) {
  var letters = ["a", "b", "c", "d", "e"];
  var raw = undefined;

  // Check all possible property names used across parser versions
  var candidateKeys = ["correct", "correctOption", "ans", "answer", "rightAns", "correctAnswer", "correctIndex", "key"];
  for (var i = 0; i < candidateKeys.length; i++) {
    if (item[candidateKeys[i]] !== undefined && item[candidateKeys[i]] !== null && item[candidateKeys[i]] !== "") {
      raw = item[candidateKeys[i]];
      break;
    }
  }

  if (raw === undefined) return "—";

  // Numeric index (0-based or 1-based)
  if (typeof raw === "number") {
    if (raw >= 0 && raw < letters.length) return letters[raw];
    if (raw >= 1 && raw <= letters.length) return letters[raw - 1];
  }

  var str = String(raw).trim();
  // Numeric string e.g. "0", "1", "2", "3"
  if (/^\d+$/.test(str)) {
    var num = parseInt(str, 10);
    if (num >= 0 && num < letters.length) return letters[num];
    if (num >= 1 && num <= letters.length) return letters[num - 1];
  }

  // Letter format e.g. "a", "(b)", "Option C", "C.", "ans: d"
  var letterMatch = str.toLowerCase().replace(/^option\s*/i, "").replace(/[\(\)\.\:\-\s]/g, "");
  if (letters.indexOf(letterMatch) !== -1) {
    return letterMatch;
  }

  // Match against full option text
  if (Array.isArray(opts) && opts.length > 0) {
    var cleanTarget = str.toLowerCase().replace(/^\([a-e]\)\s*/i, "").trim();
    for (var j = 0; j < opts.length; j++) {
      var cleanOpt = String(opts[j] || "").toLowerCase().replace(/^\([a-e]\)\s*/i, "").trim();
      if (cleanOpt && cleanOpt === cleanTarget) {
        return letters[j] || str;
      }
    }
  }

  return str;
}

function printActualQuizByIndex(idx) {
  var quiz = activeTeacherQuizzes[idx];
  if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
    alert("Is quiz me koi questions nahi mile!");
    return;
  }

  var includeAnswerKeyPage = confirm(
    "Kya aap alag page par ANSWER KEY bhi print karna chahte hain?\n\n" +
    "• OK dabayein = Question Paper + Alag Page par Answer Key\n" +
    "• Cancel dabayein = Sirf Student Question Paper (Bina Answer Key)"
  );

  var letters = ["a", "b", "c", "d", "e"];
  var answerKeyCells = [];

  var questionsHtml = quiz.questions.map(function(item, qIdx) {
    var qText = item.q || item.question || item.text || "";
    var opts = Array.isArray(item.options) ? item.options : (Array.isArray(item.opts) ? item.opts : []);
    var ansLetter = resolveQuestionAnswerLetter(item, opts);

    answerKeyCells.push(
      '<div class="ans-cell"><b>Q' + (qIdx + 1) + '.</b> (' + escapePrintHtml(ansLetter) + ')</div>'
    );

    var optsHtml = opts.map(function(optText, oIdx) {
      var lbl = letters[oIdx] || String(oIdx + 1);
      // Strip duplicate prefix like "(a) " if already stored inside option text
      var cleanOptText = String(optText || "").replace(/^\([a-eA-E]\)\s*/, "");
      return '<div class="eco-opt">(' + lbl + ') ' + escapePrintHtml(cleanOptText) + '</div>';
    }).join("");

    return '<div class="eco-q-block">' +
      '<div class="eco-q-text"><b>Q' + (qIdx + 1) + '.</b> ' + escapePrintHtml(qText) + '</div>' +
      '<div class="eco-opts-grid">' + optsHtml + '</div>' +
    '</div>';
  }).join("");

  var totalQ = quiz.questions.length;
  var durationLabel = (quiz.timerType === "per_question")
    ? (totalQ + " Qs × " + (quiz.timerValue || 30) + "s")
    : (quiz.timerType === "none" ? "No Limit" : ((quiz.timerValue || 15) + " Mins"));

  var separateAnswerPageHtml = includeAnswerKeyPage
    ? '<div class="answer-key-page">' +
        '<div class="eco-header">' +
          '<h1>AK LEARNING POINT COACHING</h1>' +
          '<div class="sub">OFFICIAL ANSWER KEY • ' + escapePrintHtml(quiz.board || "CBSE") + ' • ' + escapePrintHtml(quiz.className || "All") + ' • ' + escapePrintHtml(quiz.subject || "General") + '</div>' +
          '<div class="eco-topic-pill">' + escapePrintHtml(quiz.title) + ' (Total: ' + totalQ + ' Questions)</div>' +
        '</div>' +
        '<div class="ans-grid-5col">' + answerKeyCells.join("") + '</div>' +
      '</div>'
    : '';

  var printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup blocked! Browser settings me popups allow karein.");
    return;
  }

  printWindow.document.write(
    '<!DOCTYPE html>' +
    '<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>' + escapePrintHtml(quiz.title) + ' - AK Learning Point</title>' +
    '<style>' +
      '@page { size: A4 portrait; margin: 7mm; }' +
      '* { box-sizing: border-box; }' +
      'body { font-family: "Segoe UI", Arial, sans-serif; color: #000; margin: 0; padding: 6px; font-size: 10.5px; line-height: 1.28; background: #fff; }' +
      '.eco-sheet { width: 100%; border: 2px solid #000; padding: 8px 10px; }' +
      '.eco-header { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 5px; margin-bottom: 5px; }' +
      '.eco-header h1 { margin: 0; font-size: 17px; font-weight: 900; letter-spacing: 0.4px; text-transform: uppercase; }' +
      '.eco-header .sub { font-size: 10px; font-weight: 700; margin-top: 2px; }' +
      '.eco-topic-pill { display: inline-block; border: 1px solid #000; padding: 2px 10px; border-radius: 10px; font-weight: 800; font-size: 10.5px; margin-top: 3px; }' +
      '.eco-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px; font-weight: 700; font-size: 10px; border-bottom: 1px solid #000; padding-bottom: 4px; margin-bottom: 5px; }' +
      '.eco-stu-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: 10px; border-bottom: 1px dashed #666; padding-bottom: 4px; margin-bottom: 7px; }' +
      '.eco-two-col { column-count: 2; column-gap: 14px; column-rule: 1px solid #888; width: 100%; }' +
      '.eco-q-block { break-inside: avoid; page-break-inside: avoid; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 0.5px dotted #ccc; word-wrap: break-word; }' +
      '.eco-q-text { font-size: 10.5px; margin-bottom: 2px; }' +
      '.eco-opts-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2px 6px; padding-left: 8px; font-size: 10px; }' +
      '.eco-opt { word-wrap: break-word; overflow-wrap: break-word; }' +
      '.answer-key-page { page-break-before: always; break-before: page; width: 100%; border: 2px solid #000; padding: 12px 14px; margin-top: 14px; }' +
      '.ans-grid-5col { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }' +
      '.ans-cell { border: 1px solid #000; padding: 5px 6px; text-align: center; font-size: 11px; border-radius: 4px; background: #f8fafc; }' +
      '@media print { body { padding: 0; } .answer-key-page { margin-top: 0; } }' +
    '</style></head><body>' +
    '<div class="eco-sheet">' +
      '<div class="eco-header">' +
        '<h1>AK LEARNING POINT COACHING</h1>' +
        '<div class="sub">Online & Offline Test Series • CBSE & BSEB Curriculum</div>' +
        '<div class="eco-topic-pill">' + escapePrintHtml(quiz.title) + '</div>' +
      '</div>' +
      '<div class="eco-meta">' +
        '<span>Board: ' + escapePrintHtml(quiz.board || "CBSE") + '</span>' +
        '<span>Class: ' + escapePrintHtml(quiz.className || "All") + '</span>' +
        '<span>Subject: ' + escapePrintHtml(quiz.subject || "General") + '</span>' +
        '<span>Questions: ' + totalQ + ' | Time: ' + durationLabel + '</span>' +
      '</div>' +
      '<div class="eco-stu-row">' +
        '<span><b>Student Name:</b> ______________________</span>' +
        '<span><b>Roll / Mobile:</b> _______________</span>' +
        '<span><b>Date:</b> ___/___/2026</span>' +
      '</div>' +
      '<div class="eco-two-col">' + questionsHtml + '</div>' +
    '</div>' +
    separateAnswerPageHtml +
    '<script>window.onload = function() { setTimeout(function(){ window.print(); }, 250); };<\/script>' +
    '</body></html>'
  );
  printWindow.document.close();
}

function shareQuizOnWhatsApp(idx) {
  var q = activeTeacherQuizzes[idx];
  if (!q) return;
  var link = window.location.origin + window.location.pathname.replace("index.html", "") + "index.html?quizId=" + encodeURIComponent(q.id || q.title);
  var msg = "📝 *AK Learning Point - Test*\nTopic: " + q.title + "\nLink: " + link;
  window.open("https://api.whatsapp.com/send?text=" + encodeURIComponent(msg), "_blank");
}
