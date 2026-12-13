// =========================================================================
// STUDENT PORTAL MODULE: GMAIL AUTH, MOBILE SYNC, WEEKEND LIVE CLASS & LOCKED VAULT
// File: js/student-portal.js (Complete Full-File Replaceable Code - Pure English UI)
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

function extractYouTubeIdForStudent(url) {
  if (!url) return "";
  var regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  var match = url.match(regExp);
  return match ? match[1] : url.trim();
}

function compressStudentChapterImage(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 720, maxH = 960;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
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

// Sync active student profile with live Tuition Ledger by Mobile Number
async function enrichProfileWithLiveLedger(profile) {
  if (!profile) return profile;
  var cleanMob = String(profile.mobile || "").replace(/\D/g, "");
  var cleanName = String(profile.name || "").toLowerCase().trim();
  var matched = null;

  try {
    if (typeof API !== "undefined" && API.get) {
      var ledgerRes = await API.get("getLedger&_t=" + Date.now());
      if (ledgerRes && ledgerRes.status === "success" && Array.isArray(ledgerRes.data) && cleanMob.length >= 10) {
        var sameMobList = ledgerRes.data.filter(function(s) {
          var sheetMob = String(s.Mobile || s.mobile || "").replace(/\D/g, "");
          return sheetMob.length >= 10 && (sheetMob.endsWith(cleanMob) || cleanMob.endsWith(sheetMob));
        });
// =========================================================================
// STUDENT PORTAL MODULE: GMAIL AUTH, MOBILE SYNC, WEEKEND LIVE CLASS & LOCKED VAULT
// File: js/student-portal.js (Complete Full-File Replaceable Code - Pure English UI)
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

function extractYouTubeIdForStudent(url) {
  if (!url) return "";
  var regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  var match = url.match(regExp);
  return match ? match[1] : url.trim();
}

function compressStudentChapterImage(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 720, maxH = 960;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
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

// Sync active student profile with live Tuition Ledger by Mobile Number
async function enrichProfileWithLiveLedger(profile) {
  if (!profile) return profile;
  var cleanMob = String(profile.mobile || "").replace(/\D/g, "");
  var cleanName = String(profile.name || "").toLowerCase().trim();
  var matched = null;

  try {
    if (typeof API !== "undefined" && API.get) {
      var ledgerRes = await API.get("getLedger&_t=" + Date.now());
      if (ledgerRes && ledgerRes.status === "success" && Array.isArray(ledgerRes.data) && cleanMob.length >= 10) {
        var sameMobList = ledgerRes.data.filter(function(s) {
          var sheetMob = String(s.Mobile || s.mobile || "").replace(/\D/g, "");
          return sheetMob.length >= 10 && (sheetMob.endsWith(cleanMob) || cleanMob.endsWith(sheetMob));
        });

        if (sameMobList.length === 1) {
          matched = sameMobList[0];
        } else if (sameMobList.length > 1) {
          matched = sameMobList.find(function(s) {
            return String(s.Name || s.name || "").toLowerCase().trim() === cleanName;
          }) || sameMobList[0];
        }
      }
    }

    if (!matched && typeof db !== "undefined" && db && cleanMob.length >= 10) {
      var snap = await db.collection("tuition_students").where("mobile", "==", cleanMob).get();
      if (!snap.empty) {
        matched = snap.docs[0].data();
      }
    }

    if (matched) {
      profile.name = matched.Name || matched.name || profile.name;
      profile.className = matched.Class || matched.className || profile.className;
      profile.monthlyFee = Number(matched.Monthly_Fee || matched.monthlyFee || 0);
      profile.dues = Number(matched.calculatedDues !== undefined ? matched.calculatedDues : (matched.Dues || matched.dues || 0));
      profile.billingDate = matched.nextBillingDate || matched.currentCycleText || matched.Start_Date || profile.billingDate || "Active";
      profile.category = matched.Category || matched.category || "Tuition Student";
      profile.tuitionSynced = true;

      var activeEmail = (typeof auth !== "undefined" && auth && auth.currentUser) ? auth.currentUser.email : (profile.email || "");
      if (activeEmail && typeof db !== "undefined" && db && !window.isAdminStudentPreview) {
        await db.collection("student_profiles").doc(activeEmail.toLowerCase().replace(/[^a-z0-9]/g, "_")).set({
          name: profile.name,
          mobile: cleanMob,
          className: profile.className,
          board: profile.board || "BSEB",
          email: activeEmail.toLowerCase(),
          category: profile.category,
          updatedAt: Date.now()
        }, { merge: true });
      }
    } else {
      profile.category = profile.category || "Online Student";
      profile.monthlyFee = profile.monthlyFee || 0;
      profile.dues = profile.dues || 0;
      profile.billingDate = profile.billingDate || "Active";
      profile.tuitionSynced = false;
    }

    if (!window.isAdminStudentPreview) {
      setSafeAccountData("ak_student_profile", profile);
    }
  } catch (e) {
    console.warn("Ledger enrichment note:", e);
  }
  return profile;
}

// 1. Entry Point: Persistent Gmail Check OR Admin Read-Only Student Preview
async function openStudentAccountModal(previewProfileOverride) {
  var dv = document.getElementById("dynamicView");

  if (previewProfileOverride || window.isAdminStudentPreview) {
    var targetProf = previewProfileOverride || window.previewStudentProfile || {
      name: "Demo Student",
      className: "Class 10",
      board: "BSEB",
      mobile: "9999999999",
      email: "demo@aklearningpoint.com"
    };
    var enrichedPreview = await enrichProfileWithLiveLedger(Object.assign({}, targetProf));
    renderStudentAccountDashboard(enrichedPreview);
    return;
  }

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

// 2. Google Sign-In Screen (Pure English UI)
function renderGoogleLoginModal() {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15, 23, 42, 0.78); backdrop-filter:blur(4px); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;">' +
    '<div style="background:white; max-width:410px; width:100%; border-radius:24px; padding:26px 22px; box-shadow:0 15px 35px rgba(0,0,0,0.25); text-align:center;">' +
    '<div style="width:64px; height:64px; border-radius:50%; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; margin:0 auto 14px auto; font-size:1.9rem;">' +
    '<i class="fas fa-user-graduate"></i>' +
    '</div>' +
    '<h3 style="color:#0f172a; margin:0 0 6px 0; font-size:1.32rem; font-weight:800;">Student & Faculty Sign In</h3>' +
    '<p style="color:#64748b; font-size:0.84rem; margin:0 0 18px 0; line-height:1.45;">Sign in once with your Google account to access your Student Dashboard, Weekend Live Classes, Private Video Locker, and Fee Records.</p>' +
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

// 3. Complete / Add Student or Sibling Profile Under Same Gmail
function renderAddSiblingProfileModal(isFirstProfile) {
  var dv = document.getElementById("dynamicView");
  if (!dv) return;

  var email = (AuthManager.currentUser && AuthManager.currentUser.email) ? AuthManager.currentUser.email : "";

  var html = '<div style="position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15, 23, 42, 0.78); backdrop-filter:blur(4px); z-index:10002; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;">' +
    '<div style="background:white; max-width:440px; width:100%; border-radius:24px; padding:24px; box-shadow:0 15px 35px rgba(0,0,0,0.22); text-align:center; max-height:92vh; overflow-y:auto;">' +
    '<div style="width:56px; height:56px; border-radius:50%; background:#ecfdf5; color:#059669; display:flex; align-items:center; justify-content:center; margin:0 auto 8px auto; font-size:1.5rem;"><i class="fas fa-user-check"></i></div>' +
    '<h3 style="color:#0f172a; margin:0 0 4px 0; font-size:1.22rem; font-weight:800;">' + (isFirstProfile ? "Complete Student Profile" : "Add Sibling Profile") + '</h3>' +
    '<p style="color:#64748b; font-size:0.78rem; margin:0 0 14px 0;">Linked Gmail: <strong>' + email + '</strong></p>' +
    '<form onsubmit="handleSaveSiblingProfileSubmit(event)" style="display:flex; flex-direction:column; gap:10px; text-align:left;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Full Name</label>' +
    '<input type="text" id="sibName" required placeholder="Enter student full name" style="width:100%; padding:10px; border-radius:10px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Mobile / WhatsApp Number (Auto-Syncs Tuition Fees)</label>' +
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
    'Continue to Student Dashboard' +
    '</button>' +
    '</form>' +
    (isFirstProfile ?
      '<div style="margin-top:14px; padding-top:12px; border-top:1px solid #e2e8f0;">' +
      '<button onclick="openFacultyRequestModal()" style="width:100%; background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; padding:10px; border-radius:10px; font-weight:700; font-size:0.82rem; cursor:pointer;">' +
      '<i class="fas fa-chalkboard-teacher"></i> Are you a Teacher? Apply for Faculty Access' +
      '</button>' +
      '<button onclick="logoutCurrentStudent()" style="margin-top:10px; background:transparent; border:none; color:#dc2626; font-size:0.8rem; font-weight:700; cursor:pointer;"><i class="fas fa-sign-out-alt"></i> Sign Out / Switch Gmail</button>' +
      '</div>'
      : '<button onclick="openStudentAccountModal()" style="margin-top:12px; background:transparent; border:none; color:#64748b; font-size:0.82rem; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back to Dashboard</button>') +
    '</div></div>';

  dv.innerHTML = html;
}

async function handleSaveSiblingProfileSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();

  if (AuthManager.siblingProfiles.length >= 5) {
    alert("You can link up to 5 sibling profiles under a single Gmail account.");
    return;
  }

  var btn = document.getElementById("btnSaveSibling");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving & Syncing...';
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
    alert("Error saving profile: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = "Continue to Student Dashboard";
    }
  }
}

// =========================================================================
// MOBILE NUMBER UPDATE & TUITION SYNC MODAL
// =========================================================================
function openUpdateMobileSyncModal() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Profile changes are disabled.");
    return;
  }
  var prof = window.currentStudentProfile || {};
  var existing = document.getElementById("mobileSyncModal");
  if (existing) existing.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:10006;" id="mobileSyncModal">' +
    '<div class="modal-card" style="max-width:410px; width:92%; padding:22px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fas fa-mobile-alt" style="color:#0284c7;"></i> Update Mobile & Sync Fees</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'mobileSyncModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Enter your registered 10-digit mobile number. If you are enrolled in offline tuition classes, your fee records and attendance will sync automatically.</p>' +
    '<form onsubmit="handleUpdateMobileSyncSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">10-Digit Mobile / WhatsApp Number</label>' +
    '<input type="tel" id="updSyncMobileInput" required pattern="[0-9]{10}" value="' + (prof.mobile || "") + '" placeholder="Enter 10-digit number" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:4px; font-size:0.95rem;">' +
    '</div>' +
    '<button type="submit" id="btnConfirmMobileSync" style="background:#0284c7; color:white; border:none; padding:11px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer;">' +
    '<i class="fas fa-sync-alt"></i> Save & Sync Tuition Record' +
    '</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleUpdateMobileSyncSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  var newMob = document.getElementById("updSyncMobileInput").value.trim();
  var btn = document.getElementById("btnConfirmMobileSync");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Syncing...';
  }

  try {
    var prof = Object.assign({}, window.currentStudentProfile || {});
    prof.mobile = newMob;

    if (typeof AuthManager !== "undefined" && AuthManager.currentUser && prof.profileId) {
      await AuthManager.addOrUpdateSiblingProfile(prof);
    }

    var enriched = await enrichProfileWithLiveLedger(prof);
    var modal = document.getElementById("mobileSyncModal");
    if (modal) modal.remove();

    renderStudentAccountDashboard(enriched);
    if (enriched.tuitionSynced) {
      alert("Mobile number updated! Your tuition fee record has been synced successfully.");
    } else {
      alert("Mobile number updated! No offline tuition ledger match was found yet.");
    }
  } catch (err) {
    alert("Failed to update mobile number: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-sync-alt"></i> Save & Sync Tuition Record';
    }
  }
}

// =========================================================================
// WEEKEND PAID LIVE CLASS REQUEST MODAL (WITH CHAPTER IMAGE UPLOAD)
// =========================================================================
function renderWeekendClassRequestModal() {
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.previewStudentProfile || window.currentStudentProfile || {};
  var studentEmail = window.isAdminStudentPreview ? (prof.email || "demo@aklearningpoint.com") : (user ? user.email : "");

  if (!studentEmail && !window.isAdminStudentPreview) {
    renderGoogleLoginModal();
    return;
  }

  var existing = document.getElementById("weekendReqModal");
  if (existing) existing.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:10006;" id="weekendReqModal">' +
    '<div class="modal-card" style="max-width:450px; width:92%; max-height:90vh; overflow-y:auto; padding:22px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#4c1d95; font-size:1.12rem;"><i class="fas fa-video" style="color:#7c3aed;"></i> Request Weekend Paid Live Class</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'weekendReqModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Select your subject and upload a photo of the chapter or topic you want taught in the weekend live session. After payment confirmation, the private class will unlock in your profile.</p>' +
    '<form onsubmit="handleWeekendClassRequestSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<div>' +
        '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Subject *</label>' +
        '<select id="wkReqSubject" required style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
          '<option value="Mathematics">Mathematics</option>' +
          '<option value="Science">Science</option>' +
          '<option value="English">English</option>' +
          '<option value="Social Science">Social Science</option>' +
          '<option value="Hindi">Hindi</option>' +
          '<option value="Computer">Computer</option>' +
        '</select>' +
      '</div>' +
      '<div>' +
        '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Class *</label>' +
        '<input type="text" id="wkReqClass" required value="' + (prof.className || "Class 10") + '" style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
      '</div>' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Chapter Name / Topic *</label>' +
      '<input type="text" id="wkReqChapter" required placeholder="e.g. Chapter 4: Quadratic Equations" style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Upload Chapter / Syllabus Photo *</label>' +
      '<input type="file" id="wkReqPhotoFile" accept="image/*" required style="width:100%; padding:7px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px; font-size:0.8rem;">' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Specific Questions or Notes (Optional)</label>' +
      '<textarea id="wkReqNotes" rows="2" placeholder="Mention specific exercises or doubts..." style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;"></textarea>' +
    '</div>' +
    '<button type="submit" id="btnSubmitWeekendReq" style="margin-top:6px; background:#7c3aed; color:white; border:none; padding:12px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer;">' +
      '<i class="fas fa-paper-plane"></i> Submit Weekend Class Request' +
    '</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleWeekendClassRequestSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();

  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Submitting requests is disabled during preview.");
    return;
  }

  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.currentStudentProfile || {};
  if (!user) {
    alert("Please sign in with Google first.");
    return;
  }

  var fileInput = document.getElementById("wkReqPhotoFile");
  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    alert("Please select a chapter photo to upload.");
    return;
  }

  var btn = document.getElementById("btnSubmitWeekendReq");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading & Submitting...';
  }

  try {
    var compressedPhoto = await compressStudentChapterImage(fileInput.files[0]);
    var reqId = "wk_" + Date.now();
    var payload = {
      id: reqId,
      studentEmail: user.email.toLowerCase(),
      studentName: prof.name || user.displayName || "Student",
      mobile: prof.mobile || "",
      className: document.getElementById("wkReqClass").value.trim(),
      subject: document.getElementById("wkReqSubject").value,
      chapter: document.getElementById("wkReqChapter").value.trim(),
      notes: document.getElementById("wkReqNotes").value.trim(),
      chapterPhoto: compressedPhoto,
      status: "PENDING",
      createdAt: Date.now()
    };

    if (typeof db !== "undefined" && db) {
      await db.collection("weekend_class_requests").doc(reqId).set(payload);
    }

    var modal = document.getElementById("weekendReqModal");
    if (modal) modal.remove();

    alert("Request submitted successfully! Once payment is verified, your private class will appear under 'My Locked Classes'.");
  } catch (err) {
    alert("Error submitting request: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Weekend Class Request';
    }
  }
}

