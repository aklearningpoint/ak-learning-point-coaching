// =========================================================================
// MODULE: Weekend Paid Live Classes & Password-Locked Video Locker
// File: js/admin/weekend-classes.js
// =========================================================================

var weekendRequestsCache = [];
var lockedClassesCache = [];

function extractYouTubeVideoId(url) {
  if (!url) return "";
  var regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  var match = url.match(regExp);
  return match ? match[1] : url.trim();
}

async function openAdminWeekendClassesView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  container.innerHTML = buildSubViewTopBar("Weekend Live Classes & Video Locker", currentAdminBottomTab) +
    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px; margin-bottom:14px;">' +
      '<h3 style="margin:0 0 8px 0; font-size:1rem; color:#0f172a;"><i class="fas fa-lock" style="color:#7c3aed;"></i> Assign Password-Protected Video Class</h3>' +
      '<p style="margin:0 0 12px 0; font-size:0.78rem; color:#64748b;">Upload your class video as <strong>Unlisted</strong> on YouTube, then assign the link and a secret password to a specific student Gmail ID.</p>' +
      '<input type="hidden" id="wkAssignRequestId" value="">' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Student Gmail ID *</label><input type="email" id="wkTargetEmail" placeholder="student@gmail.com" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Student Name</label><input type="text" id="wkTargetName" placeholder="e.g. Rahul Kumar" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Subject & Chapter Title *</label><input type="text" id="wkClassTitle" placeholder="e.g. Class 10 Science - Chapter 1" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Access Password *</label><input type="text" id="wkClassPassword" placeholder="e.g. AK2026" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; font-weight:800; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div class="form-group" style="margin-bottom:12px;">' +
        '<label style="font-size:0.78rem; font-weight:700;">Unlisted YouTube Video URL or ID *</label>' +
        '<input type="text" id="wkYoutubeUrl" placeholder="https://youtu.be/..." style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;">' +
      '</div>' +

      '<button type="button" onclick="saveAssignedLockedClass()" class="btn-primary" style="background:#7c3aed;">' +
        '<i class="fas fa-key"></i> Unlock & Assign Video to Student' +
      '</button>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px; margin-bottom:14px;">' +
      '<h3 style="margin:0 0 10px 0; font-size:0.98rem; color:#0f172a;"><i class="fas fa-inbox" style="color:#d97706;"></i> Student Weekend Class Requests</h3>' +
      '<div id="adminWeekendRequestsList"><p style="color:#64748b; font-size:0.82rem;">Loading requests...</p></div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; border-radius:16px; padding:16px;">' +
      '<h3 style="margin:0 0 10px 0; font-size:0.98rem; color:#0f172a;"><i class="fas fa-shield-alt" style="color:#059669;"></i> Active Password-Locked Classes</h3>' +
      '<div id="adminAssignedVideosList"><p style="color:#64748b; font-size:0.82rem;">Loading assigned videos...</p></div>' +
    '</div>';

  await loadAdminWeekendData();
}

async function loadAdminWeekendData() {
  if (typeof db === "undefined" || !db) return;

  try {
    var reqSnap = await db.collection("weekend_class_requests").orderBy("createdAt", "desc").get();
    weekendRequestsCache = [];
    reqSnap.forEach(function(doc) {
      var d = doc.data();
      d.id = doc.id;
      weekendRequestsCache.push(d);
    });
  } catch (e) {
    weekendRequestsCache = [];
  }

  var reqBox = document.getElementById("adminWeekendRequestsList");
  if (reqBox) {
    if (weekendRequestsCache.length === 0) {
      reqBox.innerHTML = '<p style="color:#64748b; font-size:0.82rem; margin:0;">No weekend class requests submitted yet.</p>';
    } else {
      reqBox.innerHTML = weekendRequestsCache.map(function(r) {
        var isDone = r.status === "ASSIGNED";
        return '<div style="border:1px solid #e2e8f0; border-left:4px solid ' + (isDone ? "#16a34a" : "#7c3aed") + '; border-radius:10px; padding:10px; margin-bottom:10px; background:#f8fafc;">' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
            '<div>' +
              '<strong style="color:#0f172a; font-size:0.9rem;">' + (r.subject || "Subject") + ' — ' + (r.chapter || "Chapter") + '</strong>' +
              '<div style="font-size:0.76rem; color:#475569; margin-top:2px;">Student: ' + (r.studentName || "Student") + ' (' + (r.studentEmail || "") + ')</div>' +
              (r.mobile ? '<div style="font-size:0.75rem; color:#0284c7;">Mobile: ' + r.mobile + '</div>' : '') +
              (r.notes ? '<div style="font-size:0.76rem; color:#334155; margin-top:4px;">Note: ' + r.notes + '</div>' : '') +
            '</div>' +
            '<span style="background:' + (isDone ? "#dcfce7" : "#fef3c7") + '; color:' + (isDone ? "#15803d" : "#b45309") + '; font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:10px;">' + (r.status || "PENDING") + '</span>' +
          '</div>' +
          (r.chapterPhoto ? '<div style="margin-top:8px;"><img src="' + r.chapterPhoto + '" onclick="window.open(this.src)" style="max-height:110px; border-radius:8px; border:1px solid #cbd5e1; cursor:pointer;" title="Click to view full chapter image"></div>' : '') +
          '<div style="display:flex; gap:8px; margin-top:8px;">' +
            '<button type="button" onclick="prefillWeekendAssignForm(\'' + r.id + '\')" style="background:#7c3aed; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;"><i class="fas fa-reply"></i> Assign Video & Password</button>' +
            '<button type="button" onclick="deleteWeekendRequest(\'' + r.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 9px; border-radius:6px; font-size:0.75rem; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
          '</div>' +
        '</div>';
      }).join("");
    }
  }

  try {
    var vidSnap = await db.collection("locked_video_classes").orderBy("createdAt", "desc").get();
    lockedClassesCache = [];
    vidSnap.forEach(function(doc) {
      var v = doc.data();
      v.id = doc.id;
      lockedClassesCache.push(v);
    });
  } catch (e) {
    lockedClassesCache = [];
  }

  var vidBox = document.getElementById("adminAssignedVideosList");
  if (vidBox) {
    if (lockedClassesCache.length === 0) {
      vidBox.innerHTML = '<p style="color:#64748b; font-size:0.82rem; margin:0;">No locked video classes assigned yet.</p>';
    } else {
      vidBox.innerHTML = lockedClassesCache.map(function(v) {
        return '<div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px; margin-bottom:8px; background:white; display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
          '<div>' +
            '<strong style="color:#0f172a; font-size:0.88rem;">' + v.title + '</strong>' +
            '<div style="font-size:0.75rem; color:#475569;">Assigned to: <strong>' + v.studentEmail + '</strong></div>' +
            '<div style="font-size:0.75rem; color:#059669; font-weight:700;">Password: <code>' + v.password + '</code> • Video ID: ' + v.youtubeId + '</div>' +
          '</div>' +
          '<button type="button" onclick="deleteAssignedLockedClass(\'' + v.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 9px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
        '</div>';
      }).join("");
    }
  }
}

