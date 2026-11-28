// =========================================================================
// AK LEARNING POINT COACHING - FIREBASE FIRESTORE, AUTH & MIGRATION ENGINE
// =========================================================================

const firebaseConfig = {
  apiKey: "AIzaSyD4jbyynQJClsvPUS2El4xDSKubAsm5JdY",
  authDomain: "ak-learning-point-coaching.firebaseapp.com",
  projectId: "ak-learning-point-coaching",
  storageBucket: "ak-learning-point-coaching.firebasestorage.app",
  messagingSenderId: "311904669026",
  appId: "1:311904669026:web:d0260394f7a3891eb2303b",
  measurementId: "G-KTQ1C55LRM"
};

// Authorized Master Admin Gmail
const ADMIN_GMAIL_WHITELIST = ["ak415958@gmail.com"];

// Legacy Google Apps Script URL (Only used for One-Time Zero-Loss Migration)
const LEGACY_GAS_URL = "https://script.google.com/macros/s/AKfycbxgTvxwNwAPetNnU7Ccoa6oq2cP9k67l_yu3gewEVd8bR4dvTqsj1FRcGZgcaOKdG86/exec";

// Initialize Firebase Safely
if (typeof firebase !== "undefined" && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = typeof firebase !== "undefined" ? firebase.firestore() : null;
const auth = typeof firebase !== "undefined" ? firebase.auth() : null;

// Enable Offline Persistence so app loads instantly even on slow network
if (db) {
  db.enablePersistence({ synchronizeTabs: true }).catch(function(err) {
    console.warn("Firestore persistence note:", err.code);
  });
}

// =========================================================================
// 1. GMAIL AUTHENTICATION & SIBLING PROFILE MANAGER
// =========================================================================
const AuthManager = {
  currentUser: null,
  siblingProfiles: [],
  activeProfile: null,

  init(onStateChangedCallback) {
    if (!auth) return;
    auth.onAuthStateChanged(async function(user) {
      AuthManager.currentUser = user;
      if (user) {
        localStorage.setItem("ak_auth_email", user.email || "");
        await AuthManager.loadUserSiblings(user.uid, user.email);
      } else {
        AuthManager.siblingProfiles = [];
        AuthManager.activeProfile = null;
        localStorage.removeItem("ak_auth_email");
      }
      if (typeof onStateChangedCallback === "function") {
        onStateChangedCallback(user, AuthManager.activeProfile, AuthManager.siblingProfiles);
      }
    });
  },

  isAdmin(user) {
    var u = user || this.currentUser;
    if (!u || !u.email) return false;
    return ADMIN_GMAIL_WHITELIST.indexOf(u.email.toLowerCase().trim()) !== -1;
  },

  async signInWithGoogle() {
    if (!auth) throw new Error("Firebase Auth SDK not loaded.");
    var provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    var result = await auth.signInWithPopup(provider);
    if (result && result.user) {
      await this.loadUserSiblings(result.user.uid, result.user.email);
    }
    return result.user;
  },

  async signOut() {
    if (!auth) return;
    localStorage.removeItem("ak_active_sibling_id");
    await auth.signOut();
  },

  async loadUserSiblings(uid, email) {
    if (!db || !uid) return [];
    try {
      var doc = await db.collection("user_accounts").doc(uid).get();
      if (doc.exists && Array.isArray(doc.data().profiles)) {
        this.siblingProfiles = doc.data().profiles;
      } else {
        this.siblingProfiles = [];
      }

      var savedActiveId = localStorage.getItem("ak_active_sibling_id");
      if (savedActiveId) {
        this.activeProfile = this.siblingProfiles.find(function(p) { return p.profileId === savedActiveId; }) || null;
      }
      if (!this.activeProfile && this.siblingProfiles.length > 0) {
        this.activeProfile = this.siblingProfiles[0];
        localStorage.setItem("ak_active_sibling_id", this.activeProfile.profileId);
      }
      return this.siblingProfiles;
    } catch (e) {
      console.warn("Error loading sibling profiles:", e);
      return [];
    }
  },

  async addOrUpdateSiblingProfile(profileObj) {
    if (!db || !this.currentUser) throw new Error("Please sign in with Google first.");
    var uid = this.currentUser.uid;
    var email = this.currentUser.email;

    var pId = profileObj.profileId || ("sib_" + Date.now());
    var cleanProfile = {
      profileId: pId,
      name: String(profileObj.name || "").trim(),
      mobile: String(profileObj.mobile || "").trim(),
      className: String(profileObj.className || "").trim(),
      board: String(profileObj.board || "BSEB").trim(),
      updatedAt: new Date().toISOString()
    };

    var existingIdx = this.siblingProfiles.findIndex(function(p) { return p.profileId === pId; });
    if (existingIdx > -1) {
      this.siblingProfiles[existingIdx] = cleanProfile;
    } else {
      this.siblingProfiles.push(cleanProfile);
    }

    await db.collection("user_accounts").doc(uid).set({
      uid: uid,
      email: email,
      profiles: this.siblingProfiles,
      lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    this.activeProfile = cleanProfile;
    localStorage.setItem("ak_active_sibling_id", pId);
    return cleanProfile;
  },

  switchSibling(profileId) {
    var found = this.siblingProfiles.find(function(p) { return p.profileId === profileId; });
    if (found) {
      this.activeProfile = found;
      localStorage.setItem("ak_active_sibling_id", found.profileId);
    }
    return this.activeProfile;
  }
};

// =========================================================================
// 2. UNIFIED API ENGINE (DROP-IN REPLACEMENT FOR GOOGLE SHEETS API)
// =========================================================================
const API = {
  // GET Request (Reads directly from Firebase Firestore)
  async get(action, params = {}) {
    var pureAction = typeof action === "string" ? action.split("&")[0] : "";

    try {
      if (!db) throw new Error("Firestore not initialized");

      // 1. GET QUIZZES
      if (pureAction === "getQuizzes" || pureAction === "getAllQuizzes" || pureAction === "getLiveQuizzes") {
        var snap = await db.collection("quizzes").get();
        var quizzes = [];
        snap.forEach(function(doc) {
          var d = doc.data();
          d.id = d.id || doc.id;
          quizzes.push(d);
        });

        // Sort latest first
        quizzes.sort(function(a, b) {
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

        if (params.allStatus !== "true") {
          quizzes = quizzes.filter(function(q) { return q.status !== "draft"; });
        }

        if (params.board && params.className && params.subject) {
          quizzes = quizzes.filter(function(q) {
            var b = String(q.board || "").trim().toLowerCase();
            var c = String(q.className || q.class_tag || "").trim().toLowerCase();
            var s = String(q.subject || "").trim().toLowerCase();
            return (!b || b === String(params.board).trim().toLowerCase()) &&
                   (!c || c === String(params.className).trim().toLowerCase()) &&
                   (!s || s === String(params.subject).trim().toLowerCase());
          });
        } else if (params.rewardingOnly === "true") {
          quizzes = quizzes.filter(function(q) { return !!q.isRewarding; });
        }

        localStorage.setItem("ak_teacher_quizzes", JSON.stringify(quizzes));
        return { status: "success", data: quizzes };
      }

      // 2. GET STUDENT RESULTS
      if (pureAction === "getStudentResults") {
        var rSnap = await db.collection("attempts").get();
        var attempts = [];
        rSnap.forEach(function(doc) { attempts.push(doc.data()); });

        if (params.mobile) {
          var targetMob = String(params.mobile).trim();
          attempts = attempts.filter(function(a) {
            return String(a.mobile || a.Mobile || "").trim() === targetMob;
          });
        }
        return { status: "success", data: attempts };
      }

      // 3. GET LEADERBOARD
      if (pureAction === "getLeaderboard") {
        var lSnap = await db.collection("attempts").get();
        var lAttempts = [];
        lSnap.forEach(function(doc) { lAttempts.push(doc.data()); });

        if (params.quizId) {
          var targetQ = String(params.quizId).trim();
          lAttempts = lAttempts.filter(function(a) {
            return String(a.quizId || a.Quiz_ID || "").trim() === targetQ;
          });
        }
        return { status: "success", data: lAttempts };
      }

      // 4. GET TUITION LEDGER
      if (pureAction === "getLedger" || pureAction === "getStudentsLedger") {
        var ledSnap = await db.collection("students_ledger").get();
        var ledger = [];
        ledSnap.forEach(function(doc) {
          var item = doc.data();
          item.id = item.id || doc.id;
          ledger.push(item);
        });
        localStorage.setItem("ak_tuition_ledger", JSON.stringify(ledger));
        return { status: "success", data: ledger };
      }

      // 5. GET NOTIFICATIONS
      if (pureAction === "getNotifications") {
        var nSnap = await db.collection("notifications").get();
        var notifs = [];
        nSnap.forEach(function(doc) { notifs.push(doc.data()); });
        notifs.sort(function(a, b) { return new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0); });
        localStorage.setItem("ak_notifications", JSON.stringify(notifs));
        return { status: "success", data: notifs };
      }

      // 6. GET MATERIALS
      if (pureAction === "getMaterials") {
        var mSnap = await db.collection("materials").get();
        var materials = [];
        mSnap.forEach(function(doc) { materials.push(doc.data()); });
        materials.sort(function(a, b) { return new Date(b.timestamp || 0) - new Date(a.timestamp || 0); });
        localStorage.setItem("ak_study_materials", JSON.stringify(materials));
        return { status: "success", data: materials };
      }

      // 7. GET APP CONFIG
      if (pureAction === "getAppConfig") {
        var cfgDoc = await db.collection("settings").doc("app_config").get();
        if (cfgDoc.exists) {
          return { status: "success", data: cfgDoc.data() };
        }
        return { status: "success", data: null };
      }

      return { status: "success", data: [] };
    } catch (err) {
      console.warn("Firestore GET fallback:", err);
      return this.getLocalFallback(action, params);
    }
  },

  // POST Request (Writes directly to Firebase Firestore)
  async post(action, payload = {}) {
    try {
      if (!db) throw new Error("Firestore not initialized");

      // 1. SAVE OR UPDATE QUIZ
      if (action === "saveQuiz") {
        var qId = String(payload.id || ("quiz_" + Date.now()));
        payload.id = qId;
        payload.createdAt = payload.createdAt || new Date().toISOString();
        await db.collection("quizzes").doc(qId).set(payload, { merge: true });
      }
      // 2. UPDATE QUIZ STATUS / META
      else if (action === "updateQuizMeta") {
        if (payload.id) {
          await db.collection("quizzes").doc(String(payload.id)).set(payload, { merge: true });
        }
      }
      // 3. DELETE QUIZ
      else if (action === "deleteQuiz") {
        if (payload.id) {
          await db.collection("quizzes").doc(String(payload.id)).delete();
        }
      }
      // 4. SUBMIT QUIZ ATTEMPT
      else if (action === "submitQuizAttempt" || action === "saveAttempt") {
        var attId = String(payload.attemptId || ("att_" + Date.now() + "_" + Math.floor(Math.random() * 1000)));
        payload.attemptId = attId;
        payload.submittedAt = payload.submittedAt || new Date().toISOString();
        await db.collection("attempts").doc(attId).set(payload, { merge: true });
      }
      // 5. SAVE STUDENT LEDGER RECORD
      else if (action === "saveStudentLedger") {
        var stMob = String(payload.mobile || payload.Mobile || "").trim();
        var docKey = stMob || String(payload.id || ("stu_" + Date.now()));
        payload.id = docKey;
        payload.Mobile = stMob;
        payload.Name = payload.name || payload.Name;
        payload.Class = payload.className || payload.Class;
        payload.Monthly_Fee = Number(payload.monthlyFee || payload.Monthly_Fee || 0);
        payload.Start_Date = payload.startDate || payload.Start_Date || "";
        await db.collection("students_ledger").doc(docKey).set(payload, { merge: true });
      }
      // 6. UPLOAD / CONFIRM PAYMENT RECEIPT
      else if (action === "uploadPaymentReceipt") {
        var payMob = String(payload.studentMobile || payload.mobile || "").trim();
        if (payMob) {
          var stuRef = db.collection("students_ledger").doc(payMob);
          var stuDoc = await stuRef.get();
          var todayStr = new Date().toISOString().split("T")[0];
          if (stuDoc.exists) {
            var existing = stuDoc.data();
            var history = Array.isArray(existing.paidHistory) ? existing.paidHistory : [];
            history.push({
              paidOn: todayStr,
              amount: Number(existing.Monthly_Fee || existing.monthlyFee || 0),
              verifiedBy: "Admin"
            });
            await stuRef.set({
              Dues: 0,
              dues: 0,
              calculatedDues: 0,
              lastPaidDate: todayStr,
              paidHistory: history
            }, { merge: true });
          }
        }
      }
      // 7. SAVE NOTIFICATION / NOTICE
      else if (action === "saveNotification") {
        var nId = String(payload.id || ("not_" + Date.now()));
        payload.id = nId;
        payload.timestamp = payload.timestamp || new Date().toISOString();
        await db.collection("notifications").doc(nId).set(payload, { merge: true });
      }
      // 8. SAVE STUDY MATERIAL
      else if (action === "saveMaterial") {
        var mId = String(payload.id || ("mat_" + Date.now()));
        payload.id = mId;
        await db.collection("materials").doc(mId).set(payload, { merge: true });
      }
      // 9. SAVE APP CONFIG
      else if (action === "saveAppConfig") {
        await db.collection("settings").doc("app_config").set(payload, { merge: true });
      }

      this.saveLocalEmergencyFallback(action, payload);
      return { status: "success", synced: true };
    } catch (err) {
      console.error("Firestore POST error:", err);
      this.saveLocalEmergencyFallback(action, payload);
      return { status: "error", synced: false, error: err.message };
    }
  },

  // Local Storage Fallback Engine
  getLocalFallback(action, params) {
    var pureAction = typeof action === "string" ? action.split("&")[0] : "";
    if (pureAction === "getQuizzes" || pureAction === "getAllQuizzes" || pureAction === "getLiveQuizzes") {
      return { status: "success", data: JSON.parse(localStorage.getItem("ak_teacher_quizzes") || "[]") };
    }
    if (pureAction === "getLedger" || pureAction === "getStudentsLedger") {
      return { status: "success", data: JSON.parse(localStorage.getItem("ak_tuition_ledger") || "[]") };
    }
    return { status: "success", data: [] };
  },

  saveLocalEmergencyFallback(action, payload) {
    try {
      if (action === "saveQuiz") {
        var quizzes = JSON.parse(localStorage.getItem("ak_teacher_quizzes") || "[]");
        quizzes.unshift(payload);
        localStorage.setItem("ak_teacher_quizzes", JSON.stringify(quizzes));
      } else if (action === "saveStudentLedger") {
        var ledger = JSON.parse(localStorage.getItem("ak_tuition_ledger") || "[]");
        var idx = ledger.findIndex(function(s) { return String(s.mobile || s.Mobile) === String(payload.mobile); });
        if (idx > -1) ledger[idx] = Object.assign(ledger[idx], payload);
        else ledger.push(payload);
        localStorage.setItem("ak_tuition_ledger", JSON.stringify(ledger));
      }
    } catch (e) {}
  }
};

// =========================================================================
// 3. ONE-CLICK ZERO-DATA-LOSS MIGRATION (GOOGLE SHEET -> FIREBASE FIRESTORE)
// =========================================================================
async function migrateGoogleSheetToFirebase(forceReRun) {
  if (!db) {
    alert("Firebase Firestore ready nahi hai!");
    return { status: "error" };
  }

  if (!forceReRun && localStorage.getItem("ak_firebase_migration_done") === "true") {
    console.log("Migration already completed previously.");
    return { status: "already_done" };
  }

  var summary = { ledger: 0, quizzes: 0, attempts: 0, materials: 0, notices: 0 };

  async function fetchSheetTab(actionName) {
    try {
      var res = await fetch(LEGACY_GAS_URL + "?action=" + actionName + "&allStatus=true&_t=" + Date.now());
      var json = await res.json();
      if (Array.isArray(json)) return json;
      if (json && Array.isArray(json.data)) return json.data;
    } catch (e) {
      console.warn("Sheet fetch skipped for " + actionName, e);
    }
    return [];
  }

  // 1. Migrate Tuition Students Ledger
  var sheetLedger = await fetchSheetTab("getLedger");
  for (var i = 0; i < sheetLedger.length; i++) {
    var st = sheetLedger[i];
    var mob = String(st.Mobile || st.mobile || "").trim();
    var docId = mob || ("stu_" + i + "_" + Date.now());
    st.id = docId;
    await db.collection("students_ledger").doc(docId).set(st, { merge: true });
    summary.ledger++;
  }

  // 2. Migrate All Quizzes
  var sheetQuizzes = await fetchSheetTab("getQuizzes");
  for (var j = 0; j < sheetQuizzes.length; j++) {
    var qz = sheetQuizzes[j];
    var qId = String(qz.id || qz.Quiz_ID || ("quiz_mig_" + j));
    qz.id = qId;
    await db.collection("quizzes").doc(qId).set(qz, { merge: true });
    summary.quizzes++;
  }

  // 3. Migrate All Student Quiz Attempts
  var sheetAttempts = await fetchSheetTab("getAttempts");
  for (var k = 0; k < sheetAttempts.length; k++) {
    var att = sheetAttempts[k];
    var aId = String(att.Attempt_ID || att.attemptId || att.id || ("att_mig_" + k));
    att.attemptId = aId;
    await db.collection("attempts").doc(aId).set(att, { merge: true });
    summary.attempts++;
  }

  // 4. Migrate Study Materials
  var sheetMaterials = await fetchSheetTab("getMaterials");
  for (var m = 0; m < sheetMaterials.length; m++) {
    var mat = sheetMaterials[m];
    var mId = String(mat.id || ("mat_mig_" + m));
    mat.id = mId;
    await db.collection("materials").doc(mId).set(mat, { merge: true });
    summary.materials++;
  }

  // 5. Migrate Notifications
  var sheetNotices = await fetchSheetTab("getNotifications");
  for (var n = 0; n < sheetNotices.length; n++) {
    var not = sheetNotices[n];
    var nId = String(not.id || ("not_mig_" + n));
    not.id = nId;
    await db.collection("notifications").doc(nId).set(not, { merge: true });
    summary.notices++;
  }

  // 6. Migrate App Config
  try {
    var cfgRes = await fetch(LEGACY_GAS_URL + "?action=getAppConfig&_t=" + Date.now());
    var cfgJson = await cfgRes.json();
    if (cfgJson && cfgJson.data) {
      await db.collection("settings").doc("app_config").set(cfgJson.data, { merge: true });
    }
  } catch (e) {}

  localStorage.setItem("ak_firebase_migration_done", "true");
  return { status: "success", summary: summary };
}

// =========================================================================
// 4. ROLE-BASED ACCESS & FACULTY REQUEST ENGINE
// =========================================================================

// Check if current Gmail is an approved Faculty member
AuthManager.checkUserRole = async function(user) {
  var u = user || this.currentUser;
  if (!u || !u.email) return "guest";

  var email = u.email.toLowerCase().trim();
  if (ADMIN_GMAIL_WHITELIST.indexOf(email) !== -1) {
    return "admin";
  }

  try {
    if (db) {
      var facDoc = await db.collection("approved_faculty").doc(email).get();
      if (facDoc.exists && facDoc.data().status === "approved") {
        return "faculty";
      }
    }
  } catch (e) {
    console.warn("Faculty role check error:", e);
  }
  return "student";
};

// Student/Teacher submits request to become Faculty
AuthManager.requestFacultyAccess = async function(details) {
  if (!db || !this.currentUser) throw new Error("Please sign in with Gmail first.");
  var email = this.currentUser.email.toLowerCase().trim();

  await db.collection("faculty_requests").doc(email).set({
    uid: this.currentUser.uid,
    email: email,
    name: String(details.name || "").trim(),
    mobile: String(details.mobile || "").trim(),
    subject: String(details.subject || "").trim(),
    status: "pending",
    requestedAt: new Date().toISOString()
  }, { merge: true });

  return true;
};

// Admin fetches all pending/approved faculty requests
API.getFacultyRequests = async function() {
  if (!db) return [];
  var snap = await db.collection("faculty_requests").get();
  var list = [];
  snap.forEach(function(doc) { list.push(doc.data()); });
  return list;
};

// Admin approves or revokes Faculty permission
API.updateFacultyPermission = async function(email, name, subject, approve) {
  if (!db || !email) return false;
  var cleanEmail = email.toLowerCase().trim();

  if (approve) {
    await db.collection("approved_faculty").doc(cleanEmail).set({
      email: cleanEmail,
      name: name || "",
      subject: subject || "",
      status: "approved",
      approvedAt: new Date().toISOString()
    }, { merge: true });

    await db.collection("faculty_requests").doc(cleanEmail).set({
      status: "approved"
    }, { merge: true });
  } else {
    await db.collection("approved_faculty").doc(cleanEmail).delete();
    await db.collection("faculty_requests").doc(cleanEmail).set({
      status: "revoked"
    }, { merge: true });
  }
  return true;
};
