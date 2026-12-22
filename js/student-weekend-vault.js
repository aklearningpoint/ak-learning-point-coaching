// =========================================================================
// PART 3: WEEKEND PAID LIVE CLASS & PASSWORD-LOCKED VIDEO VAULT
// File: js/student-weekend-vault.js (Pure English UI - Bug Fixed)
// =========================================================================

function getSafeVaultProfile() {
  try {
    if (typeof getSafeAccountData === "function") {
      return getSafeAccountData("ak_student_profile") || {};
    }
    var raw = localStorage.getItem("ak_student_profile");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function triggerVaultSignIn() {
  if (typeof openBuiltInGmailSignInModal === "function") {
    openBuiltInGmailSignInModal();
  } else if (typeof renderGoogleLoginModal === "function") {
    renderGoogleLoginModal();
  } else {
    alert("Please sign in with Google (Gmail) first.");
  }
}

function extractYouTubeIdForStudent(url) {
  if (!url) return "";
  var regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  var match = url.match(regExp);
  return match ? match[1] : url.trim();
}

function compressStudentChapterImage(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 720, maxH = 960;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = function() { resolve(""); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderWeekendClassRequestModal() {
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.previewStudentProfile || window.currentStudentProfile || getSafeVaultProfile();
  var studentIdentifier = window.isAdminStudentPreview
    ? (prof.email || "demo@aklearningpoint.com")
    : (user ? user.email : (prof.mobile ? prof.mobile + "@mobile.aklp" : ""));

  if (!studentIdentifier && !window.isAdminStudentPreview) {
    triggerVaultSignIn();
    return;
  }

  var existing = document.getElementById("weekendReqModal");
  if (existing) existing.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:10006;" id="weekendReqModal">' +
    '<div class="modal-card" style="max-width:450px; width:92%; max-height:90vh; overflow-y:auto; padding:22px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#4c1d95; font-size:1.12rem;"><i class="fas fa-video" style="color:#7c3aed;"></i> Request Weekend Paid Live Class</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'weekendReqModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Select your subject and upload a photo of the chapter or topic you want taught in the weekend live session. After payment confirmation, the private class will unlock in your profile.</p>' +
    '<form onsubmit="handleWeekendClassRequestSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<div>' +
        '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Subject *</label>' +
        '<select id="wkReqSubject" required style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
          '<option value="Mathematics">Mathematics</option>' +
          '<option value="Science">Science</option>' +
          '<option value="English">English</option>' +
          '<option value="Social Science">Social Science</option>' +
          '<option value="Hindi">Hindi</option>' +
          '<option value="Computer">Computer</option>' +
        '</select>' +
      '</div>' +
      '<div>' +
        '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Class *</label>' +
        '<input type="text" id="wkReqClass" required value="' + (prof.className || "Class 10") + '" style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
      '</div>' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Chapter Name / Topic *</label>' +
      '<input type="text" id="wkReqChapter" required placeholder="e.g. Chapter 4: Quadratic Equations" style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Upload Chapter / Syllabus Photo *</label>' +
      '<input type="file" id="wkReqPhotoFile" accept="image/*" required style="width:100%; padding:7px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px; font-size:0.8rem;">' +
    '</div>' +
    '<div>' +
      '<label style="font-size:0.78rem; font-weight:700; color:#334155;">Specific Questions or Notes (Optional)</label>' +
      '<textarea id="wkReqNotes" rows="2" placeholder="Mention specific exercises or doubts..." style="width:100%; padding:9px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;"></textarea>' +
    '</div>' +
    '<button type="submit" id="btnSubmitWeekendReq" style="margin-top:6px; background:#7c3aed; color:white; border:none; padding:12px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer;">' +
      '<i class="fas fa-paper-plane"></i> Submit Weekend Class Request' +
    '</button>' +
    '</form></div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleWeekendClassRequestSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Submitting requests is disabled during preview.");
    return;
  }

  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.currentStudentProfile || getSafeVaultProfile();
  var studentEmail = user ? user.email.toLowerCase() : (prof.mobile ? prof.mobile + "@mobile.aklp" : "");

  var fileInput = document.getElementById("wkReqPhotoFile");
  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    alert("Please select a chapter photo to upload.");
    return;
  }

  if (typeof db === "undefined" || !db) {
    alert("Cloud database is not connected yet. Please wait a moment and try again.");
    return;
  }

  var btn = document.getElementById("btnSubmitWeekendReq");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading & Submitting...'; }

  try {
    var compressedPhoto = await compressStudentChapterImage(fileInput.files[0]);
    var reqId = "wk_" + Date.now();
    var payload = {
      id: reqId,
      studentEmail: studentEmail,
      studentName: prof.name || (user ? user.displayName : "Student"),
      mobile: prof.mobile || "",
      className: document.getElementById("wkReqClass").value.trim(),
      subject: document.getElementById("wkReqSubject").value,
      chapter: document.getElementById("wkReqChapter").value.trim(),
      notes: document.getElementById("wkReqNotes").value.trim(),
      chapterPhoto: compressedPhoto,
      status: "PENDING",
      createdAt: Date.now()
    };

    await db.collection("weekend_class_requests").doc(reqId).set(payload);

    var modal = document.getElementById("weekendReqModal");
    if (modal) modal.remove();

    alert("Request submitted successfully! Once payment is verified, your private class will appear under 'My Locked Classes'.");
  } catch (err) {
    alert("Error submitting request: " + err.message);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Weekend Class Request'; }
  }
}

async function renderMyLockedClassesModal() {
  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  var prof = window.previewStudentProfile || window.currentStudentProfile || getSafeVaultProfile();
  var targetEmail = window.isAdminStudentPreview
    ? String(prof.email || "").toLowerCase().trim()
    : (user ? String(user.email || "").toLowerCase().trim() : (prof.mobile ? prof.mobile + "@mobile.aklp" : ""));

  if (!targetEmail && !window.isAdminStudentPreview) {
    triggerVaultSignIn();
    return;
  }

  var existing = document.getElementById("lockedClassesModal");
  if (existing) existing.remove();

  var myVideos = [];
  if (typeof db !== "undefined" && db && targetEmail) {
    try {
      var snap = await db.collection("locked_video_classes").where("studentEmail", "==", targetEmail).get();
      snap.forEach(function(doc) {
        var d = doc.data();
        d.id = doc.id;
        myVideos.push(d);
      });
    } catch (e) {}
  }

  window.currentStudentLockedVideos = myVideos;

  var listHtml = myVideos.length === 0
    ? '<div style="text-align:center; padding:24px 12px; color:#64748b;">' +
        '<i class="fas fa-lock fa-2x" style="color:#cbd5e1; margin-bottom:8px;"></i>' +
        '<p style="margin:0 0 10px 0; font-size:0.86rem;">No private video classes have been assigned to <strong>' + targetEmail + '</strong> yet.</p>' +
        '<button onclick="document.getElementById(\'lockedClassesModal\').remove(); renderWeekendClassRequestModal();" style="background:#7c3aed; color:white; border:none; padding:9px 14px; border-radius:8px; font-weight:700; font-size:0.8rem; cursor:pointer;">Request a Weekend Live Class</button>' +
      '</div>'
    : myVideos.map(function(v, idx) {
        return '<div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-left:4px solid #d97706; border-radius:12px; padding:12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
          '<div>' +
            '<div style="font-weight:800; color:#0f172a; font-size:0.92rem;">' + v.title + '</div>' +
            '<small style="color:#64748b;">Exclusive Private Access • Password Required</small>' +
          '</div>' +
          '<button onclick="unlockAndPlayPrivateVideo(' + idx + ')" style="background:#0f172a; color:#fbbf24; border:none; padding:8px 13px; border-radius:8px; font-weight:800; font-size:0.78rem; cursor:pointer; white-space:nowrap;">' +
            '<i class="fas fa-key"></i> Unlock & Watch' +
          '</button>' +
        '</div>';
      }).join("");

  var html = '<div class="modal-overlay" style="display:flex; z-index:10006;" id="lockedClassesModal">' +
    '<div class="modal-card" style="max-width:560px; width:94%; max-height:90vh; overflow-y:auto; padding:20px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
    '<h3 style="margin:0; color:#0f172a; font-size:1.12rem;"><i class="fas fa-lock" style="color:#d97706;"></i> My Locked Video Classes</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'lockedClassesModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div id="privateVideoPlayerHost" style="margin-bottom:12px;"></div>' +
    listHtml +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

function unlockAndPlayPrivateVideo(idx) {
  var videos = window.currentStudentLockedVideos || [];
  var item = videos[idx];
  if (!item) return;

  if (typeof openPasswordModal === "function") {
    openPasswordModal("Unlock Private Video", "Enter the access password shared by your teacher for: " + item.title, function(enteredPass) {
      if (String(enteredPass).trim() === String(item.password).trim()) {
        mountProtectedYouTubePlayer(item);
        return true;
      }
      return false;
    });
  }
}

function mountProtectedYouTubePlayer(item) {
  var host = document.getElementById("privateVideoPlayerHost");
  if (!host) return;
  var vidId = extractYouTubeIdForStudent(item.youtubeId);
  var watermarkText = (item.studentName || "Student") + " • " + (item.studentEmail || "");

  host.innerHTML = '<div oncontextmenu="return false;" style="background:#0f172a; border-radius:14px; overflow:hidden; border:2px solid #fbbf24; position:relative;">' +
    '<div style="padding:8px 12px; background:#1e293b; color:#fbbf24; font-size:0.82rem; font-weight:800; display:flex; justify-content:space-between; align-items:center;">' +
      '<span><i class="fas fa-unlock-alt"></i> ' + item.title + '</span>' +
      '<span style="font-size:0.68rem; color:#94a3b8;">Protected Stream</span>' +
    '</div>' +
    '<div style="position:relative; width:100%; padding-top:56.25%; background:#000;">' +
      '<iframe src="https://www.youtube-nocookie.com/embed/' + vidId + '?rel=0&modestbranding=1&iv_load_policy=3" style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>' +
      '<div style="position:absolute; top:10px; right:10px; background:rgba(15,23,42,0.72); color:rgba(255,255,255,0.75); padding:3px 8px; border-radius:6px; font-size:0.68rem; font-weight:700; pointer-events:none; user-select:none;">' + watermarkText + '</div>' +
    '</div>' +
  '</div>';
}
