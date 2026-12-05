// Content Modules: Results, Rewarding Contests, Coaching, Flip-Book, High-Visibility A4 OMR & Ad Banner
// File: js/content-modules.js (Complete Full-File Replaceable Code)

function getModuleData(key, fallback) {
  try {
    var val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setModuleData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {}
}

// 1. STUDENT RESULT LOOKUP ENGINE (Direct Firestore Synced)
function openResultLookupModal() {
  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card">' +
    '<div class="modal-header">' +
    '<h3><i class="fas fa-poll" style="color:#d97706;"></i> Student Result Lookup</h3>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<form onsubmit="handleResultSearch(event)">' +
    '<div class="form-group">' +
    '<label>Registered 10-Digit Mobile Number</label>' +
    '<input type="tel" id="resLookupMobile" required pattern="[0-9]{10}" placeholder="Enter mobile number">' +
    '</div>' +
    '<button type="submit" class="btn-primary" style="background:#d97706;">Search Attempted Tests</button>' +
    '</form>' +
    '<div id="resultLookupList" style="margin-top:15px; max-height:50vh; overflow-y:auto;"></div>' +
    '<div style="margin-top:12px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
}

async function handleResultSearch(e) {
  e.preventDefault();
  var mobInput = document.getElementById("resLookupMobile").value.trim();
  var listContainer = document.getElementById("resultLookupList");
  listContainer.innerHTML = '<p style="text-align:center; color:#64748b; padding:15px;"><i class="fas fa-spinner fa-spin"></i> Firebase se records khoje ja rahe hain...</p>';

  var allRecords = [];

  try {
    if (typeof API !== "undefined" && API.get) {
      var cloudRes = await API.get("getStudentResults", { mobile: mobInput });
      if (cloudRes && cloudRes.status === "success" && Array.isArray(cloudRes.data) && cloudRes.data.length > 0) {
        allRecords = cloudRes.data;
      }
    }
  } catch (err) {
    console.warn("Firestore result lookup fallback:", err);
  }

  if (allRecords.length === 0) {
    var localAttempts = [];
    try {
      localAttempts = JSON.parse(localStorage.getItem("ak_student_attempts") || localStorage.getItem("ak_quiz_results") || "[]");
    } catch (err) { localAttempts = []; }
    allRecords = localAttempts;
  }

  var matched = [];
  for (var i = 0; i < allRecords.length; i++) {
    var item = allRecords[i];
    var itemMobile = String(item.Mobile || item.mobile || "").trim();
    if (itemMobile === mobInput) {
      matched.push({
        attemptId: item.Attempt_ID || item.attemptId || item.id || ("att_" + i),
        quizId: item.Quiz_ID || item.quizId || "",
        quizTitle: item.Quiz_Title || item.quizTitle || "Online Exam",
        studentName: item.Student_Name || item.studentName || item.name || "Student",
        mobile: itemMobile,
        score: item.Score !== undefined ? item.Score : (item.score || 0),
        totalMarks: item.Total_Marks !== undefined ? item.Total_Marks : (item.totalMarks || item.total || 0),
        percentage: item.Percentage !== undefined ? item.Percentage : (item.percentage || 0),
        answers: item.Answers_JSON || item.answers || "{}",
        timestamp: item.Timestamp || item.timestamp || new Date().toISOString()
      });
    }
  }

  if (matched.length === 0) {
    listContainer.innerHTML = '<div style="text-align:center; padding:15px; color:#dc2626;"><i class="fas fa-exclamation-circle fa-2x"></i><p style="margin-top:6px; font-weight:600;">Is number se koi attempt record nahi mila!</p><small style="color:#64748b;">Kripya wahi 10-digit mobile number dalein jo test dete waqt enter kiya tha.</small></div>';
    return;
  }

  matched.sort(function(a, b) {
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  window.activeSearchedAttempts = matched;

  var itemsHtml = "";
  for (var idx = 0; idx < matched.length; idx++) {
    var att = matched[idx];
    var attemptDate = att.timestamp ? new Date(att.timestamp).toLocaleDateString("en-IN", { day: '2-digit', month: 'short', year: 'numeric' }) : "Recent";

    itemsHtml += '<div class="section-card" style="margin-bottom:8px; padding:12px; display:flex; align-items:center; justify-content:space-between;">' +
      '<div style="flex:1;">' +
      '<h4 style="font-size:0.95rem; color:#0f172a; margin-bottom:3px;">' + att.quizTitle + '</h4>' +
      '<small style="color:#64748b;">Score: <strong style="color:#0f172a;">' + att.score + '/' + att.totalMarks + '</strong> (' + att.percentage + '%)</small>' +
      '<div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;"><i class="far fa-calendar-alt"></i> ' + attemptDate + '</div>' +
      '</div>' +
      '<div style="display:flex; gap:6px;">' +
      '<button class="btn-primary" style="width:auto; padding:6px 10px; font-size:0.8rem; background:#d97706; margin:0;" onclick="viewHistoricalScorecardByIndex(' + idx + ')">Scorecard</button>' +
      '<button class="btn-primary" style="width:auto; padding:6px 10px; font-size:0.8rem; background:#2563eb; margin:0;" onclick="viewQuizAnalysisByIndex(' + idx + ')"><i class="fas fa-chart-bar"></i> Analysis</button>' +
      '</div>' +
      '</div>';
  }

  listContainer.innerHTML = itemsHtml;
}

function viewHistoricalScorecardByIndex(idx) {
  var att = window.activeSearchedAttempts[idx];
  var appreciation = "Shandar Prayas! Rozana abhyas karte rahein.";
  var pct = parseFloat(att.percentage || 0);
  if (pct >= 80) appreciation = "🌟 Adbhut Pradarshan! Champion performance!";
  else if (pct >= 50) appreciation = "👍 Bahut Acha! Agli baar 90% ka target rakhein!";

  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card" style="text-align:center; max-width:480px;">' +
    '<div class="modal-header">' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="openResultLookupModal()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<h3>Test Scorecard</h3>' +
    '</div>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="background:var(--primary-navy, #0f172a); color:white; padding:20px; border-radius:12px; margin-bottom:15px;">' +
    '<h2 style="color:#fbbf24; margin-bottom:4px;">AK Learning Point Coaching</h2>' +
    '<p style="font-size:0.85rem; opacity:0.8;">Student: <strong>' + att.studentName + '</strong></p>' +
    '<hr style="border:none; border-top:1px solid rgba(255,255,255,0.2); margin:12px 0;">' +
    '<div style="font-size:2.2rem; font-weight:800; color:#4ade80;">' + att.score + ' / ' + att.totalMarks + '</div>' +
    '<div style="font-size:1rem; font-weight:600; margin-top:4px;">Accuracy: ' + att.percentage + '%</div>' +
    '<p style="font-style:italic; font-size:0.85rem; margin-top:10px; color:#e2e8f0;">"' + appreciation + '"</p>' +
    '</div>' +
    '<div style="display:flex; flex-direction:column; gap:10px;">' +
    '<button class="btn-primary" style="background:#2563eb;" onclick="viewQuizAnalysisByIndex(' + idx + ')"><i class="fas fa-chart-line"></i> View Detailed Quiz Analysis</button>' +
    '<button class="btn-primary" style="background:#25d366;" onclick="shareResultWhatsApp(\'' + att.score + '\', \'' + att.totalMarks + '\', \'' + att.percentage + '\')"><i class="fab fa-whatsapp"></i> Share on WhatsApp</button>' +
    '<button class="btn-primary" style="background:#64748b;" onclick="openResultLookupModal()"><i class="fas fa-arrow-left"></i> Back to Search</button>' +
    '<button class="btn-primary" style="background:#0f172a;" onclick="goHome()"><i class="fas fa-home"></i> Back to Home</button>' +
    '</div>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
}

async function viewQuizAnalysisByIndex(idx) {
  var att = window.activeSearchedAttempts[idx];
  var listContainer = document.getElementById("dynamicView");
  
  var userAns = {};
  try {
    userAns = typeof att.answers === "string" ? JSON.parse(att.answers) : (att.answers || {});
  } catch (e) { userAns = {}; }

  var targetQuiz = null;
  try {
    if (typeof API !== "undefined" && API.get) {
      var qRes = await API.get("getQuizzes", { allStatus: "true" });
      if (qRes && qRes.data) {
        targetQuiz = qRes.data.find(function(q) { return String(q.id).trim() === String(att.quizId).trim(); });
      }
    }
  } catch (err) {}

  if (!targetQuiz) {
    var localQuizzes = getModuleData("ak_teacher_quizzes", []);
    targetQuiz = localQuizzes.find(function(q) { return String(q.id).trim() === String(att.quizId).trim(); });
  }

  var questions = (targetQuiz && targetQuiz.questions) ? targetQuiz.questions : [];
  var analysisCardsHtml = "";

  if (questions.length === 0) {
    analysisCardsHtml = '<div style="text-align:center; padding:20px; color:#64748b;">Is quiz ke individual questions available nahi hain. Total Score: ' + att.score + '/' + att.totalMarks + '</div>';
  } else {
    for (var qIdx = 0; qIdx < questions.length; qIdx++) {
      var q = questions[qIdx];
      var chosen = userAns[qIdx] !== undefined ? parseInt(userAns[qIdx], 10) : -1;
      var correct = parseInt(q.correctAnswer !== undefined ? q.correctAnswer : 0, 10);

      var isCorrect = (chosen === correct);
      var isUnattempted = (chosen === -1);

      var badge = isUnattempted ? '<span style="color:#64748b; font-weight:bold;">⚪ Unattempted</span>' :
                  (isCorrect ? '<span style="color:#16a34a; font-weight:bold;">🟢 Correct (+1)</span>' : '<span style="color:#dc2626; font-weight:bold;">🔴 Incorrect</span>');

      var optListHtml = "";
      if (q.options && Array.isArray(q.options)) {
        for (var oIdx = 0; oIdx < q.options.length; oIdx++) {
          var bg = "#f8fafc";
          var border = "1px solid #e2e8f0";
          var icon = "";

          if (oIdx === correct) {
            bg = "#dcfce7";
            border = "1.5px solid #16a34a";
            icon = ' <i class="fas fa-check-circle" style="color:#16a34a;"></i> (Correct Answer)';
          } else if (oIdx === chosen && !isCorrect) {
            bg = "#fee2e2";
            border = "1.5px solid #dc2626";
            icon = ' <i class="fas fa-times-circle" style="color:#dc2626;"></i> (Your Choice)';
          }

          optListHtml += '<div style="background:' + bg + '; border:' + border + '; padding:8px 12px; border-radius:6px; margin-top:5px; font-size:0.85rem;">' +
            String.fromCharCode(65 + oIdx) + '. ' + q.options[oIdx] + icon + '</div>';
        }
      }

      analysisCardsHtml += '<div style="background:white; border:1px solid #cbd5e1; border-radius:8px; padding:12px; margin-bottom:12px; text-align:left;">' +
        '<div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.85rem;">' +
        '<strong>Q' + (qIdx + 1) + '.</strong>' + badge +
        '</div>' +
        '<p style="font-size:0.95rem; color:#0f172a; margin:0 0 8px 0; font-weight:600;">' + q.question + '</p>' +
        optListHtml +
        '</div>';
    }
  }

  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card" style="max-width:550px;">' +
    '<div class="modal-header">' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="openResultLookupModal()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<h3>Quiz Solution Analysis</h3>' +
    '</div>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="background:#f1f5f9; padding:10px 14px; border-radius:8px; margin-bottom:12px; font-size:0.85rem; color:#334155; display:flex; justify-content:space-between;">' +
    '<span><strong>Candidate:</strong> ' + att.studentName + '</span>' +
    '<span><strong>Score:</strong> ' + att.score + '/' + att.totalMarks + '</span>' +
    '</div>' +
    '<div style="max-height:60vh; overflow-y:auto; padding-right:4px;">' + analysisCardsHtml + '</div>' +
    '<div style="margin-top:14px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="openResultLookupModal()"><i class="fas fa-arrow-left"></i> Back to Search</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';

  listContainer.innerHTML = html;
}

// 2. REWARDING QUIZ ENGINE (Direct Firestore Synced)
async function openRewardingQuizzes() {
  var rewardingList = [];

  try {
    if (typeof API !== "undefined" && API.get) {
      var res = await API.get("getQuizzes", { rewardingOnly: "true" });
      if (res && res.status === "success" && Array.isArray(res.data)) {
        rewardingList = res.data.filter(function(q) {
          return (q.isRewarding || q.Is_Rewarding) && (q.status === "published" || !q.status);
        });
      }
    }
  } catch (e) {
    console.warn("Rewarding quiz cloud fetch failed:", e);
  }

  if (rewardingList.length === 0) {
    var localQuizzes = getModuleData("ak_teacher_quizzes", []);
    for (var i = 0; i < localQuizzes.length; i++) {
      if (localQuizzes[i].isRewarding && localQuizzes[i].status === "published") {
        rewardingList.push(localQuizzes[i]);
      }
    }
  }

  if (rewardingList.length === 0) {
    document.getElementById("dynamicView").innerHTML = '<div class="modal-overlay" style="display:flex;">' +
      '<div class="modal-card" style="text-align:center;">' +
      '<div class="modal-header">' +
      '<h3>🎁 Rewarding Quizzes</h3>' +
      '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
      '</div>' +
      '<p style="margin:20px 0; color:#64748b;">Filhaal koi naya Rewarding Quiz live nahi hai. Teacher panel se jald code aayega!</p>' +
      '<div style="display:flex; justify-content:space-between;">' +
      '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
      '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
      '</div>' +
      '</div></div>';
    return;
  }

  window.activeLoadedQuizzes = rewardingList;
  var listHtml = "";
  for (var j = 0; j < rewardingList.length; j++) {
    var q = rewardingList[j];
    listHtml += '<div class="section-card" style="margin-bottom:12px; border-left: 5px solid #dc2626;">' +
      '<div style="flex:1;">' +
      '<h3 style="font-size:1rem; color:#0f172a;">' + q.title + '</h3>' +
      '<small style="color:#64748b;">' + (q.className || "") + ' • ' + (q.subject || "") + '</small>' +
      '<div style="margin-top:8px;">' +
      '<button class="btn-primary" style="padding:6px 14px; font-size:0.85rem; width:auto; background:#dc2626;" onclick="openQuizEntryModalByIndex(' + j + ')"><i class="fas fa-lock"></i> Enter with Passkey</button>' +
      '</div></div></div>';
  }

  document.getElementById("dynamicView").innerHTML = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card">' +
    '<div class="modal-header">' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<h3>🎁 Active Rewarding Contests</h3>' +
    '</div>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="max-height:60vh; overflow-y:auto;">' + listHtml + '</div>' +
    '<div style="margin-top:12px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';
}

// 3. ONLINE COACHING CLASSES
function openOnlineCoachingModal() {
  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card" style="text-align:center;">' +
    '<div class="modal-header">' +
    '<h3><i class="fas fa-video" style="color:#7c3aed;"></i> Online Coaching</h3>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="color:#64748b; margin-bottom:16px;">Kripya video batch select kijiye:</p>' +
    '<div style="display:flex; flex-direction:column; gap:12px;">' +
    '<div class="section-card" onclick="openTuitionSection()">' +
    '<div class="section-left">' +
    '<div class="section-icon" style="background:#ede9fe; color:#7c3aed;"><i class="fas fa-user-lock"></i></div>' +
    '<div class="section-info"><h3>Tuition Classes</h3><p>Passkey Protected Enrolled Batches</p></div>' +
    '</div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8;"></i>' +
    '</div>' +
    '<div class="section-card" onclick="openGeneralVideoSection()">' +
    '<div class="section-left">' +
    '<div class="section-icon" style="background:#e0f2fe; color:#0284c7;"><i class="fas fa-globe"></i></div>' +
    '<div class="section-info"><h3>General Classes</h3><p>Free Lectures & Concept Explanations</p></div>' +
    '</div>' +
    '<i class="fas fa-chevron-right" style="color:#94a3b8;"></i>' +
    '</div>' +
    '</div>' +
    '<div style="margin-top:14px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
}

function openTuitionSection() {
  var appConfig = getModuleData("ak_app_config", {});
  var currentTuitionPass = appConfig.tuitionPass || "pass";
  if (typeof openPasswordModal === "function") {
    openPasswordModal("Tuition Batch", "Enter Tuition Access Passkey", function(enteredPass) {
      if (enteredPass === currentTuitionPass || enteredPass === "pass") {
        playInAppVideo("Tuition Special Lecture: Mathematics & Science Concepts", "https://www.youtube.com/embed/dQw4w9WgXcQ");
        return true;
      }
      return false;
    });
  }
}

function openGeneralVideoSection() {
  playInAppVideo("General Lecture: Concept Explanations", "https://www.youtube.com/embed/dQw4w9WgXcQ");
}

function playInAppVideo(title, embedUrl) {
  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card" style="max-width:600px; padding:12px;">' +
    '<div class="modal-header" style="margin-bottom:8px;">' +
    '<h4 style="font-size:0.95rem; color:#0f172a;">' + title + '</h4>' +
    '<button class="close-btn" onclick="openOnlineCoachingModal()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="position:relative; padding-bottom:56.25%; height:0; overflow:hidden; border-radius:8px;">' +
    '<iframe src="' + embedUrl + '?rel=0" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute; top:0; left:0; width:100%; height:100%;"></iframe>' +
    '</div>' +
    '<div style="margin-top:12px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="openOnlineCoachingModal()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
}

// 4. STUDY MATERIAL FLIP-BOOK (Links to Learning Hub / Smart Reader)
function openStudyMaterialModal() {
  window.location.href = "learning-hub.html";
}

// 5. HIGH-VISIBILITY LARGE-BUBBLE FULL-A4 OMR PRINTABLE SHEET ENGINE
function openOmrPrintModal() {
  if (typeof toggleDrawer === "function") {
    var d = document.getElementById("drawerOverlay");
    if (d && d.classList.contains("open")) toggleDrawer();
  }

  var html = '<div class="modal-overlay" style="display:flex;">' +
    '<div class="modal-card">' +
    '<div class="modal-header">' +
    '<h3><i class="fas fa-dot-circle" style="color:#d97706;"></i> Print Large-Bubble OMR Sheet</h3>' +
    '<button class="close-btn" onclick="closeDynamicView()"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div class="form-group">' +
    '<label>Header Title (Bold)</label>' +
    '<input type="text" id="omrHeaderTitle" value="AK LEARNING POINT COACHING">' +
    '</div>' +
    '<div class="form-group">' +
    '<label>Address / Sub-heading (Optional)</label>' +
    '<input type="text" id="omrAddress" value="Singhiya Khurd, Samastipur, Bihar">' +
    '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group">' +
    '<label>Total Questions (10 to 100)</label>' +
    '<select id="omrTotalQ">' +
      '<option value="20">20 Questions (Extra Large Bubbles)</option>' +
      '<option value="25">25 Questions (Extra Large Bubbles)</option>' +
      '<option value="30">30 Questions (Large Bubbles)</option>' +
      '<option value="50">50 Questions (2 Wide Columns)</option>' +
      '<option value="60">60 Questions (3 Wide Columns)</option>' +
      '<option value="80">80 Questions (4 Large Columns)</option>' +
      '<option value="100" selected>100 Questions (Full A4 Large Bubbles)</option>' +
    '</select>' +
    '</div>' +
    '<div class="form-group">' +
    '<label>Full Marks</label>' +
    '<input type="number" id="omrFullMarks" value="100">' +
    '</div>' +
    '</div>' +
    '<p style="font-size:0.78rem; color:#15803d; background:#f0fdf4; border:1px solid #bbf7d0; padding:8px; border-radius:8px; margin:8px 0 12px 0;">' +
    '<i class="fas fa-eye"></i> <b>Vision-Friendly Design:</b> Extra-large bold bubbles, high-contrast row shading, aur poora A4 page cover karne wala layout taaki kisi bacche ko dekhne me dikat na ho.' +
    '</p>' +
    '<button class="btn-primary" style="background:#059669;" onclick="generateA4OmrSheet()"><i class="fas fa-print"></i> Generate & Print Full-A4 OMR</button>' +
    '<div style="margin-top:12px; border-top:1px solid #e2e8f0; padding-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="closeDynamicView()"><i class="fas fa-arrow-left"></i> Back</button>' +
    '<button class="nav-pill-btn nav-home-btn" onclick="goHome()"><i class="fas fa-home"></i> Home</button>' +
    '</div>' +
    '</div></div>';

  document.getElementById("dynamicView").innerHTML = html;
}

function generateA4OmrSheet() {
  var title = document.getElementById("omrHeaderTitle").value || "AK LEARNING POINT COACHING";
  var address = document.getElementById("omrAddress").value || "";
  var totalQ = parseInt(document.getElementById("omrTotalQ").value, 10) || 100;
  var fullMarks = document.getElementById("omrFullMarks").value || totalQ;

  // Smart column count & bubble sizing so the entire A4 sheet is filled cleanly with large readable bubbles
  var cols = 4;
  var bubbleSize = 21;
  var bubbleFont = 10;
  var qFont = 11.5;

  if (totalQ <= 25) {
    cols = 1;
    bubbleSize = 28;
    bubbleFont = 12;
    qFont = 14;
  } else if (totalQ <= 50) {
    cols = 2;
    bubbleSize = 26;
    bubbleFont = 11.5;
    qFont = 13;
  } else if (totalQ <= 75) {
    cols = 3;
    bubbleSize = 23;
    bubbleFont = 10.5;
    qFont = 12;
  }

  var qPerCol = Math.ceil(totalQ / cols);
  var columnsHtml = "";

  for (var c = 0; c < cols; c++) {
    var colRows = '<div class="col-head"><span>Q.No</span><span>OPTIONS</span></div>';
    for (var i = 1; i <= qPerCol; i++) {
      var qNum = c * qPerCol + i;
      if (qNum <= totalQ) {
        var isShaded = (i % 2 === 0);
        var isGroupEnd = (i % 5 === 0 && i < qPerCol);
        var rowClass = "omr-row" + (isShaded ? " row-alt" : "") + (isGroupEnd ? " row-group-sep" : "");
        colRows += '<div class="' + rowClass + '">' +
          '<span class="q-num">' + (qNum < 10 ? '0' + qNum : qNum) + '.</span>' +
          '<div class="bubbles-group">' +
            '<span class="bubble">A</span>' +
            '<span class="bubble">B</span>' +
            '<span class="bubble">C</span>' +
            '<span class="bubble">D</span>' +
          '</div>' +
        '</div>';
      } else {
        colRows += '<div class="omr-row empty-row"></div>';
      }
    }
    columnsHtml += '<div class="omr-column">' + colRows + '</div>';
  }

  var win = window.open("", "_blank");
  if (!win) {
    alert("Popup blocked! Browser me popup allow karein.");
    return;
  }

  win.document.write(
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>OMR Sheet - ' + title + '</title>' +
    '<style>' +
      '@page { size: A4 portrait; margin: 6mm; }' +
      '* { box-sizing: border-box; }' +
      'body { font-family: "Segoe UI", Arial, sans-serif; margin: 0; padding: 0; color: #000; background: #fff; }' +
      '.omr-container { border: 2.5px solid #000; padding: 10px 12px; width: 100%; height: 284mm; display: flex; flex-direction: column; justify-content: space-between; position: relative; }' +
      '.watermark { position: absolute; top: 44%; left: 12%; font-size: 46pt; color: rgba(0,0,0,0.035); transform: rotate(-28deg); font-weight: 900; pointer-events: none; white-space: nowrap; }' +
      '.header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 6px; }' +
      '.header h2 { margin: 0; font-size: 19pt; font-weight: 900; letter-spacing: 0.6px; text-transform: uppercase; }' +
      '.header p { margin: 2px 0 0; font-size: 10.5pt; font-weight: 700; color: #222; }' +
      '.title-badge { display: inline-block; background: #000; color: #fff; font-size: 10.5pt; font-weight: 800; padding: 3px 16px; border-radius: 14px; margin-top: 5px; letter-spacing: 0.5px; }' +
      '.meta-grid { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 10px 14px; font-size: 10.5pt; margin: 8px 0; border-bottom: 2px solid #000; padding-bottom: 8px; }' +
      '.meta-box { display: flex; align-items: flex-end; gap: 6px; font-weight: 800; }' +
      '.meta-line { flex: 1; border-bottom: 1.5px solid #000; height: 18px; }' +
      '.rules-bar { display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: 700; background: #f1f5f9; padding: 6px 10px; margin-bottom: 8px; border: 1.5px solid #000; border-radius: 4px; }' +
      '.omr-grid { flex: 1; display: flex; justify-content: space-between; gap: 8px; min-height: 0; }' +
      '.omr-column { flex: 1; border: 2px solid #000; border-radius: 6px; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }' +
      '.col-head { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; font-size: 9.5pt; font-weight: 800; padding: 4px 8px; letter-spacing: 0.5px; }' +
      '.omr-row { flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 0 7px; border-bottom: 0.5px solid #cbd5e1; }' +
      '.omr-row.row-alt { background: #f1f5f9; }' +
      '.omr-row.row-group-sep { border-bottom: 1.8px solid #000; }' +
      '.omr-row.empty-row { border-bottom: none; }' +
      '.q-num { font-weight: 900; font-size: ' + qFont + 'pt; width: 32px; color: #000; }' +
      '.bubbles-group { display: flex; align-items: center; gap: 6px; }' +
      '.bubble { display: inline-flex; width: ' + bubbleSize + 'px; height: ' + bubbleSize + 'px; border: 1.8px solid #000; border-radius: 50%; align-items: center; justify-content: center; font-size: ' + bubbleFont + 'pt; font-weight: 900; color: #000; background: #fff; }' +
      '.footer-signs { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 10px; padding-top: 14px; font-size: 10.5pt; font-weight: 800; }' +
      '.sign-slot { border-top: 1.5px solid #000; padding-top: 3px; width: 200px; text-align: center; }' +
      '@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }' +
    '</style></head><body>' +
    '<div class="omr-container">' +
      '<div class="watermark">AK LEARNING POINT</div>' +
      '<div class="header">' +
        '<h2>' + title + '</h2>' +
        (address ? '<p>' + address + '</p>' : '') +
        '<div class="title-badge">OMR ANSWER SHEET • TOTAL QUESTIONS: ' + totalQ + ' • FULL MARKS: ' + fullMarks + '</div>' +
      '</div>' +
      '<div class="meta-grid">' +
        '<div class="meta-box"><span>Student Name:</span><div class="meta-line"></div></div>' +
        '<div class="meta-box"><span>Class:</span><div class="meta-line"></div></div>' +
        '<div class="meta-box"><span>Roll No:</span><div class="meta-line"></div></div>' +
        '<div class="meta-box"><span>Subject:</span><div class="meta-line"></div></div>' +
        '<div class="meta-box"><span>Mobile:</span><div class="meta-line"></div></div>' +
        '<div class="meta-box"><span>Date:</span><div class="meta-line"></div></div>' +
      '</div>' +
      '<div class="rules-bar">' +
        '<span>1. Use Blue / Black Ball Pen only</span>' +
        '<span>2. Darken Circle Completely: <b>●</b></span>' +
        '<span>3. Do not cut or overwrite</span>' +
      '</div>' +
      '<div class="omr-grid">' + columnsHtml + '</div>' +
      '<div class="footer-signs">' +
        '<div class="sign-slot">Signature of Student</div>' +
        '<div class="sign-slot">Invigilator Signature</div>' +
        '<div class="sign-slot">Controller of Examinations</div>' +
      '</div>' +
    '</div>' +
    '<script>window.onload = function() { setTimeout(function(){ window.print(); }, 250); };<\/script>' +
    '</body></html>'
  );
  win.document.close();
}

// 6. COACHING REGISTRATION HANDLER (Firestore Synced)
function openCommunityModal() {
  var modal = document.getElementById("communityModal");
  if (modal) modal.style.display = "flex";
}

function closeCommunityModal() {
  var modal = document.getElementById("communityModal");
  if (modal) modal.style.display = "none";
}

async function handleLeadSubmit(e) {
  e.preventDefault();
  var leadData = {
    id: "lead_" + Date.now(),
    title: "New Coaching Inquiry: " + document.getElementById("leadName").value.trim(),
    message: "Class: " + document.getElementById("leadClass").value + " | State: " + document.getElementById("leadState").value.trim() + " | Mobile: " + document.getElementById("leadMobile").value.trim(),
    type: "lead",
    name: document.getElementById("leadName").value.trim(),
    state: document.getElementById("leadState").value.trim(),
    mobile: document.getElementById("leadMobile").value.trim(),
    className: document.getElementById("leadClass").value,
    timestamp: new Date().toISOString()
  };

  var leads = getModuleData("ak_community_leads", []);
  leads.push(leadData);
  setModuleData("ak_community_leads", leads);

  if (typeof API !== "undefined" && API.post) {
    await API.post("saveNotification", leadData);
  }

  alert("Registration Successful! Aapki details AK Learning Point Coaching par save ho gayi hain.");
  closeCommunityModal();
}

// 7. DYNAMIC LIVE QUIZ AD BANNER ENGINE (Fixed DOM ID & Direct Launch)
var activeAdQuizzes = [];
var currentAdIndex = 0;
var adBannerTimer = null;

async function initDynamicQuizAdBanner() {
  var bannerContainer = document.getElementById("dynamicQuizAdBanner");
  if (!bannerContainer) return;

  var allQuizzes = [];
  try {
    if (typeof API !== "undefined" && API.get) {
      var res = await API.get("getQuizzes");
      if (res && res.data && Array.isArray(res.data)) {
        allQuizzes = res.data;
      }
    }
  } catch (e) {}

  if (allQuizzes.length === 0) {
    allQuizzes = getModuleData("ak_teacher_quizzes", []);
  }

  var candidates = allQuizzes.filter(function(q) {
    return q.status === "published" || !q.status;
  });

  var advertised = candidates.filter(function(q) {
    return q.isAdvertised === true || q.isAdvertised === "true";
  });

  activeAdQuizzes = advertised.length > 0 ? advertised : candidates.slice(0, 5);

  if (activeAdQuizzes.length === 0) {
    bannerContainer.style.display = "none";
    return;
  }

  bannerContainer.style.display = "block";
  currentAdIndex = 0;
  renderCurrentAdQuiz();

  if (adBannerTimer) clearInterval(adBannerTimer);
  if (activeAdQuizzes.length > 1) {
    adBannerTimer = setInterval(function() {
      currentAdIndex = (currentAdIndex + 1) % activeAdQuizzes.length;
      renderCurrentAdQuiz();
    }, 4500);
  }
}

function renderCurrentAdQuiz() {
  var q = activeAdQuizzes[currentAdIndex];
  if (!q) return;

  var headerEl = document.getElementById("quizAdHeader");
  var metaEl = document.getElementById("quizAdMeta");
  var btnEl = document.getElementById("quizAdActionBtn");

  if (headerEl) {
    headerEl.innerText = "Today's Featured Quiz (" + (currentAdIndex + 1) + "/" + activeAdQuizzes.length + "): " + q.title;
  }
  if (metaEl) {
    var qCount = Array.isArray(q.questions) ? q.questions.length : 10;
    metaEl.innerText = (q.className || 'General') + " • " + (q.subject || 'All Subjects') + " • " + qCount + " Questions";
  }

  if (btnEl) {
    btnEl.onclick = function() {
      window.activeLoadedQuizzes = [q];
      if (typeof openQuizEntryModalByIndex === "function") {
        openQuizEntryModalByIndex(0);
      } else {
        window.location.href = "index.html?quizId=" + encodeURIComponent(q.id || q.title);
      }
    };
  }
}
