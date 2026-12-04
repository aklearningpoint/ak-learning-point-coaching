// =========================================================================
// ASSENT PUBLIC SCHOOL - 5-TAP SECRET TEACHER CHAT (ADMIN SCHEDULE CONTROLLED)
// File: school/js/secret-teacher-chat.js (Complete Full-File Replaceable Code)
// =========================================================================

(function() {
  var tapCount = 0;
  var lastTapTime = 0;
  var activeTeacherName = "";
  var unsubscribeChat = null;

  function isWithinAdminSchedule(cfg) {
    if (!cfg) return { allowed: true };
    if (cfg.enabled === false) {
      return {
        allowed: false,
        msg: cfg.lockNote || "Secret Teacher Chat abhi Admin dwara closed rakha gaya hai."
      };
    }

    var now = new Date();
    var curMins = now.getHours() * 60 + now.getMinutes();

    var sParts = String(cfg.startTime || "08:00").split(":");
    var eParts = String(cfg.endTime || "21:00").split(":");
    var startMins = (parseInt(sParts[0], 10) || 0) * 60 + (parseInt(sParts[1], 10) || 0);
    var endMins = (parseInt(eParts[0], 10) || 23) * 60 + (parseInt(eParts[1], 10) || 59);

    if (curMins < startMins || curMins > endMins) {
      return {
        allowed: false,
        msg: (cfg.lockNote || "Secret Teacher Chat abhi band hai.") + "\n(Active Timing: " + (cfg.startTime || "08:00") + " se " + (cfg.endTime || "21:00") + " tak)"
      };
    }
    return { allowed: true };
  }

  async function checkChatScheduleCloud() {
    var cfg = null;
    try {
      cfg = JSON.parse(localStorage.getItem("aps_secret_chat_schedule") || "null");
    } catch (e) {}

    if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
      try {
        var doc = await SchoolDB.getFirestore().collection("school_config").doc("secret_chat_schedule").get();
        if (doc.exists) {
          cfg = doc.data();
          localStorage.setItem("aps_secret_chat_schedule", JSON.stringify(cfg));
        }
      } catch (e) {}
    }
    return isWithinAdminSchedule(cfg);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMsgTime(ts) {
    if (!ts) return "";
    var d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function openSecretChatModal(teacherName) {
    activeTeacherName = teacherName || "Faculty";
    var existing = document.getElementById("apsSecretChatOverlay");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.id = "apsSecretChatOverlay";
    overlay.style.cssText = "position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15,23,42,0.86); z-index:99999; display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; font-family:'Segoe UI', sans-serif; backdrop-filter:blur(3px);";

    overlay.innerHTML =
      '<div style="background:#ffffff; width:100%; max-width:440px; height:84vh; border-radius:16px; display:flex; flex-direction:column; overflow:hidden; box-shadow:0 12px 32px rgba(0,0,0,0.38);">' +
        '<div style="background:linear-gradient(135deg, #0f172a, #1e3a8a); color:#ffffff; padding:12px 16px; display:flex; justify-content:space-between; align-items:center;">' +
          '<div>' +
            '<div style="font-weight:800; font-size:15px;"><i class="fa fa-lock" style="color:#fbbf24;"></i> Staff Private Discussion</div>' +
            '<small style="color:#93c5fd;">Active Identity: ' + escapeHtml(activeTeacherName) + '</small>' +
          '</div>' +
          '<button type="button" id="btnLockCloseSecretChat" style="background:#dc2626; color:#ffffff; border:none; padding:7px 12px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer;"><i class="fa fa-lock"></i> Lock & Exit</button>' +
        '</div>' +

        '<div id="secretChatMessagesBox" style="flex:1; overflow-y:auto; padding:12px; background:#f8fafc; display:flex; flex-direction:column; gap:8px;">' +
          '<div style="text-align:center; color:#64748b; font-size:12px; margin-top:20px;">Connecting to staff discussion room...</div>' +
        '</div>' +

        '<form id="secretChatSendForm" style="display:flex; gap:8px; padding:10px; background:#ffffff; border-top:1px solid #cbd5e1;">' +
          '<input type="text" id="secretChatInput" placeholder="Write message to staff..." required autocomplete="off" style="flex:1; padding:10px 12px; border-radius:8px; border:1.5px solid #94a3b8; font-size:13.5px; outline:none;">' +
          '<button type="submit" style="background:#1e3a8a; color:#ffffff; border:none; padding:0 16px; border-radius:8px; font-weight:700; cursor:pointer;"><i class="fa fa-paper-plane"></i></button>' +
        '</form>' +
      '</div>';

    document.body.appendChild(overlay);

    document.getElementById("btnLockCloseSecretChat").onclick = function() {
      if (unsubscribeChat) {
        unsubscribeChat();
        unsubscribeChat = null;
      }
      overlay.remove();
    };

    document.getElementById("secretChatSendForm").onsubmit = async function(e) {
      e.preventDefault();
      var inp = document.getElementById("secretChatInput");
      var txt = inp.value.trim();
      if (!txt) return;
      inp.value = "";

      if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
        try {
          await SchoolDB.getFirestore().collection("school_chat_messages").add({
            channelId: "aps_staff_secret_room",
            sender: activeTeacherName,
            text: txt,
            createdAt: Date.now()
          });
        } catch (err) {
          alert("Message send error: " + err.message);
        }
      }
    };

    if (window.SchoolDB && typeof SchoolDB.listenToChat === "function") {
      unsubscribeChat = SchoolDB.listenToChat("aps_staff_secret_room", function(msgs) {
        var box = document.getElementById("secretChatMessagesBox");
        if (!box) return;
        if (!msgs || msgs.length === 0) {
          box.innerHTML = '<div style="text-align:center; color:#64748b; font-size:12px; margin-top:20px;">No messages yet. Start discussion!</div>';
          return;
        }
        box.innerHTML = msgs.map(function(m) {
          var isMe = (m.sender === activeTeacherName);
          return '<div style="align-self:' + (isMe ? 'flex-end' : 'flex-start') + '; max-width:82%; background:' + (isMe ? '#1e3a8a' : '#ffffff') + '; color:' + (isMe ? '#ffffff' : '#0f172a') + '; padding:8px 12px; border-radius:12px; border:1px solid ' + (isMe ? '#1e3a8a' : '#cbd5e1') + '; font-size:13px; box-shadow:0 1px 3px rgba(0,0,0,0.06);">' +
            '<div style="display:flex; justify-content:space-between; gap:10px; font-size:10px; font-weight:800; opacity:0.82; margin-bottom:3px;">' +
              '<span>' + escapeHtml(m.sender) + '</span>' +
              '<span>' + formatMsgTime(m.createdAt) + '</span>' +
            '</div>' +
            '<div style="line-height:1.35; word-break:break-word;">' + escapeHtml(m.text) + '</div>' +
          '</div>';
        }).join("");
        box.scrollTop = box.scrollHeight;
      });
    }
  }

  // 5-Tap Listener on Any Faculty Card or Leadership Pill
  document.addEventListener("click", async function(e) {
    var target = e.target && e.target.closest ? e.target.closest("[data-teacher-name]") : null;
    if (!target) return;

    var now = Date.now();
    if (now - lastTapTime > 1300) {
      tapCount = 0;
    }
    tapCount++;
    lastTapTime = now;

    if (tapCount >= 5) {
      tapCount = 0;
      var tName = target.getAttribute("data-teacher-name") || "Teacher";
      var check = await checkChatScheduleCloud();
      if (!check.allowed) {
        alert("🔒 " + check.msg);
        return;
      }
      openSecretChatModal(tName);
    }
  });
})();
