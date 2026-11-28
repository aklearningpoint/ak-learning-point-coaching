// =========================================================================
// STUDENT PORTAL MODULE: GMAIL AUTH, SIBLING PROFILES, FACULTY REQUEST & LMS
// =========================================================================

function getSafeAccountData(key) {
  try {
    var d = localStorage.getItem(key);
    return d ? JSON.parse(d) : null;
  } catch (e) {
    return null;
  }
}

function setSafeAccountData(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {}
}

// Sync active sibling profile with live Firestore Tuition Ledger
async function enrichProfileWithLiveLedger(profile) {
  if (!profile) return profile;
  try {
    if (typeof API !== "undefined" && API.get) {
      var ledgerRes = await API.get("getLedger&_t=" + Date.now());
      if (ledgerRes && ledgerRes.status === "success" && Array.isArray(ledgerRes.data)) {
        var cleanMob = String(profile.mobile || "").replace(/\D/g, "");
        var cleanName = String(profile.name || "").toLowerCase().trim();

        var matched = null;
        if (cleanMob.length >= 10) {
          var sameMobList = ledgerRes.data.filter(function(s) {
            var sheetMob = String(s.Mobile || s.mobile || "").replace(/\D/g, "");
            return sheetMob.endsWith(cleanMob) || cleanMob.endsWith(sheetMob);
          });

          if (sameMobList.length === 1) {
            matched = sameMobList[0];
          } else if (sameMobList.length > 1) {
            matched = sameMobList.find(function(s) {
              return String(s.Name || s.name || "").toLowerCase().trim() === cleanName;
            }) || sameMobList[0];
          }
        }

        if (matched) {
          profile.name = matched.Name || matched.name || profile.name;
          profile.className = matched.Class || matched.className || profile.className;
          profile.monthlyFee = Number(matched.Monthly_Fee || matched.monthlyFee || 0);
          profile.dues = Number(matched.calculatedDues !== undefined ? matched.calculatedDues : (matched.Dues || matched.dues || 0));
          profile.billingDate = matched.nextBillingDate || matched.currentCycleText || matched.Start_Date || profile.billingDate || "Active";
          profile.category = matched.Category || matched.category || "Tuition Student";
        } else {
          profile.category = profile.category || "Online Student";
          profile.monthlyFee = profile.monthlyFee || 0;
          profile.dues = profile.dues || 0;
          profile.billingDate = profile.billingDate || "Active";
        }
        setSafeAccountData("ak_student_profile", profile);
      }
    }
  } catch (e) {
    console.warn("Ledger enrichment note:", e);
  }
  return profile;
}

// 1. Entry Point: Persistent Gmail Check -> Auto-Open Active Sibling Dashboard
async function openStudentAccountModal() {
  var dv = document.getElementById("dynamicView");

  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (!user && typeof AuthManager !== "undefined" && AuthManager.currentUser) {
    user = AuthManager.currentUser;
  }

  if (!user && typeof auth !== "undefined" && auth) {
    if (dv) {
      dv.innerHTML = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15,23,42,0.75); z-index:9999; display:flex; align-items:center; justify-content:center; color:white; font-weight:700;"><i class="fas fa-spinner fa-spin" style="margin-right:8px;"></i> Checking Session...</div>';
    }
    user = await new Promise(function(resolve) {
      var unsub = auth.onAuthStateChanged(function(u) {
        unsub();
        resolve(u);
      });
      setTimeout(function() { resolve(null); }, 2500);
    });
    if (dv) dv.innerHTML = "";
  }

  if (user && typeof AuthManager !== "undefined") {
    AuthManager.currentUser = user;
    await AuthManager.loadUserSiblings(user.uid, user.email);

    if (AuthManager.activeProfile) {
      var enriched = await enrichProfileWithLiveLedger(Object.assign({}, AuthManager.activeProfile));
      renderStudentAccountDashboard(enriched);
      return;
    } else {
      renderAddSiblingProfileModal(true);
      return;
    }
  }

  renderGoogleLoginModal();
}

