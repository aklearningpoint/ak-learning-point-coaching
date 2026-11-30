// ==========================================
// AK LEARNING POINT - FIRESTORE & NATIVE PHONE NOTIFICATION ENGINE
// ==========================================

// 1. Request Permission & Start Real-Time Firestore Listener for Phone Alerts
function initNativePhoneNotifications() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(function() {});
  }

  if (typeof db === "undefined" || !db) return;

  // Listen to latest notices in real-time
  db.collection("notifications")
    .orderBy("timestamp", "desc")
    .limit(5)
    .onSnapshot(function(snapshot) {
      var lastSeenId = localStorage.getItem("ak_last_seen_notif_id") || "";
      var latestDoc = null;

      snapshot.forEach(function(doc) {
        var data = doc.data();
        if (!latestDoc && data && data.type !== "lead") {
          latestDoc = data;
        }
      });

      if (!latestDoc || !latestDoc.id) return;

      // First load: store latest ID silently so old notices don't spam on app open
      if (!lastSeenId) {
        localStorage.setItem("ak_last_seen_notif_id", latestDoc.id);
        return;
      }

      // New notice arrived in Firestore!
      if (latestDoc.id !== lastSeenId) {
        localStorage.setItem("ak_last_seen_notif_id", latestDoc.id);

        // Class filter check if student profile is active
        var activeClass = (typeof AuthManager !== "undefined" && AuthManager.activeProfile)
          ? String(AuthManager.activeProfile.className || "").trim()
          : "";
        var target = String(latestDoc.targetClass || "All Classes").trim();

        if (target === "All Classes" || !activeClass || target.toLowerCase() === activeClass.toLowerCase()) {
          triggerDeviceSystemNotification(latestDoc);
        }
      }
    }, function(err) {
      console.warn("Notification listener note:", err);
    });
}

// 2. Display Professional Android / Chrome System Notification
async function triggerDeviceSystemNotification(notice) {
  var title = "📢 " + (notice.title || "AK Learning Point Update");
  var options = {
    body: (notice.targetClass && notice.targetClass !== "All Classes" ? "[" + notice.targetClass + "] " : "") + (notice.message || ""),
    icon: "./assets/icon-192.png",
    badge: "./assets/icon-192.png",
    vibrate: [200, 100, 200],
    tag: notice.id || "ak_notice",
    renotify: true,
    data: { url: "./index.html" }
  };

  try {
    if ("Notification" in window && Notification.permission === "granted") {
      if ("serviceWorker" in navigator) {
        var reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return;
        }
      }
      new Notification(title, options);
    }
  } catch (e) {
    console.warn("System notification display note:", e);
  }
}

// Auto-initialize listener once Firebase is ready
window.addEventListener("load", function() {
  setTimeout(initNativePhoneNotifications, 1500);
});

// 3. Teacher / Faculty Notice Modal
function openTeacherNotificationModal() {
  if (typeof updateTeacherTabAppearance === "function") {
    updateTeacherTabAppearance('notice');
  }

  var modalHtml = '<div class="modal-overlay" style="display:flex; z-index:3600;" id="teacherNoticeModal">' +
    '<div class="modal-card" style="max-width:580px; width:92%; max-height:90vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:var(--primary-navy, #0f172a);"><i class="fas fa-bullhorn" style="color:#eab308;"></i> Post Class Notification</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'teacherNoticeModal\').remove(); if(typeof updateTeacherTabAppearance===\'function\') updateTeacherTabAppearance(currentTeacherActiveTab);" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +

    '<div style="margin-top:12px; display:flex; flex-direction:column; gap:10px;">' +
    '<div class="form-group">' +
    '<label style="font-size:0.85rem; font-weight:600;">Notice Title / Heading</label>' +
    '<input type="text" id="notifTitle" placeholder="e.g. Science Test Alert / Tomorrow Holiday" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;">' +
    '</div>' +

    '<div class="form-group">' +
    '<label style="font-size:0.85rem; font-weight:600;">Target Audience / Class Filter</label>' +
    '<select id="notifClass" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-weight:600;">' +
    '<option value="All Classes">📢 All Classes (Entire Coaching)</option>' +
    '<option value="Play">Play</option><option value="Nur">Nursery</option><option value="LKG">LKG</option><option value="UKG">UKG</option>' +
    '<option value="Class 1">Class 1</option><option value="Class 2">Class 2</option><option value="Class 3">Class 3</option>' +
    '<option value="Class 4">Class 4</option><option value="Class 5">Class 5</option><option value="Class 6">Class 6</option>' +
    '<option value="Class 7">Class 7</option><option value="Class 8">Class 8</option><option value="Class 9">Class 9</option>' +
    '<option value="Class 10">Class 10</option><option value="Class 11">Class 11</option><option value="Class 12">Class 12</option>' +
    '</select>' +
    '</div>' +

    '<div class="form-group">' +
    '<label style="font-size:0.85rem; font-weight:600;">Detailed Message / Announcement</label>' +
    '<textarea id="notifMessage" rows="5" placeholder="Bacchon ke liye poori jankari yahan likhein..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-family:sans-serif;"></textarea>' +
    '</div>' +

    '<div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;">' +
    '<button class="nav-pill-btn nav-back-btn" onclick="document.getElementById(\'teacherNoticeModal\').remove(); if(typeof updateTeacherTabAppearance===\'function\') updateTeacherTabAppearance(currentTeacherActiveTab);">Cancel</button>' +
    '<button id="btnPublishNotice" class="btn-primary" style="background:#16a34a; width:auto; padding:6px 18px; margin:0;" onclick="saveTeacherNotification()"><i class="fas fa-paper-plane"></i> Publish Notification</button>' +
    '</div>' +
    '</div>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = modalHtml;
  document.body.appendChild(div.firstElementChild);
}

async function saveTeacherNotification() {
  var title = document.getElementById("notifTitle").value.trim();
  var targetClass = document.getElementById("notifClass").value;
  var message = document.getElementById("notifMessage").value.trim();

  if (!title || !message) {
    alert("Title aur Message dono bharna zaroori hai!");
    return;
  }

  var btn = document.getElementById("btnPublishNotice");
  if (btn) {
    btn.disabled = true;
    btn.innerText = "Publishing...";
  }

  var senderEmail = (typeof auth !== "undefined" && auth && auth.currentUser) ? auth.currentUser.email : "Faculty";

  var newNotice = {
    id: "notif_" + Date.now(),
    title: title,
    targetClass: targetClass,
    message: message,
    type: "notice",
    postedBy: senderEmail,
    date: new Date().toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }),
    timestamp: new Date().toISOString()
  };

  // 1. LocalStorage Sync
  var notifications = [];
  try {
    notifications = JSON.parse(localStorage.getItem("ak_notifications") || "[]");
  } catch (e) { notifications = []; }

  notifications.unshift(newNotice);
  localStorage.setItem("ak_notifications", JSON.stringify(notifications));
  localStorage.setItem("ak_last_seen_notif_id", newNotice.id);

  // 2. Direct Firebase Firestore Sync
  if (typeof API !== "undefined" && API.post) {
    await API.post("saveNotification", newNotice);
  }

  // Trigger instant preview notification on sender's device too
  await triggerDeviceSystemNotification(newNotice);

  alert("Notification (" + targetClass + ") Firebase par publish ho gaya aur students ke phone par bhej diya gaya hai!");
  var modal = document.getElementById("teacherNoticeModal");
  if (modal) modal.remove();
  if (typeof updateTeacherTabAppearance === "function") {
    updateTeacherTabAppearance(currentTeacherActiveTab);
  }
}