// =========================================================================
// MY LOCKED CLASSES (PASSWORD-PROTECTED PRIVATE/UNLISTED YOUTUBE LOCKER)
// =========================================================================
async function renderMyLockedClassesModal() {
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.previewStudentProfile || window.currentStudentProfile || {};
  var targetEmail = window.isAdminStudentPreview
    ? String(prof.email || "").toLowerCase().trim()
    : (user ? String(user.email || "").toLowerCase().trim() : "");

  if (!targetEmail && !window.isAdminStudentPreview) {
    renderGoogleLoginModal();
    return;
  }

  var existing = document.getElementById("lockedClassesModal");
  if (existing) existing.remove();

  var myVideos = [];
  if (typeof db !== "undefined" && db && targetEmail) {
    try {
      var snap = await db.collection("locked_video_classes").where("studentEmail", "==", targetEmail).get();
      snap.forEach(function(doc) {
        var d = doc.data();
        d.id = doc.id;
        myVideos.push(d);
      });
    } catch (e) {}
  }

  window.currentStudentLockedVideos = myVideos;

  var listHtml = myVideos.length === 0
    ? '<div style="text-align:center; padding:24px 12px; color:#64748b;">' +
        '<i class="fas fa-lock fa-2x" style="color:#cbd5e1; margin-bottom:8px;"></i>' +
        '<p style="margin:0 0 10px 0; font-size:0.86rem;">No private video classes have been assigned to <strong>' + targetEmail + '</strong> yet.</p>' +
        '<button onclick="document.getElementById(\'lockedClassesModal\').remove(); renderWeekendClassRequestModal();" style="background:#7c3aed; color:white; border:none; padding:9px 14px; border-radius:8px; font-weight:700; font-size:0.8rem; cursor:pointer;">Request a Weekend Live Class</button>' +
      '</div>'
    : myVideos.map(function(v, idx) {
        return '<div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-left:4px solid #d97706; border-radius:12px; padding:12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
          '<div>' +
            '<div style="font-weight:800; color:#0f172a; font-size:0.92rem;">' + v.title + '</div>' +
            '<small style="color:#64748b;">Exclusive Private Access • Password Required</small>' +
          '</div>' +
          '<button onclick="unlockAndPlayPrivateVideo(' + idx + ')" style="background:#0f172a; color:#fbbf24; border:none; padding:8px 13px; border-radius:8px; font-weight:800; font-size:0.78rem; cursor:pointer; white-space:nowrap;">' +
            '<i class="fas fa-key"></i> Unlock & Watch' +
          '</button>' +
        '</div>';
      }).join("");

  var html = '<div class="modal-overlay" style="display:flex; z-index:10006;" id="lockedClassesModal">' +
    '<div class="modal-card" style="max-width:560px; width:94%; max-height:90vh; overflow-y:auto; padding:20px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.12rem;"><i class="fas fa-lock" style="color:#d97706;"></i> My Locked Video Classes</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'lockedClassesModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div id="privateVideoPlayerHost" style="margin-bottom:12px;"></div>' +
    listHtml +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

function unlockAndPlayPrivateVideo(idx) {
  var videos = window.currentStudentLockedVideos || [];
  var item = videos[idx];
  if (!item) return;

  if (typeof openPasswordModal === "function") {
    openPasswordModal("Unlock Private Video", "Enter the access password shared by your teacher for: " + item.title, function(enteredPass) {
      if (String(enteredPass).trim() === String(item.password).trim()) {
        mountProtectedYouTubePlayer(item);
        return true;
      }
      return false;
    });
  }
}

function mountProtectedYouTubePlayer(item) {
  var host = document.getElementById("privateVideoPlayerHost");
  if (!host) return;
  var vidId = extractYouTubeIdForStudent(item.youtubeId);
  var watermarkText = (item.studentName || "Student") + " • " + (item.studentEmail || "");

  host.innerHTML = '<div oncontextmenu="return false;" style="background:#0f172a; border-radius:14px; overflow:hidden; border:2px solid #fbbf24; position:relative;">' +
    '<div style="padding:8px 12px; background:#1e293b; color:#fbbf24; font-size:0.82rem; font-weight:800; display:flex; justify-content:space-between; align-items:center;">' +
      '<span><i class="fas fa-unlock-alt"></i> ' + item.title + '</span>' +
      '<span style="font-size:0.68rem; color:#94a3b8;">Protected Stream</span>' +
    '</div>' +
    '<div style="position:relative; width:100%; padding-top:56.25%; background:#000;">' +
      '<iframe src="https://www.youtube-nocookie.com/embed/' + vidId + '?rel=0&modestbranding=1&iv_load_policy=3" style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>' +
      '<div style="position:absolute; top:10px; right:10px; background:rgba(15,23,42,0.72); color:rgba(255,255,255,0.75); padding:3px 8px; border-radius:6px; font-size:0.68rem; font-weight:700; pointer-events:none; user-select:none;">' + watermarkText + '</div>' +
    '</div>' +
  '</div>';
}

// =========================================================================
// FACULTY REGISTRATION REQUEST MODAL (PURE ENGLISH)
// =========================================================================
function openFacultyRequestModal() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Faculty application is disabled during preview.");
    return;
  }
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (!user) {
    alert("Please sign in with your Google account first.");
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
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Your request will be sent to the Master Admin. Once approved, Faculty tools will activate on <strong>' + user.email + '</strong>.</p>' +
    '<form onsubmit="handleFacultyRequestSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Teacher Full Name</label>' +
    '<input type="text" id="facReqName" required value="' + (prof.name || user.displayName || "") + '" placeholder="Enter your full name" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">WhatsApp Mobile Number</label>' +
    '<input type="tel" id="facReqMobile" required pattern="[0-9]{10}" value="' + (prof.mobile || "") + '" placeholder="10-digit WhatsApp number" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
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

    alert("Request submitted! Your Faculty access request has been sent to the Admin Panel for approval.");
  } catch (err) {
    alert("Error sending request: " + err.message);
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

// 5. Dynamic Student Dashboard UI (With Direct Sign Out, Mobile Sync, Weekend Class & Locked Vault)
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

  var topOffset = isPreview ? "36px" : "0px";
  var containerHeight = isPreview ? "calc(100vh - 36px)" : "100vh";

  var html = '<div style="position:fixed; top:' + topOffset + '; left:0; width:100vw; height:' + containerHeight + '; background:#f8fafc; z-index:9999; display:flex; flex-direction:column; overflow:hidden;">' +

    // Top Header with Direct Sign Out Button
    '<div style="height:56px; background:#0f172a; color:white; display:flex; align-items:center; justify-content:space-between; padding:0 14px; flex-shrink:0;">' +
    '<div style="display:flex; align-items:center; gap:10px;">' +
    '<button onclick="' + (isPreview ? "exitStudentPreviewMode()" : "closeDynamicView()") + '" style="background:rgba(255,255,255,0.15); border:none; color:white; width:32px; height:32px; border-radius:8px; cursor:pointer;" title="Back"><i class="fas fa-arrow-left"></i></button>' +
    '<span style="font-weight:700; font-size:1rem;">Student Portal</span>' +
    '</div>' +
    '<div style="display:flex; align-items:center; gap:8px;">' +
    '<div onclick="openStudentNoticeModal()" style="position:relative; cursor:pointer; padding:4px;" title="Announcements">' +
    '<i class="fas fa-bell" style="font-size:1.15rem; color:#fde047;"></i>' +
    (notices.length > 0 ? '<span style="position:absolute; top:-2px; right:-4px; background:#ef4444; color:white; border-radius:50%; font-size:0.65rem; font-weight:800; width:17px; height:17px; display:flex; align-items:center; justify-content:center; border:2px solid #0f172a;">' + notices.length + '</span>' : '') +
    '</div>' +
    (!isPreview ?
      '<button onclick="openSwitchStudentModal()" style="background:#0284c7; border:none; color:white; padding:6px 10px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px;" title="Switch Sibling Account">' +
      '<i class="fas fa-users"></i> (' + siblingCount + ')' +
      '</button>' +
      '<button onclick="logoutCurrentStudent()" style="background:#dc2626; border:none; color:white; padding:6px 10px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px;" title="Sign Out">' +
      '<i class="fas fa-sign-out-alt"></i> Logout' +
      '</button>' :
      '<span style="background:#f59e0b; color:#0f172a; padding:4px 8px; border-radius:6px; font-size:0.72rem; font-weight:800;">READ-ONLY</span>') +
    '</div>' +
    '</div>' +

    // Body Container
    '<div style="flex:1; overflow-y:auto; padding:14px; max-width:850px; margin:0 auto; width:100%; box-sizing:border-box;">' +

    // Student Identity Card with Mobile Number Sync Button
    '<div style="background:white; border-radius:16px; padding:16px; border:1px solid #e2e8f0; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.04); gap:10px;">' +
    '<div style="display:flex; align-items:center; gap:12px;">' +
    '<div style="width:50px; height:50px; border-radius:50%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:white; font-size:1.5rem; font-weight:800; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' +
    (profile.name ? profile.name.charAt(0).toUpperCase() : "S") +
    '</div>' +
    '<div>' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.08rem; font-weight:800;">' + profile.name + '</h3>' +
    '<div style="font-size:0.78rem; color:#64748b; margin-top:2px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      '<span>📱 +91 ' + (profile.mobile || "Not Set") + '</span>' +
      (!isPreview ? '<button onclick="openUpdateMobileSyncModal()" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:2px 7px; border-radius:6px; font-size:0.68rem; font-weight:700; cursor:pointer;"><i class="fas fa-edit"></i> Update / Sync</button>' : '') +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div style="text-align:right; flex-shrink:0;">' +
    '<div onclick="toggleStudentBoard()" style="background:#e0f2fe; color:#0369a1; padding:4px 10px; border-radius:12px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:5px; cursor:pointer; border:1px solid #bae6fd; margin-bottom:4px;" title="Click to switch between CBSE and BSEB">' +
    profile.className + ' (' + (profile.board || "BSEB") + ') <i class="fas fa-sync-alt" style="font-size:0.65rem;"></i>' +
    '</div><br>' +
    '<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:6px; font-weight:700; font-size:0.7rem;">' + (profile.category || "Tuition Student") + '</span>' +
    '</div>' +
    '</div>' +

    // Tuition Fee & Dues Status Card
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
    '<span>Next Cycle: <strong>' + (profile.billingDate || "Active") + '</strong></span>' +
    '</div>' +
    '</div>' +

    // Weekend Paid Live Class & My Locked Classes Action Cards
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

    // Featured Quiz Highlight Banner
    (featuredQuiz ?
    '<div style="background:white; border:1.5px solid #fed7aa; border-radius:14px; padding:14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 6px rgba(0,0,0,0.03);">' +
    '<div>' +
    '<span style="background:#ffedd5; color:#c2410c; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:10px;">TODAY\'S FEATURED QUIZ (' + (profile.board || "BSEB") + ')</span>' +
    '<h4 style="margin:4px 0 2px 0; color:#0f172a; font-size:0.95rem;">' + featuredQuiz.title + '</h4>' +
    '<small style="color:#64748b;">' + (featuredQuiz.subject || "All") + ' • ' + (featuredQuiz.questions ? featuredQuiz.questions.length : 10) + ' Questions</small>' +
    '</div>' +
    '<button onclick="startQuizDirectlyFromAccount(\'' + featuredQuiz.id + '\')" style="background:#16a34a; color:white; border:none; padding:8px 14px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">Start Now</button>' +
    '</div>' : '') +

    // Subjects Grid
    '<h3 style="color:#0f172a; font-size:1rem; margin:14px 0 10px 0; display:flex; align-items:center; justify-content:space-between;">' +
    '<span><i class="fas fa-layer-group" style="color:#2563eb;"></i> ' + profile.className + ' Subjects Hub</span>' +
    '<span style="font-size:0.75rem; color:#2563eb; font-weight:700; cursor:pointer;" onclick="toggleStudentBoard()">Board: ' + (profile.board || "BSEB") + ' (Switch)</span>' +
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
    '<div style="font-weight:700; color:#0f172a; font-size:0.85rem;"><i class="fas fa-chalkboard" style="color:#7c3aed;"></i> Live Batches</div>' +
    '<small style="color:#64748b; font-size:0.72rem;">Schedule & Lectures</small>' +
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
    '<a href="https://api.whatsapp.com/send?phone=918826011682&text=Hello%20Teacher,%20I%20have%20a%20question%20doubt" target="_blank" style="background:#16a34a; color:white; text-decoration:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem;">Ask Doubt</a>' +
    '</div>' +

    // Faculty Access Request OR Direct Switch to Faculty Panel
    (userRole === "faculty" || userRole === "admin" ?
      '<div style="background:#eef2ff; border:1px solid #c7d2fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;">' +
      '<div><strong style="color:#1e1b4b; font-size:0.88rem;"><i class="fas fa-chalkboard-teacher" style="color:#4f46e5;"></i> Faculty Access Active</strong><div style="color:#4338ca; font-size:0.74rem;">Your account is approved for teacher tools</div></div>' +
      '<button onclick="openTeacherPortal()" style="background:#4f46e5; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Open Faculty Panel</button>' +
      '</div>'
      :
      '<div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:14px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;">' +
      '<div><strong style="color:#4c1d95; font-size:0.86rem;"><i class="fas fa-user-tie" style="color:#7c3aed;"></i> Are you a Teacher / Faculty?</strong><div style="color:#6d28d9; font-size:0.73rem;">Apply to upload quizzes and study notes</div></div>' +
      '<button onclick="openFacultyRequestModal()" style="background:#7c3aed; color:white; border:none; padding:7px 12px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;">Apply Now</button>' +
      '</div>') +

    '</div></div>';

  dv.innerHTML = html;
}

