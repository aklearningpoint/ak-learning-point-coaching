// =========================================================================
// ASSENT PUBLIC SCHOOL - 100% FIREBASE FIRESTORE ENGINE (NO GOOGLE SHEETS)
// File: school/js/school-db.js
// =========================================================================

(function() {
  // Apne Firebase Project ki exact keys yahan verify/paste karein
  var FIREBASE_CONFIG = window.APS_FIREBASE_CONFIG || {
  apiKey: "AIzaSyD4jbyynQJClsvPUS2El4xDSKubAsm5JdY",
  authDomain: "ak-learning-point-coaching.firebaseapp.com",
  projectId: "ak-learning-point-coaching",
  storageBucket: "ak-learning-point-coaching.firebasestorage.app",
  messagingSenderId: "311904669026",
  appId: "1:311904669026:web:d0260394f7a3891eb2303b",
  measurementId: "G-KTQ1C55LRM"
};

  var db = null;
  if (typeof firebase !== "undefined") {
    if (!firebase.apps || firebase.apps.length === 0) {
      if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey !== "YOUR_FIREBASE_API_KEY") {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
    }
    if (firebase.apps && firebase.apps.length > 0) {
      db = firebase.firestore();
    }
  }

  // Default Role-Based Keys (School vs Coaching Isolation)
  var ROLE_KEYS = {
    SCHOOL_ADMIN: "APS@2026",
    SCHOOL_TEACHER: "TEACHER@APS",
    LEGACY_SCHOOL: "pass",
    COACHING_TEACHER: "COACHING@AK"
  };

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

  // Client-Side Photo Auto-Compressor (3MB-5MB -> ~22KB Passport JPEG)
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

    getFirestore: function() {
      return db;
    },

    compressImageFile: compressImageFile,

    // Role-Based Identification: School Teacher vs Coaching Teacher
    verifyTeacherRole: async function(instituteType, teacherName, passKey) {
      var key = String(passKey || "").trim();
      var name = String(teacherName || "Faculty").trim();

      if (!key) return { ok: false, msg: "Kripya Access Key / Password darj karein." };

      if (db) {
        try {
          var snap = await db.collection("school_teachers").where("passKey", "==", key).limit(1).get();
          if (!snap.empty) {
            var t = snap.docs[0].data();
            var regInst = t.institute || "school";
            if (regInst !== instituteType) {
              return { ok: false, msg: "Access Denied: Aapki ID '" + regInst + "' portal ke liye hai, '" + instituteType + "' ke liye nahi." };
            }
            var sess = { name: t.name || name, role: regInst, subject: t.subject || "All", loggedAt: Date.now() };
            sessionStorage.setItem("aps_teacher_session", JSON.stringify(sess));
            return { ok: true, session: sess };
          }
        } catch (e) {}
      }

      if (instituteType === "school") {
        if (key === ROLE_KEYS.SCHOOL_ADMIN || key === ROLE_KEYS.SCHOOL_TEACHER || key === ROLE_KEYS.LEGACY_SCHOOL) {
          var sSess = { name: name, role: "school", loggedAt: Date.now() };
          sessionStorage.setItem("aps_teacher_session", JSON.stringify(sSess));
          return { ok: true, session: sSess };
        }
        if (key === ROLE_KEYS.COACHING_TEACHER) {
          return { ok: false, msg: "Yeh Coaching Teacher ki key hai! Kripya 'AK Learning Point (Coaching)' select karein." };
        }
      } else if (instituteType === "coaching") {
        if (key === ROLE_KEYS.COACHING_TEACHER) {
          var cSess = { name: name, role: "coaching", loggedAt: Date.now() };
          sessionStorage.setItem("aps_teacher_session", JSON.stringify(cSess));
          return { ok: true, session: cSess };
        }
        if (key === ROLE_KEYS.SCHOOL_ADMIN || key === ROLE_KEYS.SCHOOL_TEACHER || key === ROLE_KEYS.LEGACY_SCHOOL) {
          return { ok: false, msg: "Yeh Assent Public School ki key hai! Kripya 'Assent Public School' select karein." };
        }
      }

      return { ok: false, msg: "Galat Access Key! Access denied." };
    },

    getTeacherSession: function() {
      try {
        return JSON.parse(sessionStorage.getItem("aps_teacher_session") || "null");
      } catch (e) {
        return null;
      }
    },

    getStudents: function() {
      return getLocalJSON("ak_school_students", []);
    },

    getStudentsByClass: function(cls) {
      var list = this.getStudents();
      if (!cls || cls === "All") return list;
      return list.filter(function(s) {
        return isMatchingClass(s.className || s.class, cls);
      });
    },

    getMarks: function() {
      return getLocalJSON("ak_school_marks", []);
    },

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
      var docId = stu.id && String(stu.id).indexOf("_roll_") !== -1 ? stu.id : makeStudentDocId(cls, roll);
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
        } catch (e) {
          console.warn("Firestore student write error:", e);
        }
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
      var list = getLocalJSON("ak_school_teachers", []);
      list.push(teacherObj);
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
        var local = getLocalJSON("aps_chat_fallback", []).filter(function(m) {
          return m.channelId === channelId;
        });
        callback(local);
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
        }, function() {
          var local = getLocalJSON("aps_chat_fallback", []).filter(function(m) {
            return m.channelId === channelId;
          });
          callback(local);
        });
    }
  };

  window.SchoolDB = SchoolDB;
  window.schoolDB = SchoolDB;
  window.normalizeClassKey = normalizeClassKey;
  window.isMatchingClass = isMatchingClass;
  SchoolDB.syncFromCloud();
})();