function prefillWeekendAssignForm(reqId) {
  var req = weekendRequestsCache.find(function(x) { return x.id === reqId; });
  if (!req) return;
  document.getElementById("wkAssignRequestId").value = req.id;
  document.getElementById("wkTargetEmail").value = req.studentEmail || "";
  document.getElementById("wkTargetName").value = req.studentName || "";
  document.getElementById("wkClassTitle").value = (req.subject ? req.subject + " - " : "") + (req.chapter || "");
  document.getElementById("wkClassPassword").value = "AK" + Math.floor(1000 + Math.random() * 9000);
  document.getElementById("wkYoutubeUrl").focus();
}

async function saveAssignedLockedClass() {
  var reqId = document.getElementById("wkAssignRequestId").value.trim();
  var studentEmail = document.getElementById("wkTargetEmail").value.toLowerCase().trim();
  var studentName = document.getElementById("wkTargetName").value.trim() || "Student";
  var title = document.getElementById("wkClassTitle").value.trim();
  var password = document.getElementById("wkClassPassword").value.trim();
  var rawUrl = document.getElementById("wkYoutubeUrl").value.trim();
  var youtubeId = extractYouTubeVideoId(rawUrl);

  if (!studentEmail || !title || !password || !youtubeId) {
    alert("Please enter the student email, class title, password, and YouTube video link.");
    return;
  }

  var docId = "vid_" + Date.now();
  var record = {
    id: docId,
    studentEmail: studentEmail,
    studentName: studentName,
    title: title,
    password: password,
    youtubeId: youtubeId,
    createdAt: Date.now()
  };

  try {
    if (typeof db !== "undefined" && db) {
      await db.collection("locked_video_classes").doc(docId).set(record);
      if (reqId) {
        await db.collection("weekend_class_requests").doc(reqId).set({ status: "ASSIGNED", assignedVideoId: docId }, { merge: true });
      }
    }
    document.getElementById("wkAssignRequestId").value = "";
    document.getElementById("wkTargetEmail").value = "";
    document.getElementById("wkTargetName").value = "";
    document.getElementById("wkClassTitle").value = "";
    document.getElementById("wkClassPassword").value = "";
    document.getElementById("wkYoutubeUrl").value = "";

    await loadAdminWeekendData();
    refreshAdminLiveKpis();
    alert("Private video class assigned to " + studentEmail + " with password: " + password);
  } catch (e) {
    alert("Failed to assign video class: " + e.message);
  }
}

async function deleteWeekendRequest(reqId) {
  if (!confirm("Delete this weekend class request?")) return;
  if (typeof db !== "undefined" && db) {
    await db.collection("weekend_class_requests").doc(reqId).delete();
  }
  await loadAdminWeekendData();
  refreshAdminLiveKpis();
}

async function deleteAssignedLockedClass(vidId) {
  if (!confirm("Revoke access and delete this locked video class?")) return;
  if (typeof db !== "undefined" && db) {
    await db.collection("locked_video_classes").doc(vidId).delete();
  }
  await loadAdminWeekendData();
}