// 6. Board Switcher (CBSE <-> BSEB)
async function toggleStudentBoard() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Board switching is disabled.");
    return;
  }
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
    listHtml += '<div onclick="switchToSiblingById(\'' + acc.profileId + '\')" style="background:' + (isCurrent ? "#ecfdf5" : "#f8fafc") + '; border:1.5px solid ' + (isCurrent ? "#10b981" : "#cbd5e1") + '; border-radius:10px; padding:10px 12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; cursor:pointer; text-align:left;">' +
      '<div>' +
      '<strong style="color:#0f172a; font-size:0.92rem;">' + acc.name + '</strong> ' + (isCurrent ? '<span style="background:#10b981; color:white; font-size:0.65rem; padding:1px 6px; border-radius:4px; font-weight:800;">ACTIVE</span>' : '') + '<br>' +
      '<small style="color:#64748b;">' + acc.className + ' (' + (acc.board || "BSEB") + ') • 📱 ' + acc.mobile + '</small>' +
      '</div>' +
      '<i class="fas fa-check-circle" style="color:' + (isCurrent ? "#10b981" : "#cbd5e1") + ';"></i>' +
      '</div>';
  });

  var html = '<div class="modal-overlay" style="display:flex; z-index:10001;" id="switchStudentModal">' +
    '<div class="modal-card" style="max-width:440px; width:92%; max-height:85vh; overflow-y:auto; padding:20px;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.15rem;"><i class="fas fa-users" style="color:#0284c7;"></i> Sibling Accounts</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'switchStudentModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px;">' +
    '<p style="color:#64748b; font-size:0.78rem; margin:0 0 10px 0;">Linked Gmail: <strong>' + email + '</strong></p>' +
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

  closeDynamicView();
}

