// =========================================================================
// AK LEARNING POINT COACHING - FIREBASE FIRESTORE, AUTH & MIGRATION ENGINE
// File: js/api.js (Complete Full-File Replaceable Code - Fast Mobile Auth)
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

// Set explicit browser local persistence so logged-in users stay signed in permanently
if (auth && firebase.auth && firebase.auth.Auth) {
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function() {});
}

// Helper: Never let a Firestore read hang the UI on mobile networks
function fastFirestoreRead(promise, timeoutMs, fallbackVal) {
  return Promise.race([
    promise.catch(function(err) {
      console.warn("Firestore read skipped:", err.message);
      return fallbackVal;
    }),
    new Promise(function(resolve) {
      setTimeout(function() { resolve(fallbackVal); }, timeoutMs || 2200);
    })
  ]);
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

    // Handle redirect login result if mobile browser used redirect fallback
    auth.getRedirectResult().catch(function(err) {
      console.warn("Redirect sign-in note:", err.message);
    });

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

    try {
      var result = await auth.signInWithPopup(provider);
      if (result && result.user) {
        this.currentUser = result.user;
        await this.loadUserSiblings(result.user.uid, result.user.email);
      }
      return result.user;
    } catch (popupErr) {
      // Fallback to redirect on strict mobile browsers if popup is blocked
      if (popupErr && (popupErr.code === "auth/popup-blocked" || popupErr.code === "auth/operation-not-supported-in-this-environment")) {
        await auth.signInWithRedirect(provider);
        return null;
      }
      throw popupErr;
    }
  },

  async signOut() {
    if (!auth) return;
    localStorage.removeItem("ak_active_sibling_id");
    localStorage.removeItem("ak_cached_siblings");
    await auth.signOut();
  },

  async loadUserSiblings(uid, email) {
    if (!uid) return [];

    // Load cached profiles first for instant response
    try {
      var cached = JSON.parse(localStorage.getItem("ak_cached_siblings_" + uid) || "[]");
      if (Array.isArray(cached) && cached.length > 0) {
        this.siblingProfiles = cached;
      }
    } catch (e) {}

    if (db) {
      var doc = await fastFirestoreRead(db.collection("user_accounts").doc(uid).get(), 2200, null);
      if (doc && doc.exists && Array.isArray(doc.data().profiles)) {
        this.siblingProfiles = doc.data().profiles;
        try {
          localStorage.setItem("ak_cached_siblings_" + uid, JSON.stringify(this.siblingProfiles));
        } catch (e) {}
      }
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

    try {
      localStorage.setItem("ak_cached_siblings_" + uid, JSON.stringify(this.siblingProfiles));
    } catch (e) {}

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
  async get(action, params = {}) {
    var pureAction = typeof action === "string" ? action.split("&")[0] : "";

    try {
      if (!db) throw new Error("Firestore not initialized");

      // 1. GET QUIZZES
      if (pureAction === "getQuizzes" || pureAction === "getAllQuizzes" || pureAction === "getLiveQuizzes") {
        var snap = await fastFirestoreRead(db.collection("quizzes").get(), 3500, null);
        if (!snap) return this.getLocalFallback(action, params);
        var quizzes = [];
        snap.forEach(function(doc) {
          var d = doc.data();
          d.id = d.id || doc.id;
          quizzes.push(d);
        });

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
        var rSnap = await fastFirestoreRead(db.collection("attempts").get(), 3000, null);
        if (!rSnap) return { status: "success", data: [] };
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
        var lSnap = await fastFirestoreRead(db.collection("attempts").get(), 3000, null);
        if (!lSnap) return { status: "success", data: [] };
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
        var ledSnap = await fastFirestoreRead(db.collection("students_ledger").get(), 3000, null);
        if (!ledSnap) return this.getLocalFallback(action, params);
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
        var nSnap = await fastFirestoreRead(db.collection("notifications").get(), 2500, null);
        if (!nSnap) return { status: "success", data: JSON.parse(localStorage.getItem("ak_notifications") || "[]") };
        var notifs = [];
        nSnap.forEach(function(doc) { notifs.push(doc.data()); });
        notifs.sort(function(a, b) { return new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0); });
        localStorage.setItem("ak_notifications", JSON.stringify(notifs));
        return { status: "success", data: notifs };
      }

      // 6. GET MATERIALS
      if (pureAction === "getMaterials") {
        var mSnap = await fastFirestoreRead(db.collection("materials").get(), 3000, null);
        if (!mSnap) return { status: "success", data: JSON.parse(localStorage.getItem("ak_study_materials") || "[]") };
        var materials = [];
        mSnap.forEach(function(doc) { materials.push(doc.data()); });
        materials.sort(function(a, b) { return new Date(b.timestamp || 0) - new Date(a.timestamp || 0); });
        localStorage.setItem("ak_study_materials", JSON.stringify(materials));
        return { status: "success", data: materials };
      }

      // 7. GET APP CONFIG
      if (pureAction === "getAppConfig") {
        var cfgDoc = await fastFirestoreRead(db.collection("settings").doc("app_config").get(), 2500, null);
        if (cfgDoc && cfgDoc.exists) {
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

  async post(action, payload = {}) {
    try {
      if (!db) throw new Error("Firestore not initialized");

      if (action === "saveQuiz") {
        var qId = String(payload.id || ("quiz_" + Date.now()));
        payload.id = qId;
        payload.createdAt = payload.createdAt || new Date().toISOString();
        await db.collection("quizzes").doc(qId).set(payload, { merge: true });
      } else if (action === "updateQuizMeta") {
        if (payload.id) {
          await db.collection("quizzes").doc(String(payload.id)).set(payload, { merge: true });
        }
      } else if (action === "deleteQuiz") {
        if (payload.id) {
          await db.collection("quizzes").doc(String(payload.id)).delete();
        }
      } else if (action === "submitQuizAttempt" || action === "saveAttempt") {
        var attId = String(payload.attemptId || ("att_" + Date.now() + "_" + Math.floor(Math.random() * 1000)));
        payload.attemptId = attId;
        payload.submittedAt = payload.submittedAt || new Date().toISOString();
        await db.collection("attempts").doc(attId).set(payload, { merge: true });
      } else if (action === "saveStudentLedger") {
        var stMob = String(payload.mobile || payload.Mobile || "").trim();
        var docKey = stMob || String(payload.id || ("stu_" + Date.now()));
        payload.id = docKey;
        payload.Mobile = stMob;
        payload.Name = payload.name || payload.Name;
        payload.Class = payload.className || payload.Class;
        payload.Monthly_Fee = Number(payload.monthlyFee || payload.Monthly_Fee || 0);
        payload.Start_Date = payload.startDate || payload.Start_Date || "";
        await db.collection("students_ledger").doc(docKey).set(payload, { merge: true });
      } else if (action === "uploadPaymentReceipt") {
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
      } else if (action === "saveNotification") {
        var nId = String(payload.id || ("not_" + Date.now()));
        payload.id = nId;
        payload.timestamp = payload.timestamp || new Date().toISOString();
        await db.collection("notifications").doc(nId).set(payload, { merge: true });
      } else if (action === "saveMaterial") {
        var mId = String(payload.id || ("mat_" + Date.now()));
        payload.id = mId;
        await db.collection("materials").doc(mId).set(payload, { merge: true });
      } else if (action === "saveAppConfig") {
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
// 3. ROLE-BASED ACCESS & FACULTY REQUEST ENGINE
// =========================================================================
AuthManager.checkUserRole = async function(user) {
  var u = user || this.currentUser;
  if (!u || !u.email) return "guest";

  var email = u.email.toLowerCase().trim();
  if (ADMIN_GMAIL_WHITELIST.indexOf(email) !== -1) {
    return "admin";
  }

  if (db) {
    var facDoc = await fastFirestoreRead(db.collection("approved_faculty").doc(email).get(), 2000, null);
    if (facDoc && facDoc.exists && facDoc.data().status === "approved") {
      return "faculty";
    }
  }
  return "student";
};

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

API.getFacultyRequests = async function() {
  if (!db) return [];
  var snap = await fastFirestoreRead(db.collection("faculty_requests").get(), 2500, null);
  if (!snap) return [];
  var list = [];
  snap.forEach(function(doc) { list.push(doc.data()); });
  return list;
};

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