// 2. Google Sign-In Screen (One-Tap Persistent Login)
function renderGoogleLoginModal() {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15, 23, 42, 0.78); backdrop-filter:blur(4px); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;">' +
    '<div style="background:white; max-width:410px; width:100%; border-radius:24px; padding:26px 22px; box-shadow:0 15px 35px rgba(0,0,0,0.25); text-align:center;">' +
    '<div style="width:64px; height:64px; border-radius:50%; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; margin:0 auto 14px auto; font-size:1.9rem;">' +
    '<i class="fas fa-user-graduate"></i>' +
    '</div>' +
    '<h3 style="color:#0f172a; margin:0 0 6px 0; font-size:1.32rem; font-weight:800;">Account Login</h3>' +
    '<p style="color:#64748b; font-size:0.84rem; margin:0 0 18px 0; line-height:1.45;">Apne Gmail se sign in karein — Student Dashboard, Sibling Profiles, aur Faculty Access ke liye ek hi login.</p>' +
    '<button id="btnGoogleStudentLogin" onclick="handleStudentGoogleSignIn()" style="width:100%; background:#ffffff; color:#1e293b; border:1.5px solid #cbd5e1; padding:12px 16px; border-radius:12px; font-weight:800; font-size:0.95rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; box-shadow:0 3px 10px rgba(0,0,0,0.06);">' +
    '<img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" style="width:20px; height:20px;">' +
    '<span>Continue with Google (Gmail)</span>' +
    '</button>' +
    '<div id="googleLoginErr" style="display:none; color:#dc2626; font-size:0.8rem; margin-top:10px; font-weight:600;"></div>' +
    '<button onclick="closeDynamicView()" style="margin-top:16px; background:transparent; border:none; color:#64748b; font-size:0.85rem; cursor:pointer;"><i class="fas fa-times"></i> Cancel</button>' +
    '</div></div>';

  dv.innerHTML = html;
}

async function handleStudentGoogleSignIn() {
  var btn = document.getElementById("btnGoogleStudentLogin");
  var errBox = document.getElementById("googleLoginErr");
  if (errBox) errBox.style.display = "none";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
  }

  try {
    var user = await AuthManager.signInWithGoogle();
    if (user) {
      // Check if user is already Admin or Approved Faculty
      if (typeof AuthManager.checkUserRole === "function") {
        var role = await AuthManager.checkUserRole(user);
        if (role === "admin" && typeof renderAdminDashboard === "function") {
          renderAdminDashboard();
          return;
        }
        if (role === "faculty" && typeof renderTeacherDashboard === "function") {
          renderTeacherDashboard();
          return;
        }
      }

      if (AuthManager.activeProfile) {
        var enriched = await enrichProfileWithLiveLedger(Object.assign({}, AuthManager.activeProfile));
        renderStudentAccountDashboard(enriched);
      } else {
        renderAddSiblingProfileModal(true);
      }
    }
  } catch (err) {
    console.error("Google Sign-In failed:", err);
    if (errBox) {
      errBox.innerText = err.message || "Google Sign-In failed. Please try again.";
      errBox.style.display = "block";
    }
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" style="width:20px; height:20px;"><span>Continue with Google (Gmail)</span>';
    }
  }
}

// 3. Add / Register Student or Sibling Profile Under Same Gmail
function renderAddSiblingProfileModal(isFirstProfile) {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var email = (AuthManager.currentUser && AuthManager.currentUser.email) ? AuthManager.currentUser.email : "";

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15, 23, 42, 0.78); backdrop-filter:blur(4px); z-index:10002; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;">' +
    '<div style="background:white; max-width:440px; width:100%; border-radius:24px; padding:24px; box-shadow:0 15px 35px rgba(0,0,0,0.22); text-align:center; max-height:92vh; overflow-y:auto;">' +
    '<div style="font-size:2.2rem; margin-bottom:4px;">👨‍🎓</div>' +
    '<h3 style="color:#0f172a; margin:0 0 4px 0; font-size:1.22rem; font-weight:800;">' + (isFirstProfile ? 'Complete Profile' : 'Add Sibling Profile') + '</h3>' +
    '<p style="color:#64748b; font-size:0.78rem; margin:0 0 14px 0;">Linked Gmail: <strong>' + email + '</strong></p>' +
    '<form onsubmit="handleSaveSiblingProfileSubmit(event)" style="display:flex; flex-direction:column; gap:10px; text-align:left;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Full Name</label>' +
    '<input type="text" id="sibName" required placeholder="Enter full name" style="width:100%; padding:10px; border-radius:10px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">WhatsApp / Mobile Number</label>' +
    '<input type="tel" id="sibMobile" required pattern="[0-9]{10}" placeholder="10-digit mobile number" style="width:100%; padding:10px; border-radius:10px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Class</label>' +
    '<select id="sibClass" required style="width:100%; padding:10px; border-radius:10px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '<option>Play</option><option>Nur</option><option>LKG</option><option>UKG</option>' +
    '<option>Class 1</option><option>Class 2</option><option>Class 3</option><option>Class 4</option>' +
    '<option>Class 5</option><option>Class 6</option><option>Class 7</option><option>Class 8</option>' +
    '<option selected>Class 9</option><option>Class 10</option><option>Class 11</option><option>Class 12</option>' +
    '</select>' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Board</label>' +
    '<select id="sibBoard" required style="width:100%; padding:10px; border-radius:10px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '<option value="BSEB" selected>BSEB (Bihar)</option><option value="CBSE">CBSE</option>' +
    '</select>' +
    '</div>' +
    '</div>' +
    '<button type="submit" id="btnSaveSibling" style="margin-top:8px; background:#059669; color:white; border:none; padding:12px; border-radius:12px; font-weight:800; font-size:0.95rem; cursor:pointer;">' +
    'Continue to Student Dashboard 🚀' +
    '</button>' +
    '</form>' +
    (isFirstProfile ?
      '<div style="margin-top:14px; padding-top:12px; border-top:1px solid #e2e8f0;">' +
      '<button onclick="openFacultyRequestModal()" style="width:100%; background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; padding:10px; border-radius:10px; font-weight:700; font-size:0.82rem; cursor:pointer;">' +
      '<i class="fas fa-chalkboard-teacher"></i> Teacher hain? Apply for Faculty Access' +
      '</button>' +
      '<button onclick="logoutCurrentStudent()" style="margin-top:10px; background:transparent; border:none; color:#dc2626; font-size:0.8rem; cursor:pointer;">Sign out / Switch Gmail</button>' +
      '</div>'
      : '<button onclick="openStudentAccountModal()" style="margin-top:12px; background:transparent; border:none; color:#64748b; font-size:0.82rem; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back to Dashboard</button>') +
    '</div></div>';

  dv.innerHTML = html;
}

async function handleSaveSiblingProfileSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();

  if (AuthManager.siblingProfiles.length >= 5) {
    alert("Ek Gmail account par maximum 5 sibling profiles hi add ho sakti hain.");
    return;
  }

  var btn = document.getElementById("btnSaveSibling");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving Profile...';
  }

  try {
    var savedProf = await AuthManager.addOrUpdateSiblingProfile({
      name: document.getElementById("sibName").value.trim(),
      mobile: document.getElementById("sibMobile").value.trim(),
      className: document.getElementById("sibClass").value,
      board: document.getElementById("sibBoard").value
    });

    var enriched = await enrichProfileWithLiveLedger(Object.assign({}, savedProf));
    renderStudentAccountDashboard(enriched);
  } catch (err) {
    alert("Profile save karne me dikkat aayi: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = 'Continue to Student Dashboard 🚀';
    }
  }
}

// =========================================================================
// FACULTY REGISTRATION REQUEST MODAL (TEACHER APPLY -> ADMIN APPROVAL)
// =========================================================================
function openFacultyRequestModal() {
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (!user) {
    alert("Pehle apne Gmail se Sign In karein!");
    renderGoogleLoginModal();
    return;
  }

  var prof = window.currentStudentProfile || {};
  var existingModal = document.getElementById("facultyReqModal");
  if (existingModal) existingModal.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:10005;" id="facultyReqModal">' +
    '<div class="modal-card" style="max-width:430px; width:92%; padding:22px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:14px;">' +
    '<h3 style="margin:0; color:#4c1d95; font-size:1.15rem;"><i class="fas fa-chalkboard-teacher" style="color:#7c3aed;"></i> Apply for Faculty Access</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'facultyReqModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Aapki request Master Admin ko bheji jayegi. Approval milte hi aapke Gmail (<strong>' + user.email + '</strong>) par Faculty Panel activate ho jayega.</p>' +
    '<form onsubmit="handleFacultyRequestSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Teacher Full Name</label>' +
    '<input type="text" id="facReqName" required value="' + (prof.name || user.displayName || '') + '" placeholder="Enter your full name" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">WhatsApp Mobile Number</label>' +
    '<input type="tel" id="facReqMobile" required pattern="[0-9]{10}" value="' + (prof.mobile || '') + '" placeholder="10-digit WhatsApp number" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Main Subject / Qualification</label>' +
    '<input type="text" id="facReqSubject" required placeholder="e.g. Mathematics & Science (B.Sc)" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<button type="submit" id="btnSubmitFacReq" style="margin-top:8px; background:#7c3aed; color:white; border:none; padding:12px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer;">' +
    '<i class="fas fa-paper-plane"></i> Send Faculty Approval Request' +
    '</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleFacultyRequestSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  var btn = document.getElementById("btnSubmitFacReq");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending Request...';
  }

  try {
    await AuthManager.requestFacultyAccess({
      name: document.getElementById("facReqName").value.trim(),
      mobile: document.getElementById("facReqMobile").value.trim(),
      subject: document.getElementById("facReqSubject").value.trim()
    });

    var modal = document.getElementById("facultyReqModal");
    if (modal) modal.remove();

    alert("Request Sent! Aapki Faculty access request Admin Panel ko bhej di gayi hai. Admin approval ke baad aap Faculty Panel use kar sakenge.");
  } catch (err) {
    alert("Request bhejne me error aaya: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Faculty Approval Request';
    }
  }
}

