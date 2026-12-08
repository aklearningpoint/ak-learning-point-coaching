// =========================================================================
// ASSENT PUBLIC SCHOOL - 100% FIREBASE FIRESTORE, AUTO LOCAL-TO-CLOUD SYNC & AUTH
// File: school/js/school-db.js (Connected to ak-learning-point-coaching)
// =========================================================================

(function() {
  var FIREBASE_CONFIG = {
    apiKey: "AIzaSyD4jbyynQJClsvPUS2El4xDSKubAsm5JdY",
    authDomain: "ak-learning-point-coaching.firebaseapp.com",
    projectId: "ak-learning-point-coaching",
    storageBucket: "ak-learning-point-coaching.firebasestorage.app",
    messagingSenderId: "311904669026",
    appId: "1:311904669026:web:d0260394f7a3891eb2303b",
    measurementId: "G-KTQ1C55LRM"
  };

  var SUPER_ADMIN_EMAILS = [
    "aklearningpoint@gmail.com",
    "ak415958@gmail.com"
  ];

  var db = null;
  var auth = null;

  if (typeof firebase !== "undefined") {
    if (!firebase.apps || firebase.apps.length === 0) {
      firebase.initializeApp(FIREBASE_CONFIG);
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
    // 0. ONE-SHOT LOCAL STORAGE TO FIRESTORE MIGRATOR
    // ---------------------------------------------------------
    pushAllLocalDataToFirestore: async function(showAlert) {
      if (!db) {
        if (showAlert) alert("Firebase Firestore connected nahi hai!");
        return { ok: false, msg: "No Firestore" };
      }

      var counts = { students: 0, marks: 0, teachers: 0, videos: 0, config: 0 };

      try {
        // 1. Transfer Students -> school_students
        var localStudents = getLocalJSON("ak_school_students", []);
        for (var i = 0; i < localStudents.length; i++) {
          var stu = localStudents[i];
          if (!stu) continue;
          var cls = stu.className || stu.class || "Unknown";
          var roll = parseInt(stu.rollNo || stu.roll, 10) || (i + 1);
          var sDocId = (stu.id && String(stu.id).indexOf("_roll_") !== -1) ? stu.id : makeStudentDocId(cls, roll);
          stu.id = sDocId;
          stu.className = cls;
          stu.rollNo = roll;
          await db.collection("school_students").doc(sDocId).set(stu, { merge: true });
          counts.students++;
        }

        // 2. Transfer Marks -> school_marks
        var localMarks = getLocalJSON("ak_school_marks", []);
        for (var j = 0; j < localMarks.length; j++) {
          var m = localMarks[j];
          if (!m) continue;
          var mCls = normalizeClassKey(m.className || m.class || "cls");
          var mTerm = normalizeClassKey(m.term || "term");
          var mRoll = parseInt(m.rollNo || m.roll, 10) || (j + 1);
          var mDocId = m.id ? String(m.id) : (mCls + "_" + mTerm + "_roll_" + mRoll);
          m.id = mDocId;
          await db.collection("school_marks").doc(mDocId).set(m, { merge: true });
          counts.marks++;
        }

        // 3. Transfer Teachers -> school_teachers
        var localTeachers = getLocalJSON("ak_school_teachers", []);
        for (var k = 0; k < localTeachers.length; k++) {
          var t = localTeachers[k];
          if (!t) continue;
          var tDocId = t.id ? String(t.id) : ("teacher_" + (k + 1) + "_" + normalizeClassKey(t.name || "staff"));
          t.id = tDocId;
          await db.collection("school_teachers").doc(tDocId).set(t, { merge: true });
          counts.teachers++;
        }

        // 4. Transfer Videos -> school_videos
        var localVideos = getLocalJSON("ak_school_videos", []);
        for (var v = 0; v < localVideos.length; v++) {
          var vid = localVideos[v];
          if (!vid) continue;
          var vDocId = vid.id ? String(vid.id) : ("video_" + (v + 1));
          vid.id = vDocId;
          await db.collection("school_videos").doc(vDocId).set(vid, { merge: true });
          counts.videos++;
        }

        // 5. Transfer Exam Planner & Marquee -> school_config/exam_notice
        var localExamNotice = getLocalJSON("aps_official_exam_notice", null);
        var localMarquee = localStorage.getItem("ak_school_notice_marquee") || "";
        if (localExamNotice || localMarquee) {
          var cfgPayload = { updatedAt: Date.now() };
          if (localExamNotice) cfgPayload.noticeData = localExamNotice;
          if (localMarquee) cfgPayload.marqueeText = localMarquee;
          await db.collection("school_config").doc("exam_notice").set(cfgPayload, { merge: true });
          counts.config = 1;
        }

        var summary = "Cloud Sync Complete!\n" +
          "• Students: " + counts.students + "\n" +
          "• Marks Records: " + counts.marks + "\n" +
          "• Teachers: " + counts.teachers + "\n" +
          "• Videos: " + counts.videos + "\n" +
          "• Exam Planner/Notice: " + (counts.config ? "Synced" : "None");

        if (showAlert) alert(summary);
        return { ok: true, counts: counts, msg: summary };
      } catch (err) {
        if (showAlert) alert("Firestore Sync Error (Rules check karein): " + err.message);
        return { ok: false, msg: err.message };
      }
    },

    // ---------------------------------------------------------
    // 1. ADMIN-CONTROLLED GMAIL LOGIN & PROFILE MAPPING
    // ---------------------------------------------------------
    loginTeacherWithGmail: async function(requestedPortal) {
      if (!auth) {
        return { ok: false, msg: "Firebase Auth SDK load nahi hua hai." };
      }
      try {
        var provider = new firebase.auth.GoogleAuthProvider();
        var cred = await auth.signInWithPopup(provider);
        var user = cred.user;
        var email = String(user.email || "").toLowerCase().trim();
        var cleanDocId = "gmail_" + email.replace(/[^a-z0-9]/g, "_");

        var allTeachers = getLocalJSON("ak_school_teachers", []);
        if (db) {
          try {
            var allSnap = await db.collection("school_teachers").get();
            allTeachers = [];
            allSnap.forEach(function(d) { allTeachers.push(d.data()); });
            setLocalJSON("ak_school_teachers", allTeachers);
          } catch (e) {}
        }

        var isSuperAdmin = (SUPER_ADMIN_EMAILS.indexOf(email) !== -1);
        if (isSuperAdmin) {
          var existingAdmin = allTeachers.find(function(t) {
            return String(t.email || "").toLowerCase().trim() === email;
          });

          var adminProfile = existingAdmin || {
            id: cleanDocId,
            name: user.displayName || "Ankur Kumar",
            email: email,
            designation: "System Admin",
            institute: "both",
            classes: "All Classes",
            subject: "Administration",
            mobile: "",
            photo: user.photoURL || "",
            status: "APPROVED",
            isSuperAdmin: true,
            updatedAt: Date.now()
          };
          adminProfile.status = "APPROVED";
          adminProfile.isSuperAdmin = true;

          await this.saveFacultyCloud(adminProfile);

          var adminSess = {
            name: adminProfile.name,
            email: email,
            role: "both",
            designation: adminProfile.designation || "System Admin",
            isSuperAdmin: true,
            photo: adminProfile.photo || "",
            loggedAt: Date.now()
          };
          localStorage.setItem("aps_teacher_persistent_session", JSON.stringify(adminSess));
          return { ok: true, session: adminSess };
        }

        var matchedTeacher = allTeachers.find(function(t) {
          return String(t.email || "").toLowerCase().trim() === email;
        });

        if (!matchedTeacher && user.displayName) {
          var loginNameNorm = String(user.displayName).toLowerCase().replace(/[^a-z0-9]/g, "");
          var preCreatedByName = allTeachers.find(function(t) {
            var pNorm = String(t.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
            return pNorm && loginNameNorm && (pNorm === loginNameNorm) && t.status === "APPROVED" && !t.email;
          });
          if (preCreatedByName) {
            preCreatedByName.email = email;
            if (!preCreatedByName.photo && user.photoURL) preCreatedByName.photo = user.photoURL;
            await this.saveFacultyCloud(preCreatedByName);
            matchedTeacher = preCreatedByName;
          }
        }

        if (!matchedTeacher) {
          var pendingReq = {
            id: cleanDocId,
            name: user.displayName || email.split("@")[0],
            email: email,
            designation: "Assistant Teacher",
            institute: requestedPortal || "school",
            classes: "Pending",
            subject: "Pending",
            mobile: "",
            photo: user.photoURL || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(email)),
            status: "PENDING",
            requestedAt: Date.now(),
            updatedAt: Date.now()
          };
          await this.saveFacultyCloud(pendingReq);
          await auth.signOut();
          return {
            ok: false,
            pending: true,
            msg: "✅ Access Request Sent!\nAapka Gmail (" + email + ") Admin approval ke liye bhej diya gaya hai.\n\nAdmin (Ankur Kumar) ko call karke apni profile se link/approve karwayein, phir dubara Google se login karein."
          };
        }

        if (matchedTeacher.status === "PENDING") {
          await auth.signOut();
          return {
            ok: false,
            pending: true,
            msg: "⏳ Approval Pending!\nAapki request (" + email + ") abhi Admin ke paas pending hai. Admin ko call karke approve karwayein."
          };
        }

        if (matchedTeacher.status === "BLOCKED") {
          await auth.signOut();
          return { ok: false, msg: "Access Blocked by Admin for " + email };
        }

        var inst = matchedTeacher.institute || "school";
        if (requestedPortal && inst !== "both" && inst !== requestedPortal) {
          return {
            ok: false,
            msg: "Yeh Gmail sirf '" + (inst === "school" ? "Assent Public School" : "AK Learning Point Coaching") + "' ke liye approved hai."
          };
        }

        var sess = {
          name: matchedTeacher.name || user.displayName || "Teacher",
          email: email,
          role: inst,
          designation: matchedTeacher.designation || "Teacher",
          isSuperAdmin: false,
          photo: matchedTeacher.photo || user.photoURL || "",
          loggedAt: Date.now()
        };
        localStorage.setItem("aps_teacher_persistent_session", JSON.stringify(sess));
        return { ok: true, session: sess };
      } catch (err) {
        return { ok: false, msg: "Google Sign-In error: " + err.message };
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
      if (idx !== -1) list[idx] = Object.assign({}, list[idx], teacherObj);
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

      // First push any localStorage data up to Firestore so nothing is lost
      await this.pushAllLocalDataToFirestore(false);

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
        if (sList.length > 0) setLocalJSON("ak_school_students", sList);
      } catch (err) {}

      try {
        var mSnap = await db.collection("school_marks").get();
        var mList = [];
        mSnap.forEach(function(doc) { mList.push(doc.data()); });
        if (mList.length > 0) setLocalJSON("ak_school_marks", mList);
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
