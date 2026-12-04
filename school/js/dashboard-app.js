// =========================================================================
// ASSENT PUBLIC SCHOOL - PUBLIC DASHBOARD CONTROLLER
// File: school/js/dashboard-app.js (100% Firestore Sync + Teacher Directory + Secret Chat Hook)
// =========================================================================

(function() {
  function getLocalJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function extractYouTubeId(urlOrId) {
    var val = String(urlOrId || "").trim();
    if (!val) return "";
    if (val.indexOf("v=") !== -1) return val.split("v=")[1].split("&")[0];
    if (val.indexOf("youtu.be/") !== -1) return val.split("youtu.be/")[1].split("?")[0];
    if (val.indexOf("/embed/") !== -1) return val.split("/embed/")[1].split("?")[0];
    return val;
  }

  // 1. Render Live Notice Marquee
  function renderNoticeBoard() {
    var noticeEl = document.getElementById("liveNoticeText");
    if (!noticeEl) return;
    var savedNotice = localStorage.getItem("ak_school_notice_marquee");
    if (savedNotice && savedNotice.trim()) {
      noticeEl.innerText = savedNotice.trim();
    }
  }

  // 2. Render Respected Teachers Directory (With data-teacher-name for 5-Tap Secret Chat)
  function renderTeachersDirectory() {
    var container = document.getElementById("teacherCardsContainer");
    if (!container) return;

    var allTeachers = getLocalJSON("ak_school_teachers", []);

    // Filter only APPROVED profiles relevant to Assent Public School ("school" or "both")
    var schoolTeachers = allTeachers.filter(function(t) {
      var statusOk = (t.status !== "PENDING" && t.status !== "BLOCKED");
      var inst = (t.institute || "school").toLowerCase();
      var instOk = (inst === "school" || inst === "both");
      return statusOk && instOk;
    });

    // Fallback default leadership cards so directory is never blank & 5-tap chat always works
    if (schoolTeachers.length === 0) {
      schoolTeachers = [
        {
          name: "G. K. Thakur",
          designation: "Director",
          subject: "Administration & Guidance",
          classes: "All Classes",
          mobile: "7739400300",
          photo: "https://api.dicebear.com/7.x/initials/svg?seed=GK"
        },
        {
          name: "A. K. Singh",
          designation: "Principal",
          subject: "Academic Head",
          classes: "Play to Class 5",
          mobile: "9570638608",
          photo: "https://api.dicebear.com/7.x/initials/svg?seed=AK"
        }
      ];
    }

    // Update top hero pills if Director / Principal exist in saved directory
    var dirObj = schoolTeachers.find(function(t) { return String(t.designation || "").toLowerCase() === "director"; });
    if (dirObj) {
      var dNameEl = document.getElementById("dspDirector");
      var dMobEl = document.getElementById("dspDirMob");
      if (dNameEl) dNameEl.innerText = dirObj.name;
      if (dMobEl && dirObj.mobile) {
        dMobEl.innerText = dirObj.mobile;
        dMobEl.href = "tel:" + dirObj.mobile;
      }
    }

    var princObj = schoolTeachers.find(function(t) { return String(t.designation || "").toLowerCase() === "principal"; });
    if (princObj) {
      var pNameEl = document.getElementById("dspPrincipal");
      var pMobEl = document.getElementById("dspPrincMob");
      if (pNameEl) pNameEl.innerText = princObj.name;
      if (pMobEl && princObj.mobile) {
        pMobEl.innerText = princObj.mobile;
        pMobEl.href = "tel:" + princObj.mobile;
      }
    }

    container.innerHTML = schoolTeachers.map(function(t) {
      var photo = t.photo || ("https://api.dicebear.com/7.x/initials/svg?seed=" + encodeURIComponent(t.name || "Teacher"));
      return '<div class="teacher-card" data-teacher-name="' + (t.name || "Teacher").replace(/"/g, "&quot;") + '" style="background:#ffffff; border-radius:12px; padding:14px; border:1px solid #cbd5e1; text-align:center; box-shadow:0 4px 10px rgba(0,0,0,0.05); cursor:pointer; user-select:none;">' +
        '<img src="' + photo + '" alt="' + (t.name || "Teacher") + '" style="width:74px; height:82px; border-radius:10px; object-fit:cover; border:2px solid #1e3a8a; margin-bottom:8px;">' +
        '<h4 style="margin:2px 0; color:#0f172a; font-size:15px; font-weight:800;">' + (t.name || "Faculty") + '</h4>' +
        '<div style="display:inline-block; background:#fef3c7; color:#92400e; font-size:11px; font-weight:800; padding:2px 10px; border-radius:12px; margin-bottom:6px;">' + (t.designation || "Teacher") + '</div>' +
        '<div style="font-size:12px; color:#1e3a8a; font-weight:700;">' + (t.subject || "All Subjects") + '</div>' +
        '<div style="font-size:11.5px; color:#475569; margin-top:2px;">Classes: ' + (t.classes || "All Classes") + '</div>' +
        (t.mobile ? '<div style="font-size:11.5px; margin-top:6px;"><a href="tel:' + t.mobile + '" onclick="event.stopPropagation()" style="color:#15803d; font-weight:700; text-decoration:none;"><i class="fa fa-phone"></i> ' + t.mobile + '</a></div>' : '') +
      '</div>';
    }).join("");
  }

  // 3. Render Study Videos Feed
  function renderStudyVideos() {
    var container = document.getElementById("videoFeedContainer");
    if (!container) return;

    var videos = getLocalJSON("ak_school_videos", []);
    if (!videos || videos.length === 0) {
      container.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#64748b; background:#fff; border-radius:10px; border:1px solid #e2e8f0;">' +
        '<i class="fab fa-youtube" style="font-size:28px; color:#dc2626; margin-bottom:6px;"></i>' +
        '<p style="margin:0; font-size:13px;">Abhi koi study video upload nahi hua hai. Teacher Panel se video add karein.</p>' +
      '</div>';
      return;
    }

    container.innerHTML = videos.slice().reverse().map(function(v) {
      var vidId = extractYouTubeId(v.videoId || v.url);
      return '<div class="video-card" style="background:#fff; border-radius:12px; overflow:hidden; border:1px solid #cbd5e1; box-shadow:0 4px 10px rgba(0,0,0,0.05);">' +
        '<div style="position:relative; padding-bottom:56.25%; height:0; overflow:hidden; background:#000;">' +
          '<iframe src="https://www.youtube.com/embed/' + vidId + '" style="position:absolute; top:0; left:0; width:100%; height:100%; border:0;" allowfullscreen loading="lazy"></iframe>' +
        '</div>' +
        '<div style="padding:10px 12px;">' +
          '<span style="background:#dbeafe; color:#1e40af; font-size:10.5px; font-weight:800; padding:2px 8px; border-radius:10px;">' + (v.group || "All Classes") + '</span>' +
          '<h4 style="margin:6px 0 0 0; font-size:14px; color:#0f172a;">' + (v.title || "Concept Class") + '</h4>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  async function initSchoolDashboard() {
    renderNoticeBoard();
    renderTeachersDirectory();
    renderStudyVideos();

    // Sync fresh data from Firebase Firestore & re-render immediately
    if (window.SchoolDB && typeof SchoolDB.syncFromCloud === "function") {
      await SchoolDB.syncFromCloud();
      renderNoticeBoard();
      renderTeachersDirectory();
      renderStudyVideos();
    }
  }

  window.addEventListener("DOMContentLoaded", initSchoolDashboard);
})();
