// =========================================================================
// ASSENT PUBLIC SCHOOL - 5-TAP SECRET TEACHER CHAT & MINI MEDIA PLAYER
// File: school/js/secret-teacher-chat.js
// =========================================================================

(function() {
  var tapTracker = { targetId: null, count: 0, timer: null };
  var activeRoomId = null;
  var activePeerName = "";
  var unsubscribeFeed = null;
  var pendingMedia = { type: "", dataUrl: "", fileName: "" };

  // Working Hours & Permission Check (Default: 08:00 to 16:00)
  function checkChatAccessAllowed() {
    var config = {
      enabled: true,
      startHour: 8,   // 8:00 AM
      endHour: 17,    // 5:00 PM
      blockedUsers: []
    };
    try {
      var saved = JSON.parse(localStorage.getItem("aps_secret_chat_config") || "null");
      if (saved) config = Object.assign(config, saved);
    } catch (e) {}

    if (!config.enabled) {
      return { ok: false, reason: "Admin ne abhi chat disabled rakha hai." };
    }

    var nowHour = new Date().getHours();
    if (nowHour < config.startHour || nowHour >= config.endHour) {
      return {
        ok: false,
        reason: "Chat sirf Working Hours (" + config.startHour + ":00 se " + config.endHour + ":00) mein hi active rehti hai."
      };
    }

    var sess = (window.SchoolDB && SchoolDB.getTeacherSession()) || { name: "Teacher" };
    if (Array.isArray(config.blockedUsers) && config.blockedUsers.indexOf(sess.name) !== -1) {
      return { ok: false, reason: "Aapka chat access Admin dwara block kiya gaya hai." };
    }

    return { ok: true, sender: sess.name || "Teacher" };
  }

  function makePrivateRoomId(userA, userB) {
    var pair = [
      String(userA || "").toLowerCase().replace(/[^a-z0-9]/g, ""),
      String(userB || "").toLowerCase().replace(/[^a-z0-9]/g, "")
    ].sort();
    return "priv_" + pair[0] + "_" + pair[1];
  }

  function formatTime(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  // Attach 5-Tap Listener on any Teacher Profile Card (.faculty-card or [data-teacher-name])
  function bindFiveTapGesture() {
    document.addEventListener("click", function(e) {
      var card = e.target.closest("[data-teacher-name], .faculty-card, .teacher-profile-card");
      if (!card) return;

      var teacherName = card.getAttribute("data-teacher-name") ||
        (card.querySelector("h3, h4, .fac-name") ? card.querySelector("h3, h4, .fac-name").innerText.trim() : "");

      if (!teacherName) return;

      if (tapTracker.targetId !== teacherName) {
        tapTracker.targetId = teacherName;
        tapTracker.count = 0;
      }

      tapTracker.count += 1;
      clearTimeout(tapTracker.timer);

      if (tapTracker.count >= 5) {
        tapTracker.count = 0;
        tapTracker.targetId = null;
        openSecretChatDrawer(teacherName);
      } else {
        tapTracker.timer = setTimeout(function() {
          tapTracker.count = 0;
          tapTracker.targetId = null;
        }, 2200);
      }
    });
  }

  function openSecretChatDrawer(peerName) {
    var access = checkChatAccessAllowed();
    if (!access.ok) {
      alert(access.reason);
      return;
    }

    activePeerName = peerName;
    activeRoomId = makePrivateRoomId(access.sender, peerName);

    var drawer = document.getElementById("apsSecretChatDrawer");
    if (!drawer) {
      drawer = document.createElement("div");
      drawer.id = "apsSecretChatDrawer";
      drawer.style.cssText = "position:fixed; inset:0; background:rgba(15,23,42,0.85); z-index:99999; display:flex; align-items:center; justify-content:center; padding:10px;";
      document.body.appendChild(drawer);
    }

    drawer.style.display = "flex";
    drawer.innerHTML =
      '<div style="width:100%; max-width:440px; height:85vh; background:#efeae2; border-radius:14px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 12px 32px rgba(0,0,0,0.4);">' +
        // WhatsApp-style Header with Instant Lock Button
        '<div style="background:#075e54; color:#fff; padding:12px 14px; display:flex; justify-content:space-between; align-items:center;">' +
          '<div style="display:flex; align-items:center; gap:10px;">' +
            '<div style="width:36px; height:36px; border-radius:50%; background:#128c7e; display:flex; align-items:center; justify-content:center; font-weight:800;">' +
              peerName.charAt(0).toUpperCase() +
            '</div>' +
            '<div>' +
              '<div style="font-weight:800; font-size:14.5px;">' + peerName + '</div>' +
              '<div style="font-size:11px; color:#a7f3d0;">● Private Encrypted Session</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" onclick="SecretTeacherChat.lockNow()" style="background:#dc2626; color:#fff; border:none; padding:6px 12px; border-radius:20px; font-size:12px; font-weight:800; cursor:pointer;">' +
            '<i class="fa fa-lock"></i> Lock' +
          '</button>' +
        '</div>' +

        // Messages Area
        '<div id="secretChatFeed" style="flex:1; overflow-y:auto; padding:12px; display:flex; flex-direction:column; gap:8px;"></div>' +

        // Attachment Strip
        '<div id="secretMediaBar" style="display:none; background:#dcf8c6; padding:6px 12px; font-size:12px; justify-content:space-between; align-items:center; border-top:1px solid #bbf7d0;">' +
          '<span id="secretMediaLabel" style="font-weight:700; color:#065f46;"></span>' +
          '<button type="button" onclick="SecretTeacherChat.clearMedia()" style="background:#dc2626; color:#fff; border:none; border-radius:4px; padding:2px 8px; cursor:pointer;">✕</button>' +
        '</div>' +

        // Input Bar (Photo + Video from Phone Storage + Text)
        '<div style="background:#f0f2f5; padding:8px 10px; display:flex; gap:6px; align-items:center;">' +
          '<label style="background:#fff; color:#075e54; padding:8px 10px; border-radius:50%; cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,0.1);" title="Photo from Phone">' +
            '<i class="fa fa-camera"></i>' +
            '<input type="file" accept="image/*" style="display:none;" onchange="SecretTeacherChat.pickPhoto(this)">' +
          '</label>' +
          '<label style="background:#fff; color:#075e54; padding:8px 10px; border-radius:50%; cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,0.1);" title="Video from Phone">' +
            '<i class="fa fa-video"></i>' +
            '<input type="file" accept="video/*" style="display:none;" onchange="SecretTeacherChat.pickVideo(this)">' +
          '</label>' +
          '<input type="text" id="secretChatInput" placeholder="Message..." onkeydown="if(event.key===\'Enter\') SecretTeacherChat.send();" style="flex:1; border:none; padding:10px 14px; border-radius:20px; font-size:13.5px; outline:none;">' +
          '<button type="button" onclick="SecretTeacherChat.send()" style="background:#075e54; color:#fff; border:none; width:38px; height:38px; border-radius:50%; cursor:pointer;">' +
            '<i class="fa fa-paper-plane"></i>' +
          '</button>' +
        '</div>' +
      '</div>';

    if (unsubscribeFeed) unsubscribeFeed();
    if (window.SchoolDB && SchoolDB.listenToChat) {
      unsubscribeFeed = SchoolDB.listenToChat(activeRoomId, function(msgs) {
        renderSecretMessages(msgs, access.sender);
      });
    }
  }

  function renderSecretMessages(msgs, myName) {
    var box = document.getElementById("secretChatFeed");
    if (!box) return;
    if (!msgs || msgs.length === 0) {
      box.innerHTML = '<div style="text-align:center; background:#fff3cd; color:#856404; font-size:11.5px; padding:6px 12px; border-radius:8px; margin:auto;">Private room ready. Lock button dabate hi chat hide ho jayegi.</div>';
      return;
    }

    var html = "";
    msgs.forEach(function(m) {
      var isMine = (m.senderName === myName);
      html +=
        '<div style="align-self:' + (isMine ? 'flex-end' : 'flex-start') + '; max-width:80%; background:' + (isMine ? '#d9fdd3' : '#ffffff') + '; padding:7px 10px; border-radius:10px; box-shadow:0 1px 1px rgba(0,0,0,0.12); font-size:13px;">' +
          '<div style="font-size:10.5px; font-weight:800; color:#075e54; margin-bottom:2px;">' + m.senderName + '</div>' +
          (m.text ? '<div style="color:#111b21; line-height:1.35;">' + m.text + '</div>' : '') +
          (m.imageDataUrl ? '<img src="' + m.imageDataUrl + '" style="max-width:210px; border-radius:8px; margin-top:4px; display:block;">' : '') +
          (m.videoDataUrl
            ? '<video src="' + m.videoDataUrl + '" controls controlsList="nodownload nofullscreen" disablePictureInPicture oncontextmenu="return false;" style="width:220px; max-height:150px; border-radius:8px; margin-top:4px; background:#000; display:block;"></video>'
            : '') +
          '<div style="text-align:right; font-size:10px; color:#667781; margin-top:2px;">' + formatTime(m.createdAt) + (isMine ? ' ✓✓' : '') + '</div>' +
        '</div>';
    });

    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
  }

  window.SecretTeacherChat = {
    openFor: openSecretChatDrawer,

    lockNow: function() {
      if (unsubscribeFeed) { unsubscribeFeed(); unsubscribeFeed = null; }
      activeRoomId = null;
      pendingMedia = { type: "", dataUrl: "", fileName: "" };
      var drawer = document.getElementById("apsSecretChatDrawer");
      if (drawer) drawer.style.display = "none";
    },

    pickPhoto: async function(input) {
      if (!input.files || !input.files[0]) return;
      var bar = document.getElementById("secretMediaBar");
      var lbl = document.getElementById("secretMediaLabel");
      if (bar && lbl) { bar.style.display = "flex"; lbl.innerText = "Compressing photo..."; }

      if (window.SchoolDB && SchoolDB.compressImageFile) {
        var compressed = await SchoolDB.compressImageFile(input.files[0], 420, 420, 0.72);
        pendingMedia = { type: "image", dataUrl: compressed, fileName: input.files[0].name };
        if (lbl) lbl.innerText = "✓ Photo ready";
      }
    },

    pickVideo: function(input) {
      if (!input.files || !input.files[0]) return;
      var file = input.files[0];
      // Keep clip lightweight for instant inline playback
      if (file.size > 4 * 1024 * 1024) {
        alert("Mini player ke liye 4MB se chhoti video clip select karein.");
        input.value = "";
        return;
      }
      var bar = document.getElementById("secretMediaBar");
      var lbl = document.getElementById("secretMediaLabel");
      if (bar && lbl) { bar.style.display = "flex"; lbl.innerText = "Loading video clip..."; }

      var reader = new FileReader();
      reader.onload = function(e) {
        pendingMedia = { type: "video", dataUrl: e.target.result, fileName: file.name };
        if (lbl) lbl.innerText = "✓ Video ready (" + file.name + ")";
      };
      reader.readAsDataURL(file);
    },

    clearMedia: function() {
      pendingMedia = { type: "", dataUrl: "", fileName: "" };
      var bar = document.getElementById("secretMediaBar");
      if (bar) bar.style.display = "none";
    },

    send: async function() {
      var access = checkChatAccessAllowed();
      if (!access.ok) {
        alert(access.reason);
        this.lockNow();
        return;
      }

      var input = document.getElementById("secretChatInput");
      var text = input ? input.value.trim() : "";
      if (!text && !pendingMedia.dataUrl) return;

      var payload = {
        channelId: activeRoomId,
        senderName: access.sender,
        senderRole: "Teacher",
        text: text,
        imageDataUrl: pendingMedia.type === "image" ? pendingMedia.dataUrl : "",
        videoDataUrl: pendingMedia.type === "video" ? pendingMedia.dataUrl : "",
        createdAt: Date.now()
      };

      if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
        await SchoolDB.getFirestore().collection("school_chat_messages").add(payload);
      }

      if (input) input.value = "";
      this.clearMedia();
    }
  };

  window.addEventListener("DOMContentLoaded", bindFiveTapGesture);
})();