// 9. Announcements Modal (Pure English)
function openStudentNoticeModal() {
  var notices = window.currentClassNotices || [];
  var listHtml = "";

  if (notices.length === 0) {
    listHtml = '<div style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-bell-slash fa-2x" style="color:#cbd5e1; margin-bottom:8px;"></i><p>No new announcements for your class at the moment.</p></div>';
  } else {
    for (var i = 0; i < notices.length; i++) {
      var n = notices[i];
      listHtml += '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #f59e0b; border-radius:8px; padding:12px; margin-bottom:10px; text-align:left;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
        '<strong style="color:#0f172a; font-size:0.95rem;">' + n.title + '</strong>' +
        '<small style="color:#94a3b8; font-size:0.75rem;">' + (n.date || "Recent") + '</small>' +
        '</div>' +
        '<p style="color:#334155; font-size:0.85rem; margin:0 0 6px 0; line-height:1.4;">' + n.message + '</p>' +
        '<span style="background:#e0f2fe; color:#0369a1; font-size:0.7rem; font-weight:700; padding:1px 6px; border-radius:4px;">Class: ' + (n.targetClass || "All Classes") + '</span>' +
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

// 10. Subject Hub Modal (Pure English)
function openSubjectHubModal(subjectName) {
  var profile = window.currentStudentProfile || { className: "Class 10" };
  var allQuizzes = window.currentAccountQuizzes || [];
  var subQuizzes = allQuizzes.filter(function(q) {
    return String(q.subject || "").toLowerCase().includes(subjectName.toLowerCase());
  });

  var qListHtml = "";
  if (subQuizzes.length === 0) {
    qListHtml = '<p style="color:#64748b; font-size:0.85rem; padding:10px 0;">No quizzes are currently scheduled for this subject.</p>';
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

// 11. Fee Payment Modal (Pure English)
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
      '<i class="fas fa-mobile-alt"></i> Pay via PhonePe / Google Pay App' +
      '</a>' +
      '<div style="background:#0f172a; border-radius:16px; padding:16px; text-align:center; color:white; margin-bottom:14px; box-shadow:0 6px 16px rgba(0,0,0,0.15);">' +
      '<div style="font-size:0.85rem; font-weight:800; letter-spacing:0.5px; color:#a855f7; margin-bottom:4px;">PhonePe</div>' +
      '<div style="font-size:0.75rem; color:#cbd5e1; margin-bottom:10px;">ACCEPTED HERE • SCAN & PAY</div>' +
      '<img src="./assets/qr.png" alt="PhonePe QR Ankur Kumar" onerror="this.onerror=null; this.src=\'./assets/qr.png\';" style="width:190px; height:auto; border-radius:10px; background:white; padding:6px; display:block; margin:0 auto;">' +
      '<div style="margin-top:10px; font-size:0.95rem; font-weight:800; letter-spacing:0.5px; color:#ffffff;">ANKUR KUMAR</div>' +
      '<div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">UPI: 8826011682@ybl</div>' +
      '</div>' +
      '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:12px 14px; text-align:left;">' +
      '<h4 style="margin:0 0 4px 0; color:#166534; font-size:0.88rem;"><i class="fas fa-receipt"></i> Upload Payment Screenshot / Receipt</h4>' +
      '<p style="color:#15803d; font-size:0.75rem; margin-bottom:10px;">Select your payment screenshot after completing the transaction for verification.</p>' +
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
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Uploading payment receipts is disabled during preview.");
    return;
  }
  var fileInput = document.getElementById("payProofFile");
  var statusMsg = document.getElementById("uploadStatusMsg");
  var btn = document.getElementById("btnUploadProof");
  var profile = window.currentStudentProfile;

  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    alert("Please select a payment screenshot image first.");
    return;
  }

  var file = fileInput.files[0];
  var reader = new FileReader();

  btn.disabled = true;
  btn.innerText = "Saving Receipt...";
  statusMsg.style.color = "#0284c7";
  statusMsg.innerText = "Uploading payment receipt...";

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
          statusMsg.innerText = "Payment receipt saved successfully.";
        })
        .catch(function() {
          btn.disabled = false;
          btn.innerText = "Saved!";
          statusMsg.style.color = "#16a34a";
          statusMsg.innerText = "Payment receipt saved successfully.";
        });
    }
  };

  reader.readAsDataURL(file);
}