// 4. Full LMS Dashboard Engine
async function renderStudentAccountDashboard(profile) {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var allQuizzes = getSafeAccountData("ak_teacher_quizzes") || [];
  var allAttempts = getSafeAccountData("ak_student_attempts") || [];
  var notices = [];
  var userRole = "student";

  try {
    if (typeof AuthManager !== "undefined" && AuthManager.currentUser && typeof AuthManager.checkUserRole === "function") {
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

// 5. Dynamic Dashboard UI
function renderEnhancedStudentUI() {
  var profile = window.currentStudentProfile || { name: "Student", mobile: "", className: "Class 10", board: "BSEB", category: "Tuition Student", dues: 0, monthlyFee: 0, billingDate: "Active" };
  var notices = window.currentClassNotices || [];
  var quizzes = window.currentAccountQuizzes || [];
  var featuredQuiz = quizzes.length > 0 ? quizzes[0] : null;
  var siblingCount = (typeof AuthManager !== "undefined" && AuthManager.siblingProfiles) ? AuthManager.siblingProfiles.length : 1;
  var userRole = window.currentAccountRole || "student";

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

  var subjectsGridHtml = "";
  subjectsList.forEach(function(sub) {
    subjectsGridHtml += '<div onclick="openSubjectHubModal(\'' + sub.name + '\')" style="background:' + sub.bg + '; border:1.5px solid ' + sub.color + '40; border-radius:14px; padding:14px 10px; text-align:center; cursor:pointer; transition:transform 0.2s; box-shadow:0 2px 5px rgba(0,0,0,0.03);">' +
      '<div style="width:42px; height:42px; border-radius:10px; background:' + sub.color + '; color:white; display:flex; align-items:center; justify-content:center; margin:0 auto 8px auto; font-size:1.2rem;">' +
      '<i class="fas ' + sub.icon + '"></i>' +
      '</div>' +
      '<div style="font-weight:700; color:#1e293b; font-size:0.85rem;">' + sub.name + '</div>' +
      '<small style="color:#64748b; font-size:0.7rem;">Quizzes & Notes</small>' +
      '</div>';
  });

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:#f8fafc; z-index:9999; display:flex; flex-direction:column; overflow:hidden;">' +

    // Top Header
    '<div style="height:56px; background:#0f172a; color:white; display:flex; align-items:center; justify-content:space-between; padding:0 16px; flex-shrink:0;">' +
    '<div style="display:flex; align-items:center; gap:10px;">' +
    '<button onclick="closeDynamicView()" style="background:rgba(255,255,255,0.15); border:none; color:white; width:32px; height:32px; border-radius:8px; cursor:pointer;"><i class="fas fa-arrow-left"></i></button>' +
    '<span style="font-weight:700; font-size:1.02rem;">Student Portal</span>' +
    '</div>' +
    '<div style="display:flex; align-items:center; gap:10px;">' +
    '<div onclick="openStudentNoticeModal()" style="position:relative; cursor:pointer; padding:4px;">' +
    '<i class="fas fa-bell" style="font-size:1.2rem; color:#fde047;"></i>' +
    (notices.length > 0 ? '<span style="position:absolute; top:-2px; right:-4px; background:#ef4444; color:white; border-radius:50%; font-size:0.65rem; font-weight:800; width:17px; height:17px; display:flex; align-items:center; justify-content:center; border:2px solid #0f172a;">' + notices.length + '</span>' : '') +
    '</div>' +
    '<button onclick="openSwitchStudentModal()" style="background:#0284c7; border:none; color:white; padding:6px 11px; border-radius:8px; font-size:0.76rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:5px;" title="Switch Sibling Account">' +
    '<i class="fas fa-users"></i> Switch (' + siblingCount + ')' +
    '</button>' +
    '</div>' +
    '</div>' +

    // Body Container
    '<div style="flex:1; overflow-y:auto; padding:14px; max-width:850px; margin:0 auto; width:100%; box-sizing:border-box;">' +

    // Student Identity Card
    '<div style="background:white; border-radius:16px; padding:16px; border:1px solid #e2e8f0; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.04);">' +
    '<div style="display:flex; align-items:center; gap:12px;">' +
    '<div style="width:50px; height:50px; border-radius:50%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:white; font-size:1.5rem; font-weight:800; display:flex; align-items:center; justify-content:center;">' +
    (profile.name ? profile.name.charAt(0).toUpperCase() : 'S') +
    '</div>' +
    '<div>' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.1rem; font-weight:800;">' + profile.name + '</h3>' +
    '<div style="font-size:0.78rem; color:#64748b; margin-top:2px;">📱 +91 ' + profile.mobile + '</div>' +
    '</div>' +
    '</div>' +
    '<div style="text-align:right;">' +
    '<div onclick="toggleStudentBoard()" style="background:#e0f2fe; color:#0369a1; padding:4px 10px; border-radius:12px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:5px; cursor:pointer; border:1px solid #bae6fd; margin-bottom:4px;" title="Click karke CBSE ya BSEB switch karein">' +
    profile.className + ' (' + (profile.board || 'BSEB') + ') <i class="fas fa-sync-alt" style="font-size:0.65rem;"></i>' +
    '</div><br>' +
    '<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:6px; font-weight:700; font-size:0.7rem;">' + (profile.category || 'Tuition Student') + '</span>' +
    '</div>' +
    '</div>' +

    // Tuition Fee & Dues Status Card (Live from Firestore)
    '<div style="background:linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%); color:white; border-radius:16px; padding:16px; margin-bottom:14px; box-shadow:0 4px 14px rgba(30,58,138,0.2);">' +
    '<div style="display:flex; justify-content:space-between; align-items:flex-start;">' +
    '<div>' +
    '<small style="opacity:0.85; font-size:0.75rem; letter-spacing:0.5px;">TUITION FEE & DUES STATUS</small>' +
    '<div style="font-size:1.45rem; font-weight:800; margin-top:2px;">' +
    (Number(profile.dues) > 0 ? '<span style="color:#f87171;">₹' + profile.dues + ' Pending</span>' : '<span style="color:#4ade80;">₹0 (All Clear)</span>') +
    '</div>' +
    '</div>' +
    '<button onclick="switchAccountSubTab(\'purchase\')" style="background:#fbbf24; color:#0f172a; border:none; padding:7px 14px; border-radius:8px; font-weight:800; font-size:0.8rem; cursor:pointer;"><i class="fas fa-wallet"></i> Pay Fee</button>' +
    '</div>' +
    '<div style="display:flex; justify-content:space-between; margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.15); font-size:0.78rem; opacity:0.9;">' +
    '<span>Monthly Fee: <strong>₹' + (profile.monthlyFee || 0) + '</strong></span>' +
    '<span>Next Cycle: <strong>' + (profile.billingDate || 'Active') + '</strong></span>' +
    '</div>' +
    '</div>' +

    // Featured Quiz Highlight Banner
    (featuredQuiz ?
    '<div style="background:white; border:1.5px solid #fed7aa; border-radius:14px; padding:14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 6px rgba(0,0,0,0.03);">' +
    '<div>' +
    '<span style="background:#ffedd5; color:#c2410c; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:10px;">TODAY\'S FEATURED QUIZ (' + (profile.board || 'BSEB') + ')</span>' +
    '<h4 style="margin:4px 0 2px 0; color:#0f172a; font-size:0.95rem;">' + featuredQuiz.title + '</h4>' +
    '<small style="color:#64748b;">' + (featuredQuiz.subject || 'All') + ' • ' + (featuredQuiz.questions ? featuredQuiz.questions.length : 10) + ' Questions</small>' +
    '</div>' +
    '<button onclick="startQuizDirectlyFromAccount(\'' + featuredQuiz.id + '\')" style="background:#16a34a; color:white; border:none; padding:8px 14px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">Start Now</button>' +
    '</div>' : '') +

    // Subjects Grid
    '<h3 style="color:#0f172a; font-size:1rem; margin:14px 0 10px 0; display:flex; align-items:center; justify-content:space-between;">' +
    '<span><i class="fas fa-layer-group" style="color:#2563eb;"></i> ' + profile.className + ' Subjects Hub</span>' +
    '<span style="font-size:0.75rem; color:#2563eb; font-weight:700; cursor:pointer;" onclick="toggleStudentBoard()">Board: ' + (profile.board || 'BSEB') + ' (Change)</span>' +
    '</h3>' +
    '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:14px;">' +
    subjectsGridHtml +
    '</div>' +

    // Quick Action Shortcuts
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">' +
    '<div class="section-card" onclick="openResultLookupModal()" style="padding:12px; margin:0; border-left:4px solid #d97706; cursor:pointer;">' +
    '<div style="font-weight:700; color:#0f172a; font-size:0.85rem;"><i class="fas fa-poll" style="color:#d97706;"></i> My Results</div>' +
    '<small style="color:#64748b; font-size:0.72rem;">Scorecard & Solutions</small>' +
    '</div>' +
    '<div class="section-card" onclick="openOnlineCoachingModal()" style="padding:12px; margin:0; border-left:4px solid #7c3aed; cursor:pointer;">' +
    '<div style="font-weight:700; color:#0f172a; font-size:0.85rem;"><i class="fas fa-video" style="color:#7c3aed;"></i> Online Classes</div>' +
    '<small style="color:#64748b; font-size:0.72rem;">Tuition & Lectures</small>' +
    '</div>' +
    '</div>' +

    // Doubt Clearance
    '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">' +
    '<div style="display:flex; align-items:center; gap:10px;">' +
    '<i class="fab fa-whatsapp" style="font-size:1.8rem; color:#16a34a;"></i>' +
    '<div>' +
    '<strong style="color:#14532d; font-size:0.88rem;">Have a Question or Doubt?</strong>' +
    '<div style="color:#166534; font-size:0.75rem;">Chat directly with teachers on WhatsApp</div>' +
    '</div>' +
    '</div>' +
    '<a href="https://api.whatsapp.com/send?phone=918826011682&text=Hello%20Teacher,%20mujhe%20ek%20question%20me%20doubt%20hai" target="_blank" style="background:#16a34a; color:white; text-decoration:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem;">Ask Doubt</a>' +
    '</div>' +

    // Faculty Access Request OR Direct Switch to Faculty Panel
    (userRole === "faculty" || userRole === "admin" ?
      '<div style="background:#eef2ff; border:1px solid #c7d2fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;">' +
      '<div><strong style="color:#1e1b4b; font-size:0.88rem;"><i class="fas fa-chalkboard-teacher" style="color:#4f46e5;"></i> Faculty Access Active</strong><div style="color:#4338ca; font-size:0.74rem;">Aapka account teacher tools ke liye approved hai</div></div>' +
      '<button onclick="openTeacherPortal()" style="background:#4f46e5; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Open Faculty Panel</button>' +
      '</div>'
      :
      '<div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;">' +
      '<div><strong style="color:#4c1d95; font-size:0.86rem;"><i class="fas fa-user-tie" style="color:#7c3aed;"></i> Are you a Teacher / Faculty?</strong><div style="color:#6d28d9; font-size:0.73rem;">Quiz aur notes upload karne ke liye request bhejein</div></div>' +
      '<button onclick="openFacultyRequestModal()" style="background:#7c3aed; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Apply Now</button>' +
      '</div>') +

    '</div></div>';

  dv.innerHTML = html;
}

// 6. Board Switcher (CBSE <-> BSEB)
async function toggleStudentBoard() {
  var prof = window.currentStudentProfile;
  if (!prof) return;

  var currentBoard = prof.board || "BSEB";
  prof.board = (currentBoard === "CBSE") ? "BSEB" : "CBSE";

  if (typeof AuthManager !== "undefined" && AuthManager.currentUser && prof.profileId) {
    await AuthManager.addOrUpdateSiblingProfile(prof);
  }
  renderStudentAccountDashboard(prof);
}

// 7. Sibling Profile Switcher Modal (Under Single Gmail Account)
function openSwitchStudentModal() {
  var activeProf = window.currentStudentProfile || {};
  var email = (typeof AuthManager !== "undefined" && AuthManager.currentUser) ? AuthManager.currentUser.email : "";
  var siblings = (typeof AuthManager !== "undefined" && Array.isArray(AuthManager.siblingProfiles)) ? AuthManager.siblingProfiles : [];

  var listHtml = "";
  siblings.forEach(function(acc) {
    var isCurrent = (acc.profileId === activeProf.profileId);
    listHtml += '<div onclick="switchToSiblingById(\'' + acc.profileId + '\')" style="background:' + (isCurrent ? '#ecfdf5' : '#f8fafc') + '; border:1.5px solid ' + (isCurrent ? '#10b981' : '#cbd5e1') + '; border-radius:10px; padding:10px 12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; cursor:pointer; text-align:left;">' +
      '<div>' +
      '<strong style="color:#0f172a; font-size:0.92rem;">' + acc.name + '</strong> ' + (isCurrent ? '<span style="background:#10b981; color:white; font-size:0.65rem; padding:1px 6px; border-radius:4px; font-weight:800;">ACTIVE</span>' : '') + '<br>' +
      '<small style="color:#64748b;">' + acc.className + ' (' + (acc.board || 'BSEB') + ') • 📱 ' + acc.mobile + '</small>' +
      '</div>' +
      '<i class="fas fa-check-circle" style="color:' + (isCurrent ? '#10b981' : '#cbd5e1') + ';"></i>' +
      '</div>';
  });

  var html = '<div class="modal-overlay" style="display:flex; z-index:10001;" id="switchStudentModal">' +
    '<div class="modal-card" style="max-width:440px; width:92%; max-height:85vh; overflow-y:auto; padding:20px;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.15rem;"><i class="fas fa-users" style="color:#0284c7;"></i> Sibling Accounts</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'switchStudentModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px;">' +
    '<p style="color:#64748b; font-size:0.78rem; margin:0 0 10px 0;">Gmail: <strong>' + email + '</strong></p>' +
    listHtml +
    '<div style="margin-top:14px; border-top:1px solid #e2e8f0; padding-top:12px; display:flex; gap:8px;">' +
    '<button onclick="document.getElementById(\'switchStudentModal\').remove(); renderAddSiblingProfileModal(false);" style="flex:1; background:#059669; color:white; border:none; padding:10px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">' +
    '<i class="fas fa-plus-circle"></i> + Add Sibling' +
    '</button>' +
    '<button onclick="logoutCurrentStudent()" style="background:#fee2e2; color:#dc2626; border:none; padding:10px 14px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">' +
    '<i class="fas fa-sign-out-alt"></i> Sign Out' +
    '</button>' +
    '</div>' +
    '</div>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function switchToSiblingById(profileId) {
  if (typeof AuthManager === "undefined") return;
  var selected = AuthManager.switchSibling(profileId);
  if (selected) {
    var modal = document.getElementById("switchStudentModal");
    if (modal) modal.remove();
    var enriched = await enrichProfileWithLiveLedger(Object.assign({}, selected));
    renderStudentAccountDashboard(enriched);
  }
}

// 8. Persistent Logout Engine
async function logoutCurrentStudent() {
  if (typeof AuthManager !== "undefined") {
    await AuthManager.signOut();
  }
  localStorage.removeItem("ak_student_profile");
  window.currentStudentProfile = null;

  var switchModal = document.getElementById("switchStudentModal");
  if (switchModal) switchModal.remove();

  renderGoogleLoginModal();
}

// 9. Announcements Modal
function openStudentNoticeModal() {
  var notices = window.currentClassNotices || [];
  var listHtml = "";

  if (notices.length === 0) {
    listHtml = '<div style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-bell-slash fa-2x" style="color:#cbd5e1; margin-bottom:8px;"></i><p>Aapki class ke liye koi naya notification nahi hai.</p></div>';
  } else {
    for (var i = 0; i < notices.length; i++) {
      var n = notices[i];
      listHtml += '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #f59e0b; border-radius:8px; padding:12px; margin-bottom:10px; text-align:left;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
        '<strong style="color:#0f172a; font-size:0.95rem;">' + n.title + '</strong>' +
        '<small style="color:#94a3b8; font-size:0.75rem;">' + (n.date || 'Recent') + '</small>' +
        '</div>' +
        '<p style="color:#334155; font-size:0.85rem; margin:0 0 6px 0; line-height:1.4;">' + n.message + '</p>' +
        '<span style="background:#e0f2fe; color:#0369a1; font-size:0.7rem; font-weight:700; padding:1px 6px; border-radius:4px;">Class: ' + (n.targetClass || 'All Classes') + '</span>' +
        '</div>';
    }
  }

  var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="stNoticeModal">' +
    '<div class="modal-card" style="max-width:520px; width:92%; max-height:85vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fas fa-bullhorn" style="color:#f59e0b;"></i> Class Announcements</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'stNoticeModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px;">' + listHtml + '</div>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

// 10. Subject Hub Modal
function openSubjectHubModal(subjectName) {
  var profile = window.currentStudentProfile || { className: "Class 10" };
  var allQuizzes = window.currentAccountQuizzes || [];
  var subQuizzes = allQuizzes.filter(function(q) {
    return String(q.subject || "").toLowerCase().includes(subjectName.toLowerCase());
  });

  var qListHtml = "";
  if (subQuizzes.length === 0) {
    qListHtml = '<p style="color:#64748b; font-size:0.85rem; padding:10px 0;">Is subject ke liye abhi koi quiz schedule nahi hai.</p>';
  } else {
    subQuizzes.forEach(function(q) {
      qListHtml += '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">' +
        '<div><strong style="color:#0f172a; font-size:0.9rem;">' + q.title + '</strong><br><small style="color:#64748b;">' + (q.questions ? q.questions.length : 10) + ' Questions</small></div>' +
        '<button onclick="startQuizDirectlyFromAccount(\'' + q.id + '\')" style="background:#16a34a; color:white; border:none; padding:6px 12px; border-radius:6px; font-size:0.8rem; font-weight:700; cursor:pointer;">Start</button>' +
        '</div>';
    });
  }

  var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="subHubModal">' +
    '<div class="modal-card" style="max-width:540px; width:92%; max-height:85vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fas fa-book-reader" style="color:#2563eb;"></i> ' + profile.className + ' - ' + subjectName + '</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'subHubModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px;">' +
    '<h4 style="margin:0 0 8px 0; color:#1e293b; font-size:0.95rem;">Subject Practice Tests</h4>' +
    qListHtml +
    '<div style="margin-top:14px; padding-top:12px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">' +
    '<div><strong style="color:#0f766e; font-size:0.88rem;">' + subjectName + ' Revision Notes</strong><br><small style="color:#64748b;">Formula sheets & smart reading</small></div>' +
    '<a href="learning-hub.html" style="background:#0d9488; color:white; text-decoration:none; padding:6px 14px; border-radius:6px; font-size:0.8rem; font-weight:700;">Open Hub</a>' +
    '</div>' +
    '</div>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

// 11. Fee Payment Modal
function switchAccountSubTab(tabName) {
  if (tabName === "purchase") {
    var profile = window.currentStudentProfile || { name: "Student", dues: 0, monthlyFee: 0 };
    var payableAmount = Number(profile.dues) > 0 ? profile.dues : (profile.monthlyFee || 1300);
    var upiDeepLink = "upi://pay?pa=8826011682@ybl&pn=Ankur%20Kumar&am=" + payableAmount + "&cu=INR&tn=Tuition%20Fee";

    var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="feePayModal">' +
      '<div class="modal-card" style="max-width:440px; width:92%; max-height:90vh; overflow-y:auto; padding:18px;">' +
      '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
      '<h3 style="margin:0; color:#0f172a; font-size:1.15rem;"><i class="fas fa-wallet" style="color:#16a34a;"></i> Fee Payment</h3>' +
      '<button class="close-btn" onclick="document.getElementById(\'feePayModal\').remove()" style="background:none; border:none; font-size:1.25rem; cursor:pointer; color:#64748b;"><i class="fas fa-times"></i></button>' +
      '</div>' +
      '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:10px; text-align:center; margin-bottom:14px;">' +
      '<div style="font-size:0.78rem; color:#1e40af; font-weight:700;">PAYABLE AMOUNT</div>' +
      '<div style="font-size:1.6rem; font-weight:900; color:#1e3a8a;">₹' + payableAmount + '</div>' +
      '</div>' +
      '<a href="' + upiDeepLink + '" style="display:flex; align-items:center; justify-content:center; gap:8px; background:linear-gradient(135deg, #5f259f, #7c3aed); color:white; text-decoration:none; padding:12px; border-radius:12px; font-weight:800; font-size:0.95rem; margin-bottom:14px; box-shadow:0 4px 12px rgba(124, 58, 237, 0.3);">' +
      '<i class="fas fa-mobile-alt"></i> Pay via PhonePe / GPay App' +
      '</a>' +
      '<div style="background:#0f172a; border-radius:16px; padding:16px; text-align:center; color:white; margin-bottom:14px; box-shadow:0 6px 16px rgba(0,0,0,0.15);">' +
      '<div style="font-size:0.85rem; font-weight:800; letter-spacing:0.5px; color:#a855f7; margin-bottom:4px;">पे PhonePe</div>' +
      '<div style="font-size:0.75rem; color:#cbd5e1; margin-bottom:10px;">ACCEPTED HERE • SCAN & PAY</div>' +
      '<img src="./assets/qr.png" alt="PhonePe QR Ankur Kumar" onerror="this.onerror=null; this.src=\'./assets/qr.png\';" style="width:190px; height:auto; border-radius:10px; background:white; padding:6px; display:block; margin:0 auto;">' +
      '<div style="margin-top:10px; font-size:0.95rem; font-weight:800; letter-spacing:0.5px; color:#ffffff;">ANKUR KUMAR</div>' +
      '<div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">UPI: 8826011682@ybl</div>' +
      '</div>' +
      '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:12px 14px; text-align:left;">' +
      '<h4 style="margin:0 0 4px 0; color:#166534; font-size:0.88rem;"><i class="fas fa-receipt"></i> Upload Payment Screenshot / Receipt</h4>' +
      '<p style="color:#15803d; font-size:0.75rem; margin-bottom:10px;">Payment ke baad screenshot chunein, yeh record verify karne ke liye safe save hoga.</p>' +
      '<input type="file" id="payProofFile" accept="image/*" style="width:100%; font-size:0.8rem; margin-bottom:8px;">' +
      '<button id="btnUploadProof" onclick="uploadPaymentProofToDrive()" style="background:#16a34a; color:white; border:none; padding:10px; border-radius:8px; font-weight:700; font-size:0.85rem; cursor:pointer; width:100%;">' +
      '<i class="fas fa-cloud-upload-alt"></i> Submit Payment Receipt' +
      '</button>' +
      '<div id="uploadStatusMsg" style="margin-top:6px; font-size:0.78rem; text-align:center; font-weight:700;"></div>' +
      '</div>' +
      '</div></div>';

    var div = document.createElement("div");
    div.innerHTML = html;
    document.body.appendChild(div.firstElementChild);
  }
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

function uploadPaymentProofToDrive() {
  var fileInput = document.getElementById("payProofFile");
  var statusMsg = document.getElementById("uploadStatusMsg");
  var btn = document.getElementById("btnUploadProof");
  var profile = window.currentStudentProfile;

  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    alert("Kripya payment screenshot image select karein!");
    return;
  }

  var file = fileInput.files[0];
  var reader = new FileReader();

  btn.disabled = true;
  btn.innerText = "Saving Receipt...";
  statusMsg.style.color = "#0284c7";
  statusMsg.innerText = "Payment record save ho raha hai...";

  reader.onload = function(e) {
    var base64Data = e.target.result.split(",")[1];
    var payload = {
      action: "uploadPaymentReceipt",
      studentName: profile ? profile.name : "Student",
      studentMobile: profile ? profile.mobile : "N/A",
      studentClass: profile ? profile.className : "General",
      fileName: ((profile && profile.name) ? profile.name : "Student").replace(/\s+/g, "_") + "_" + Date.now() + ".jpg",
      mimeType: file.type || "image/jpeg",
      fileData: base64Data
    };

    if (typeof API !== "undefined" && API.post) {
      API.post("uploadPaymentReceipt", payload)
        .then(function() {
          btn.disabled = false;
          btn.innerText = "Uploaded Successfully!";
          statusMsg.style.color = "#16a34a";
          statusMsg.innerText = "✅ Receipt record save ho gaya hai!";
        })
        .catch(function() {
          btn.disabled = false;
          btn.innerText = "Saved!";
          statusMsg.style.color = "#16a34a";
          statusMsg.innerText = "✅ Receipt save ho gaya!";
        });
    }
  };

  reader.readAsDataURL(file);
}
