// =========================================================================
// ASSENT PUBLIC SCHOOL - 100% FIREBASE FIRESTORE & GMAIL AUTH ENGINE
// File: school/js/school-db.js
// =========================================================================

(function() {
  var FIREBASE_CONFIG = window.APS_FIREBASE_CONFIG || {
  apiKey: "AIzaSyD4jbyynQJClsvPUS2El4xDSKubAsm5JdY",
  authDomain: "ak-learning-point-coaching.firebaseapp.com",
  projectId: "ak-learning-point-coaching",
  storageBucket: "ak-learning-point-coaching.firebasestorage.app",
  messagingSenderId: "311904669026",
  appId: "1:311904669026:web:d0260394f7a3891eb2303b",
  measurementId: "G-KTQ1C55LRM"
};

  // Director / Super Admin Master Emails (Always Allowed)
  var SUPER_ADMIN_EMAILS = [
    "aklearningpoint@gmail.com",
    "assentpublicschool@gmail.com"
  ];

  var db = null;
  var auth = null;

  if (typeof firebase !== "undefined") {
    if (!firebase.apps || firebase.apps.length === 0) {
      if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey !== "YOUR_FIREBASE_API_KEY") {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
    }
    if (firebase.apps && firebase.apps.length > 0) {
      db = firebase.firestore();
      if (typeof firebase.auth === "function") {
        auth = firebase.auth();
      }
    }
  }

  function normalizeClassKey(cls) {
    return String(cls || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function isMatchingClass(a, b) {
    var k1 = normalizeClassKey(a);
    var k2 = normalizeClassKey(b);
    if (!k1 || !k2) return false;
    if (k1 === k2 || k1 === ("class" + k2) || ("class" + k1) === k2) return true;
    if ((k1.includes("nur") || k1.includes("play")) && (k2.includes("nur") || k2.includes("play"))) return true;
    return false;
  }

  function makeStudentDocId(cls, roll) {
    return normalizeClassKey(cls) + "_roll_" + (parseInt(roll, 10) || 0);
  }

  function getLocalJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function setLocalJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function compressImageFile(file, maxW, maxH, quality) {
    maxW = maxW || 240;
    maxH = maxH || 280;
    quality = quality || 0.72;

    return new Promise(function(resolve, reject) {
      if (!file) return reject("No file selected");
      var reader = new FileReader();
      reader.onload = function(e) {
        var img = new Image();
        img.onload = function() {
          var w = img.width;
          var h = img.height;
          if (w > h) {
            if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
          } else {
            if (h > maxH) { w = Math.round((w * maxH) / h); h = maxH; }
          }
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = function() { reject("Invalid image"); };
        img.src = e.target.result;
      };
      reader.onerror = function() { reject("File read failed"); };
      reader.readAsDataURL(file);
    });
  }

  var SchoolDB = {
    ADS_PPT: [
      { title: "Admissions Open", desc: "Welcome to Assent Public School Session 2026-2027. Admissions are open!", img: "" }
    ],
    CONFIG: {
      ADS_PPT: [
        { title: "Admissions Open", desc: "Welcome to Assent Public School Session 2026-2027. Admissions are open!", img: "" }
      ]
    },

    getFirestore: function() { return db; },
    getAuth: function() { return auth; },
    compressImageFile: compressImageFile,

    // ---------------------------------------------------------
    // 1. GMAIL-BASED TEACHER VERIFICATION (NO PASSKEY NEEDED)
    // ---------------------------------------------------------
    loginTeacherWithGmail: async function(requestedPortal) {
      if (!auth) {
        return { ok: false, msg: "Firebase Auth load nahi hua hai. Kripya Firebase SDK & Config check karein." };
      }
      try {
        var provider = new firebase.auth.GoogleAuthProvider();
        var cred = await auth.signInWithPopup(provider);
        var user = cred.user;
        var email = String(user.email || "").toLowerCase().trim();

        // Check Super Admin whitelist first
        if (SUPER_ADMIN_EMAILS.indexOf(email) !== -1) {
          var adminSess = {
            name: user.displayName || "Director / Admin",
            email: email,
            role: "both",
            designation: "Director / Admin",
            photo: user.photoURL || "",
            loggedAt: Date.now()
          };
          localStorage.setItem("aps_teacher_persistent_session", JSON.stringify(adminSess));
          return { ok: true, session: adminSess };
        }

        // Check verified teachers in Firestore
        var matchedTeacher = null;
        if (db) {
          var snap = await db.collection("school_teachers").where("email", "==", email).limit(1).get();
          if (!snap.empty) {
            matchedTeacher = snap.docs[0].data();
          }
        }
        if (!matchedTeacher) {
          var localTeachers = getLocalJSON("ak_school_teachers", []);
          matchedTeacher = localTeachers.find(function(t) {
            return String(t.email || "").toLowerCase().trim() === email;
          });
        }

        if (!matchedTeacher) {
          await auth.signOut();
          return {
            ok: false,
            msg: "Access Denied: Gmail (" + email + ") abhi Admin dwara verified nahi hai. Director se apna Gmail verify karwayein."
          };
        }

        var inst = matchedTeacher.institute || "school";
        if (requestedPortal && inst !== "both" && inst !== requestedPortal) {
          return {
            ok: false,
            msg: "Yeh Gmail sirf '" + (inst === "school" ? "Assent Public School" : "AK Learning Point Coaching") + "' ke liye authorized hai."
          };
        }

        var sess = {
          name: matchedTeacher.name || user.displayName || "Teacher",
          email: email,
          role: inst,
          designation: matchedTeacher.designation || "Teacher",
          photo: matchedTeacher.photo || user.photoURL || "",
          loggedAt: Date.now()
        };
        localStorage.setItem("aps_teacher_persistent_session", JSON.stringify(sess));
        return { ok: true, session: sess };
      } catch (err) {
        return { ok: false, msg: "Google Sign-In cancelled ya error: " + err.message };
      }
    },

    getTeacherSession: function() {
      try {
        return JSON.parse(localStorage.getItem("aps_teacher_persistent_session") || "null");
      } catch (e) {
        return null;
      }
    },

    logoutTeacherSession: async function() {
      localStorage.removeItem("aps_teacher_persistent_session");
      if (auth) {
        try { await auth.signOut(); } catch (e) {}
      }
    },

    // ---------------------------------------------------------
    // 2. STUDENTS, MARKS, FACULTY & VIDEOS CLOUD SYNC
    // ---------------------------------------------------------
    getStudents: function() { return getLocalJSON("ak_school_students", []); },

    getStudentsByClass: function(cls) {
      var list = this.getStudents();
      if (!cls || cls === "All") return list;
      return list.filter(function(s) { return isMatchingClass(s.className || s.class, cls); });
    },

    getMarks: function() { return getLocalJSON("ak_school_marks", []); },

    getMarksByClass: function(cls, term) {
      var marks = this.getMarks();
      return marks.filter(function(m) {
        var cOk = isMatchingClass(m.className || m.class, cls);
        var tOk = term ? (String(m.term).toLowerCase() === String(term).toLowerCase()) : true;
        return cOk && tOk;
      });
    },

    updateStudent: async function(stu) {
      if (!stu) return;
      var cls = stu.className || stu.class;
      var roll = parseInt(stu.rollNo || stu.roll, 10) || 0;
      var docId = (stu.id && String(stu.id).indexOf("_roll_") !== -1) ? stu.id : makeStudentDocId(cls, roll);
      stu.id = docId;
      stu.className = cls;
      stu.rollNo = roll;
      stu.updatedAt = Date.now();

      var list = this.getStudents();
      var idx = list.findIndex(function(x) {
        return makeStudentDocId(x.className || x.class, x.rollNo || x.roll) === docId || String(x.id) === String(stu.id);
      });
      if (idx !== -1) {
        list[idx] = Object.assign({}, list[idx], stu);
      } else {
        list.push(stu);
      }
      setLocalJSON("ak_school_students", list);

      if (db) {
        try {
          await db.collection("school_students").doc(docId).set(stu, { merge: true });
        } catch (e) {}
      }
    },

    deleteStudentCloud: async function(studentId, cls, roll) {
      var list = this.getStudents().filter(function(s) {
        return String(s.id || s.regNo) !== String(studentId);
      });
      setLocalJSON("ak_school_students", list);

      if (db) {
        try {
          var docId = (cls && roll) ? makeStudentDocId(cls, roll) : String(studentId);
          await db.collection("school_students").doc(docId).delete();
        } catch (e) {}
      }
    },

    saveFacultyCloud: async function(teacherObj) {
      if (teacherObj.email) {
        teacherObj.email = String(teacherObj.email).toLowerCase().trim();
      }
      var list = getLocalJSON("ak_school_teachers", []);
      var idx = list.findIndex(function(t) { return String(t.id) === String(teacherObj.id); });
      if (idx !== -1) list[idx] = teacherObj;
      else list.push(teacherObj);
      setLocalJSON("ak_school_teachers", list);

      if (db) {
        try {
          await db.collection("school_teachers").doc(teacherObj.id).set(teacherObj, { merge: true });
        } catch (e) {}
      }
    },

    saveVideoCloud: async function(videoObj) {
      var list = getLocalJSON("ak_school_videos", []);
      list.push(videoObj);
      setLocalJSON("ak_school_videos", list);

      if (db) {
        try {
          await db.collection("school_videos").doc(videoObj.id).set(videoObj, { merge: true });
        } catch (e) {}
      }
    },

    syncFromCloud: async function() {
      if (!db) return this.getStudents();

      try {
        var snap = await db.collection("school_students").get();
        var sList = [];
        snap.forEach(function(doc) {
          var d = doc.data();
          if (d && d.status !== "BLOCKED") sList.push(d);
        });
        sList.sort(function(a, b) {
          return (parseInt(a.rollNo || a.roll, 10) || 0) - (parseInt(b.rollNo || b.roll, 10) || 0);
        });
        setLocalJSON("ak_school_students", sList);
      } catch (err) {}

      try {
        var mSnap = await db.collection("school_marks").get();
        var mList = [];
        mSnap.forEach(function(doc) { mList.push(doc.data()); });
        setLocalJSON("ak_school_marks", mList);
      } catch (err) {}

      try {
        var tSnap = await db.collection("school_teachers").get();
        var tList = [];
        tSnap.forEach(function(doc) { tList.push(doc.data()); });
        if (tList.length > 0) setLocalJSON("ak_school_teachers", tList);
      } catch (err) {}

      try {
        var vSnap = await db.collection("school_videos").get();
        var vList = [];
        vSnap.forEach(function(doc) { vList.push(doc.data()); });
        if (vList.length > 0) setLocalJSON("ak_school_videos", vList);
      } catch (err) {}

      try {
        var nDoc = await db.collection("school_config").doc("exam_notice").get();
        if (nDoc.exists && nDoc.data().noticeData) {
          setLocalJSON("aps_official_exam_notice", nDoc.data().noticeData);
          if (nDoc.data().marqueeText) {
            localStorage.setItem("ak_school_notice_marquee", nDoc.data().marqueeText);
          }
        }
      } catch (err) {}

      return this.getStudents();
    },

    listenToChat: function(channelId, callback) {
      if (!db) {
        callback([]);
        return function() {};
      }
      return db.collection("school_chat_messages")
        .where("channelId", "==", channelId)
        .limit(60)
        .onSnapshot(function(snap) {
          var msgs = [];
          snap.forEach(function(doc) {
            msgs.push(Object.assign({ id: doc.id }, doc.data()));
          });
          msgs.sort(function(a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
          callback(msgs);
        });
    }
  };

  window.SchoolDB = SchoolDB;
  window.schoolDB = SchoolDB;
  window.normalizeClassKey = normalizeClassKey;
  window.isMatchingClass = isMatchingClass;
  SchoolDB.syncFromCloud();
})();
