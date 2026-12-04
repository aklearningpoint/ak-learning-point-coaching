// =========================================================================
// STUDENT PORTAL ENGINE - ASSENT PUBLIC SCHOOL
// File: school/js/student-portal.js (Official A.P.S. Logo + Watermark + Live Admit Card)
// =========================================================================

var currentStudent = null;
var cameraStream = null;
var SCHOOL_LOGO_SRC = "assets/aps-logo.jpg";

function normalizeCls(c) {
  return String(c || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function compareClasses(a, b) {
  var k1 = normalizeCls(a);
  var k2 = normalizeCls(b);
  if (!k1 || !k2) return false;
  if (k1 === k2 || k1 === ("class" + k2) || ("class" + k1) === k2) return true;
  if ((k1.includes("nur") || k1.includes("play")) && (k2.includes("nur") || k2.includes("play"))) return true;
  return false;
}

function isPrePrimaryClass(cls) {
  var k = normalizeCls(cls);
  return (k.includes("nur") || k.includes("play") || k === "lkg" || k === "ukg");
}

function formatDDMMYYYY(isoDate) {
  if (!isoDate) return "";
  var parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

function getDayNameFromISO(isoDate) {
  var days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  if (!isoDate) return "";
  var parts = String(isoDate).split("-");
  if (parts.length !== 3) return "";
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return days[d.getDay()] || "";
}

function setAuthOverlayVisible(visible) {
  var overlay = document.getElementById("studentAuthOverlay");
  if (!overlay) return;
  if (visible) {
    overlay.classList.remove("hidden-gate");
    overlay.style.setProperty("display", "flex", "important");
  } else {
    overlay.classList.add("hidden-gate");
    overlay.style.setProperty("display", "none", "important");
  }
}

function compressImageDataUrl(rawDataUrl) {
  return new Promise(function(resolve) {
    var img = new Image();
    img.onload = function() {
      var maxW = 240;
      var maxH = 280;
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
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = function() { resolve(rawDataUrl); };
    img.src = rawDataUrl;
  });
}

// ----------------------------------------------------
// 1. GATEWAY: VERIFY CANDIDATE & PERSISTENT SESSION
// ----------------------------------------------------
async function verifyStudentCandidate(isAutoRestore) {
  var selectedClass = document.getElementById("loginClass").value.trim();
  var enteredRoll = parseInt(document.getElementById("loginRoll").value, 10);

  if (isNaN(enteredRoll)) {
    if (!isAutoRestore) alert("Kripya valid Roll Number enter karein!");
    return;
  }

  var students = [];
  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.getStudents === "function") {
    students = SchoolDB.getStudents();
  }
  if (!students || students.length === 0) {
    try {
      students = JSON.parse(localStorage.getItem("ak_school_students") || "[]");
    } catch (e) {
      students = [];
    }
  }

  if ((!students || students.length === 0) && typeof SchoolDB !== "undefined" && typeof SchoolDB.syncFromCloud === "function") {
    students = await SchoolDB.syncFromCloud();
  }

  if (!students || students.length === 0) {
    if (!isAutoRestore) alert("Student list abhi cloud se load ho rahi hai. 2 second baad dobara Proceed dabayein.");
    return;
  }

  var student = students.find(function(s) {
    var rMatch = parseInt(s.rollNo || s.roll, 10) === enteredRoll;
    var cMatch = compareClasses(s.className || s.class, selectedClass);
    return rMatch && cMatch;
  });

  if (!student) {
    if (!isAutoRestore) {
      alert("Record nahi mila!\nClass: " + selectedClass + " | Roll No: " + enteredRoll);
    } else {
      localStorage.removeItem("aps_student_persistent_session");
    }
    return;
  }

  try {
    localStorage.setItem("aps_student_persistent_session", JSON.stringify({
      className: student.className || student.class,
      rollNo: student.rollNo || student.roll
    }));
  } catch (e) {}

  var photoKey = "ak_stu_photo_" + normalizeCls(student.className || student.class) + "_" + (student.rollNo || student.roll);
  var savedLocalPhoto = localStorage.getItem(photoKey) || localStorage.getItem("ak_stu_photo_" + (student.regNo || student.id));
  if (savedLocalPhoto && !student.photo) {
    student.photo = savedLocalPhoto;
  }

  currentStudent = student;

  setAuthOverlayVisible(false);
  document.getElementById("studentWorkspace").style.display = "block";
  window.scrollTo(0, 0);

  updateTopRibbon(student);
  populateProfile(student);
  renderStudentIDCard(student);
  renderResults(student);
  renderAdmitCard(student);
  renderFeeStatus(student);
}

function updateTopRibbon(s) {
  var nameEl = document.getElementById("welcomeBanner");
  if (nameEl) nameEl.innerText = "Welcome, " + (s.name || "Student");

  var clsBadge = document.getElementById("ribbonClassBadge");
  if (clsBadge) clsBadge.innerText = "Class: " + (s.className || s.class || "—");

  var rollBadge = document.getElementById("ribbonRollBadge");
  if (rollBadge) rollBadge.innerText = "Roll: " + (s.rollNo || s.roll || "—");

  var regBadge = document.getElementById("ribbonRegBadge");
  if (regBadge) regBadge.innerText = "Reg: " + (s.regNo || "PENDING");

  var photoImg = document.getElementById("ribbonStudentPhoto");
  if (photoImg) {
    photoImg.src = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name || "Student"));
  }
}

function logoutStudent() {
  stopCamera();
  currentStudent = null;
  localStorage.removeItem("aps_student_persistent_session");
  document.getElementById("studentWorkspace").style.display = "none";
  setAuthOverlayVisible(true);
  document.getElementById("loginRoll").value = "";
}

function switchTab(tabId, cardElem) {
  var panes = document.querySelectorAll(".tab-pane");
  panes.forEach(function(p) { p.classList.remove("active"); });

  var cards = document.querySelectorAll(".portal-action-card, .tab-btn");
  cards.forEach(function(b) { b.classList.remove("active"); });

  var target = document.getElementById(tabId);
  if (target) target.classList.add("active");

  if (cardElem) {
    cardElem.classList.add("active");
  }

  if (tabId === "admitCardTab" && currentStudent) {
    renderAdmitCard(currentStudent);
  }
}

function populateProfile(s) {
  document.getElementById("stuRegNo").value = s.regNo || "";
  document.getElementById("stuFather").value = s.father || "";
  document.getElementById("stuMother").value = s.mother || "";
  document.getElementById("stuGender").value = s.gender || "Male";
  document.getElementById("stuTransport").value = s.transport || "School Transport";
  document.getElementById("stuMob1").value = s.mobile1 || s.mobile || "";
  document.getElementById("stuMob2").value = s.mobile2 || "";
  document.getElementById("stuDOB").value = s.dob || "";
}

async function persistStudentRecordEverywhere(studentObj) {
  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.updateStudent === "function") {
    await SchoolDB.updateStudent(studentObj);
  }
}

async function saveStudentSelfDetails(e) {
  e.preventDefault();
  if (!currentStudent) return;

  currentStudent.regNo = document.getElementById("stuRegNo").value.trim();
  currentStudent.father = document.getElementById("stuFather").value.trim();
  currentStudent.mother = document.getElementById("stuMother").value.trim();
  currentStudent.gender = document.getElementById("stuGender").value;
  currentStudent.transport = document.getElementById("stuTransport").value;
  currentStudent.mobile1 = document.getElementById("stuMob1").value.trim();
  currentStudent.mobile2 = document.getElementById("stuMob2").value.trim();
  currentStudent.dob = document.getElementById("stuDOB").value;

  await persistStudentRecordEverywhere(currentStudent);

  updateTopRibbon(currentStudent);
  renderStudentIDCard(currentStudent);
  renderResults(currentStudent);
  renderAdmitCard(currentStudent);
  alert("Profile aur Photo permanently cloud par save ho gayi!");
}

function previewStudentPhoto(input) {
  if (input.files && input.files[0]) {
    var statusEl = document.getElementById("photoCompressStatus");
    if (statusEl) statusEl.innerText = "Compressing photo...";

    var reader = new FileReader();
    reader.onload = async function(e) {
      var compressed = await compressImageDataUrl(e.target.result);
      await saveStudentPhotoEverywhere(compressed);
      if (statusEl) statusEl.innerText = "✓ Photo compressed & synced to all devices!";
    };
    reader.readAsDataURL(input.files[0]);
  }
}

async function saveStudentPhotoEverywhere(compressedDataUrl) {
  if (!currentStudent) return;
  currentStudent.photo = compressedDataUrl;

  var photoKey = "ak_stu_photo_" + normalizeCls(currentStudent.className || currentStudent.class) + "_" + (currentStudent.rollNo || currentStudent.roll);
  try {
    localStorage.setItem(photoKey, compressedDataUrl);
  } catch (e) {}

  await persistStudentRecordEverywhere(currentStudent);

  updateTopRibbon(currentStudent);
  renderStudentIDCard(currentStudent);
  renderResults(currentStudent);
  renderAdmitCard(currentStudent);
}

function openStudentCamera() {
  var modal = document.getElementById("cameraModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "cameraModal";
    modal.style.cssText = "position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(0,0,0,0.85); z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center;";
    modal.innerHTML =
      '<div style="background:#fff; padding:18px; border-radius:12px; text-align:center; max-width:340px; width:90%;">' +
        '<h4 style="margin:0 0 10px 0; color:#0f172a;"><i class="fas fa-camera"></i> Live Passport Photo</h4>' +
        '<video id="cameraVideo" autoplay playsinline style="width:100%; height:240px; background:#000; border-radius:8px; object-fit:cover;"></video>' +
        '<canvas id="cameraCanvas" style="display:none;"></canvas>' +
        '<div style="display:flex; gap:10px; justify-content:center; margin-top:14px;">' +
          '<button type="button" onclick="capturePhoto()" style="background:#16a34a; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;">Capture</button>' +
          '<button type="button" onclick="closeCamera()" style="background:#dc2626; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;">Cancel</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
  }

  modal.style.display = "flex";
  var video = document.getElementById("cameraVideo");

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then(function(stream) {
        cameraStream = stream;
        video.srcObject = stream;
      })
      .catch(function(err) {
        alert("Camera permission nahi mili: " + err.message);
        closeCamera();
      });
  } else {
    alert("Camera browser me supported nahi hai!");
    closeCamera();
  }
}

async function capturePhoto() {
  var video = document.getElementById("cameraVideo");
  var canvas = document.getElementById("cameraCanvas");
  if (!video || !canvas) return;

  canvas.width = 240;
  canvas.height = 280;
  canvas.getContext("2d").drawImage(video, 0, 0, 240, 280);

  var compressedImg = canvas.toDataURL("image/jpeg", 0.72);
  await saveStudentPhotoEverywhere(compressedImg);
  var statusEl = document.getElementById("photoCompressStatus");
  if (statusEl) statusEl.innerText = "✓ Camera photo compressed & saved!";
  closeCamera();
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(function(t) { t.stop(); });
    cameraStream = null;
  }
}

function closeCamera() {
  stopCamera();
  var modal = document.getElementById("cameraModal");
  if (modal) modal.style.display = "none";
}

// ----------------------------------------------------
// 2. OFFICIAL 6:9 ID CARD (WITH A.P.S. LOGO)
// ----------------------------------------------------
function renderStudentIDCard(s) {
  var box = document.getElementById("idCardContainer");
  if (!box) return;

  var photo = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name || "Student"));

  var html =
    '<div id="printableIdCard" class="official-id-card-6x9" style="width:290px; height:455px; aspect-ratio:6/9; background:#fff; border:2px solid #0f172a; border-radius:12px; overflow:hidden; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 8px 24px rgba(0,0,0,0.15);">' +
      '<div style="background:linear-gradient(135deg, #0f172a, #1e3a8a); color:#fff; padding:8px 10px; border-bottom:3px solid #d97706; display:flex; align-items:center; gap:9px;">' +
        '<img src="' + SCHOOL_LOGO_SRC + '" onerror="this.style.display=\'none\'" style="width:42px; height:42px; border-radius:50%; background:#ffffff; padding:1.5px; flex-shrink:0; border:1.5px solid #fbbf24;">' +
        '<div style="text-align:left; line-height:1.2;">' +
          '<div style="font-size:13px; font-weight:900; text-transform:uppercase; letter-spacing:0.3px;">ASSENT PUBLIC SCHOOL</div>' +
          '<div style="font-size:8.5px; color:#93c5fd;">Singhiya Khurd, Samastipur - 848113</div>' +
          '<div style="font-size:8px; background:rgba(217,119,6,0.3); color:#fef3c7; display:inline-block; padding:1px 7px; border-radius:8px; margin-top:2px; font-weight:700;">IDENTITY CARD 2026-27</div>' +
        '</div>' +
      '</div>' +

      '<div style="padding:10px 14px; flex:1; display:flex; flex-direction:column; justify-content:space-between; position:relative;">' +
        '<div style="width:84px; height:98px; margin:0 auto; border:2px solid #1e3a8a; border-radius:8px; overflow:hidden; box-shadow:0 2px 6px rgba(0,0,0,0.12);">' +
          '<img src="' + photo + '" style="width:100%; height:100%; object-fit:cover;">' +
        '</div>' +

        '<div style="text-align:center;">' +
          '<h4 style="margin:2px 0; font-size:13px; text-transform:uppercase; color:#0f172a; font-weight:800;">' + (s.name || 'STUDENT NAME') + '</h4>' +
          '<div style="font-size:11px; font-weight:700; color:#1e3a8a;">Class: ' + (s.className || s.class || '—') + ' | Roll: ' + (s.rollNo || s.roll || '—') + '</div>' +
        '</div>' +

        '<div style="font-size:9.5px; line-height:1.55; background:#f8fafc; padding:8px 10px; border-radius:6px; border:1px solid #e2e8f0;">' +
          '<div><b>Reg No:</b> ' + (s.regNo || 'PENDING') + '</div>' +
          '<div><b>Father:</b> ' + (s.father || '—') + '</div>' +
          '<div><b>Mother:</b> ' + (s.mother || '—') + '</div>' +
          '<div><b>Primary Mob:</b> ' + (s.mobile1 || s.mobile || '—') + '</div>' +
          '<div><b>Alt Mob:</b> ' + (s.mobile2 || '—') + '</div>' +
          '<div><b>Transport:</b> ' + (s.transport || 'School Transport') + '</div>' +
        '</div>' +

        '<div style="display:flex; justify-content:space-between; font-size:8.5px; color:#334155; border-top:1px dashed #cbd5e1; padding-top:6px; font-weight:700;">' +
          '<div style="text-align:center;"><b>G. K. Thakur</b><br><small style="font-size:7.5px; color:#64748b;">Director</small></div>' +
          '<div style="text-align:center;"><b>A. K. Singh</b><br><small style="font-size:7.5px; color:#64748b;">Principal</small></div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div style="display:flex; gap:10px; margin-top:14px;" class="no-print">' +
      '<button onclick="downloadIdCardPDF()" style="background:#15803d; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;"><i class="fa fa-file-pdf"></i> Download ID PDF</button>' +
      '<button onclick="window.print()" style="background:#1e3a8a; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;"><i class="fa fa-print"></i> Print Card</button>' +
    '</div>';

  box.innerHTML = html;
}

function downloadIdCardPDF() {
  var element = document.getElementById("printableIdCard");
  if (!element) return;
  html2pdf().set({
    margin: [10, 10, 10, 10],
    filename: (currentStudent.name || "Student") + "_ID_Card.pdf",
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 3, useCORS: true },
    jsPDF: { unit: 'mm', format: [100, 150], orientation: 'portrait' }
  }).from(element).save();
}

// ----------------------------------------------------
// 3. LIVE ADMIT CARD GENERATOR (WITH LOGO & WATERMARK)
// ----------------------------------------------------
function renderAdmitCard(s) {
  var box = document.getElementById("admitCardContainer");
  var badge = document.getElementById("admitLiveBadge");
  if (!box) return;

  var noticeData = null;
  try {
    var raw = localStorage.getItem("aps_official_exam_notice");
    if (raw) noticeData = JSON.parse(raw);
  } catch (e) {}

  if (!noticeData || !Array.isArray(noticeData.rows) || noticeData.rows.length === 0) {
    if (badge) badge.style.display = "none";
    box.innerHTML =
      '<div class="card-p4" style="background:#fff; border-radius:12px; padding:30px; text-align:center; color:#64748b; border:1px solid #e2e8f0;">' +
        '<i class="fa fa-ticket-alt" style="font-size:36px; margin-bottom:10px; color:#cbd5e1;"></i>' +
        '<h4>Abhi koi Exam Schedule publish nahi hua hai.</h4>' +
        '<p style="font-size:12px;">Teacher Panel ke Exam Planner se schedule publish hote hi aapka official Admit Card yahan generate ho jayega.</p>' +
      '</div>';
    return;
  }

  if (badge) badge.style.display = "inline-block";

  var isPrePrimary = isPrePrimaryClass(s.className || s.class);
  var examFeeText = isPrePrimary ? ("₹" + (noticeData.feeUkg || "150") + "/-") : ("₹" + (noticeData.feePrimary || "200") + "/-");
  var photo = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name || "Student"));

  var scheduleRowsHtml = "";
  noticeData.rows.forEach(function(r, idx) {
    var dStr = formatDDMMYYYY(r.date);
    var dayStr = getDayNameFromISO(r.date);
    var subj = isPrePrimary ? (r.ukg || "—") : (r.primary || "—");

    scheduleRowsHtml +=
      '<tr style="background:' + (idx % 2 === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(248,250,252,0.9)') + ';">' +
        '<td style="border:1px solid #94a3b8; padding:7px 8px; font-weight:700;">' + dStr + ' (' + dayStr + ')</td>' +
        '<td style="border:1px solid #94a3b8; padding:7px 8px;">' + (r.time || '09:00 to 11:00') + '</td>' +
        '<td style="border:1px solid #94a3b8; padding:7px 8px; font-weight:800; color:#0f172a;">' + subj + '</td>' +
        '<td style="border:1px solid #94a3b8; padding:7px 8px;"></td>' +
      '</tr>';
  });

  var html =
    '<div class="no-print" style="display:flex; justify-content:flex-end; gap:8px; margin-bottom:12px;">' +
      '<button onclick="downloadAdmitCardPDF()" style="background:#15803d; color:#fff; border:none; padding:9px 16px; border-radius:8px; font-weight:700; cursor:pointer;"><i class="fa fa-file-pdf"></i> Download Admit Card PDF</button>' +
      '<button onclick="window.print()" style="background:#0f172a; color:#fbbf24; border:none; padding:9px 16px; border-radius:8px; font-weight:700; cursor:pointer;"><i class="fa fa-print"></i> Print Admit Card</button>' +
    '</div>' +

    '<div id="officialAdmitCardSheet" style="position:relative; max-width:760px; margin:0 auto; background:#ffffff; border:2.5px solid #0f172a; border-radius:10px; padding:20px; font-family:\'Segoe UI\', Arial, sans-serif; color:#0f172a; box-shadow:0 8px 24px rgba(0,0,0,0.08); overflow:hidden;">' +
      '<img src="' + SCHOOL_LOGO_SRC + '" onerror="this.style.display=\'none\'" style="position:absolute; top:52%; left:50%; transform:translate(-50%, -50%); width:250px; opacity:0.07; pointer-events:none; z-index:0;">' +

      '<div style="position:relative; z-index:1;">' +
        '<div style="display:flex; align-items:center; justify-content:center; gap:14px; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px;">' +
          '<img src="' + SCHOOL_LOGO_SRC + '" onerror="this.style.display=\'none\'" style="width:62px; height:62px; border-radius:50%; border:1.5px solid #0f172a; background:#fff; padding:2px;">' +
          '<div style="text-align:center;">' +
            '<h2 style="margin:0; font-size:22px; font-weight:900; letter-spacing:0.6px; text-transform:uppercase;">ASSENT PUBLIC SCHOOL</h2>' +
            '<p style="margin:2px 0; font-size:12px; color:#334155; font-weight:600;">Singhiya Khurd, Samastipur, Bihar - 848113</p>' +
            '<div style="display:inline-block; background:#0f172a; color:#fbbf24; font-weight:800; font-size:12px; padding:4px 16px; border-radius:20px; margin-top:5px; letter-spacing:0.4px;">' +
              'ADMIT CARD • ' + (noticeData.term || 'TERM-I') + ' EXAMINATION (' + (noticeData.session || '2026 - 27') + ')' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="display:grid; grid-template-columns:1fr 95px; gap:14px; background:rgba(248,250,252,0.92); border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px 12px;">' +
            '<div><b>Student Name:</b> <span style="text-transform:uppercase; font-weight:800;">' + (s.name || '—') + '</span></div>' +
            '<div><b>Roll Number:</b> <span style="font-weight:800; color:#1e3a8a;">' + (s.rollNo || s.roll || '—') + '</span></div>' +
            '<div><b>Class:</b> ' + (s.className || s.class || '—') + '</div>' +
            '<div><b>Admission / Reg No:</b> ' + (s.regNo || 'PENDING') + '</div>' +
            '<div><b>Father\'s Name:</b> ' + (s.father || '—') + '</div>' +
            '<div><b>Mother\'s Name:</b> ' + (s.mother || '—') + '</div>' +
            '<div><b>Mobile:</b> ' + (s.mobile1 || s.mobile || '—') + '</div>' +
            '<div><b>Exam Fee Prescribed:</b> ' + examFeeText + '</div>' +
          '</div>' +
          '<div style="text-align:center;">' +
            '<img src="' + photo + '" style="width:85px; height:98px; object-fit:cover; border-radius:6px; border:2px solid #0f172a;">' +
          '</div>' +
        '</div>' +

        '<table style="width:100%; border-collapse:collapse; font-size:12.5px; text-align:center; margin-bottom:14px;">' +
          '<thead>' +
            '<tr style="background:#1e3a8a; color:#ffffff;">' +
              '<th style="border:1px solid #0f172a; padding:8px;">Date & Day</th>' +
              '<th style="border:1px solid #0f172a; padding:8px;">Exam Timing</th>' +
              '<th style="border:1px solid #0f172a; padding:8px;">Subject</th>' +
              '<th style="border:1px solid #0f172a; padding:8px; width:22%;">Invigilator Sign</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + scheduleRowsHtml + '</tbody>' +
        '</table>' +

        '<div style="background:#fefce8; border:1px solid #fde047; border-radius:6px; padding:8px 12px; font-size:11.5px; line-height:1.45; margin-bottom:26px;">' +
          '<strong>Important Instructions:</strong>' +
          '<ul style="margin:4px 0 0 18px; padding:0;">' +
            '<li>Reach the examination hall at least 15 minutes before the scheduled time with this Admit Card.</li>' +
            '<li>Clear all pending school & examination dues before <strong>' + formatDDMMYYYY(noticeData.feeLastDate) + '</strong>.</li>' +
          '</ul>' +
        '</div>' +

        '<div style="display:flex; justify-content:space-between; align-items:flex-end; padding:0 16px; font-size:12px; font-weight:700;">' +
          '<div style="text-align:center;"><div>____________________</div><div style="margin-top:4px;">Class Teacher</div></div>' +
          '<div style="text-align:center;"><div>____________________</div><div style="margin-top:4px;">Principal</div></div>' +
          '<div style="text-align:center;"><div><strong>' + (noticeData.directorName || 'Govind Kumar Thakur') + '</strong></div><div style="font-size:10.5px; color:#475569;">Director (' + (noticeData.directorMobile || '7739400300') + ')</div></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  box.innerHTML = html;
}

function downloadAdmitCardPDF() {
  var element = document.getElementById("officialAdmitCardSheet");
  if (!element) return;
  html2pdf().set({
    margin: [8, 8, 8, 8],
    filename: (currentStudent.name || "Student") + "_Admit_Card.pdf",
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(element).save();
}

// ----------------------------------------------------
// 4. OFFICIAL SINGLE A4 REPORT CARD (WITH LOGO & WATERMARK)
// ----------------------------------------------------
function renderResults(s) {
  var box = document.getElementById("studentResultsContainer");
  if (!box) return;

  var marks = [];
  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.getMarks === "function") {
    marks = SchoolDB.getMarks();
  }

  var studentMarks = marks.filter(function(m) {
    return String(m.studentId || m.regNo) === String(s.id || s.regNo) ||
           (compareClasses(m.className, s.className) && parseInt(m.rollNo, 10) === parseInt(s.rollNo, 10));
  });

  if (!studentMarks || studentMarks.length === 0) {
    box.innerHTML =
      '<div class="card-p4" style="background:#fff; border-radius:12px; padding:30px; text-align:center; color:#64748b; border:1px solid #e2e8f0;">' +
        '<i class="fa fa-clipboard-list" style="font-size:36px; margin-bottom:10px; color:#cbd5e1;"></i>' +
        '<h4>Abhi is session ka result publish nahi hua hai.</h4>' +
        '<p style="font-size:12px;">Class Teacher dwara scores submit aur publish hone par official Marksheet yahan generate ho jayegi.</p>' +
      '</div>';
    return;
  }

  var m = studentMarks[0];
  var h = parseFloat(m.hindi || 0);
  var e = parseFloat(m.english || 0);
  var math = parseFloat(m.math || 0);
  var evs = parseFloat(m.evs || m.science || 0);
  var draw = m.drawing !== undefined ? parseFloat(m.drawing) : 0;

  var calculatedTotal = (m.grandTotal && parseFloat(m.grandTotal) > 0) ? parseFloat(m.grandTotal) : (h + e + math + evs + draw);
  var maxTotal = (m.drawing !== undefined) ? 450 : 400;
  var calculatedPct = (m.percentage && parseFloat(m.percentage) > 0) ? parseFloat(m.percentage) : parseFloat(((calculatedTotal / maxTotal) * 100).toFixed(2));

  var grade = "A+";
  if (calculatedPct < 60) grade = "B";
  if (calculatedPct < 45) grade = "C";
  if (calculatedPct < 33) grade = "D";

  var photo = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name));

  var html =
    '<div class="no-print" style="text-align:right; margin-bottom:12px;">' +
      '<button onclick="downloadReportCardPDF()" style="background:#15803d; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer; margin-right:8px;"><i class="fa fa-file-pdf"></i> Download A4 Marksheet</button>' +
      '<button onclick="window.print()" style="background:#0f172a; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;"><i class="fa fa-print"></i> Print Marksheet</button>' +
    '</div>' +

    '<div id="officialA4ReportSheet" style="position:relative; max-width:800px; margin:0 auto; background:#fff; border:3px double #0f172a; padding:24px; border-radius:8px; font-family:\'Segoe UI\', Tahoma, sans-serif; box-shadow:0 8px 24px rgba(0,0,0,0.08); overflow:hidden;">' +
      '<img src="' + SCHOOL_LOGO_SRC + '" onerror="this.style.display=\'none\'" style="position:absolute; top:54%; left:50%; transform:translate(-50%, -50%); width:270px; opacity:0.07; pointer-events:none; z-index:0;">' +

      '<div style="position:relative; z-index:1;">' +
        '<div style="display:flex; align-items:center; justify-content:center; gap:14px; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:15px;">' +
          '<img src="' + SCHOOL_LOGO_SRC + '" onerror="this.style.display=\'none\'" style="width:66px; height:66px; border-radius:50%; border:1.5px solid #0f172a; background:#fff; padding:2px;">' +
          '<div style="text-align:center;">' +
            '<h2 style="margin:0; font-size:24px; color:#0f172a; letter-spacing:1px; text-transform:uppercase;">ASSENT PUBLIC SCHOOL</h2>' +
            '<p style="margin:2px 0; font-size:11.5px; color:#475569;">Singhiya Khurd, Samastipur, Bihar - 848113</p>' +
            '<p style="margin:2px 0; font-size:10.5px; color:#64748b;">Recognized / Affiliated Curriculum • Academic Session 2026-2027</p>' +
            '<div style="display:inline-block; background:#d97706; color:#fff; font-weight:800; font-size:11px; padding:2px 14px; border-radius:12px; margin-top:4px; text-transform:uppercase;">OFFICIAL PROGRESS REPORT CARD (' + (m.term || 'TERM 1') + ')</div>' +
          '</div>' +
        '</div>' +

        '<div style="display:grid; grid-template-columns: 1fr 100px; gap:15px; background:rgba(248,250,252,0.92); padding:12px 16px; border-radius:6px; border:1px solid #e2e8f0; margin-bottom:18px; font-size:12px;">' +
          '<div style="line-height:1.6;">' +
            '<div><b>Candidate Name:</b> <span style="text-transform:uppercase; font-weight:800; color:#0f172a;">' + s.name + '</span></div>' +
            '<div><b>Class & Section:</b> Class ' + (s.className || s.class) + ' | <b>Roll No:</b> ' + (s.rollNo || s.roll) + '</div>' +
            '<div><b>Admission / Reg No:</b> ' + (s.regNo || 'REG-PENDING') + '</div>' +
            '<div><b>Father\'s Name:</b> ' + (s.father || 'Not Updated') + '</div>' +
            '<div><b>Mother\'s Name:</b> ' + (s.mother || 'Not Updated') + '</div>' +
            '<div><b>Contact:</b> ' + (s.mobile1 || s.mobile || '—') + '</div>' +
          '</div>' +
          '<div style="text-align:center;">' +
            '<img src="' + photo + '" style="width:85px; height:95px; object-fit:cover; border-radius:6px; border:2px solid #0f172a;">' +
          '</div>' +
        '</div>' +

        '<table style="width:100%; border-collapse:collapse; margin-bottom:16px; font-size:12.5px;">' +
          '<thead>' +
            '<tr style="background:#0f172a; color:#fff;">' +
              '<th style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;">Subject Name</th>' +
              '<th style="border:1px solid #cbd5e1; padding:8px 10px; text-align:center;">Max Marks</th>' +
              '<th style="border:1px solid #cbd5e1; padding:8px 10px; text-align:center;">Passing Marks</th>' +
              '<th style="border:1px solid #cbd5e1; padding:8px 10px; text-align:center;">Marks Obtained</th>' +
              '<th style="border:1px solid #cbd5e1; padding:8px 10px; text-align:center;">Grade</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' +
            '<tr><td style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;"><b>Hindi</b></td><td style="border:1px solid #cbd5e1; text-align:center;">100</td><td style="border:1px solid #cbd5e1; text-align:center;">33</td><td style="border:1px solid #cbd5e1; text-align:center;"><b>' + h + '</b></td><td style="border:1px solid #cbd5e1; text-align:center;">' + (h>=60?'A':'B') + '</td></tr>' +
            '<tr><td style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;"><b>English</b></td><td style="border:1px solid #cbd5e1; text-align:center;">100</td><td style="border:1px solid #cbd5e1; text-align:center;">33</td><td style="border:1px solid #cbd5e1; text-align:center;"><b>' + e + '</b></td><td style="border:1px solid #cbd5e1; text-align:center;">' + (e>=60?'A':'B') + '</td></tr>' +
            '<tr><td style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;"><b>Mathematics</b></td><td style="border:1px solid #cbd5e1; text-align:center;">100</td><td style="border:1px solid #cbd5e1; text-align:center;">33</td><td style="border:1px solid #cbd5e1; text-align:center;"><b>' + math + '</b></td><td style="border:1px solid #cbd5e1; text-align:center;">' + (math>=60?'A':'B') + '</td></tr>' +
            '<tr><td style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;"><b>EVS / Science</b></td><td style="border:1px solid #cbd5e1; text-align:center;">100</td><td style="border:1px solid #cbd5e1; text-align:center;">33</td><td style="border:1px solid #cbd5e1; text-align:center;"><b>' + evs + '</b></td><td style="border:1px solid #cbd5e1; text-align:center;">' + (evs>=60?'A':'B') + '</td></tr>' +
            (m.drawing !== undefined ? '<tr><td style="border:1px solid #cbd5e1; padding:8px 10px; text-align:left;"><b>Drawing</b></td><td style="border:1px solid #cbd5e1; text-align:center;">50</td><td style="border:1px solid #cbd5e1; text-align:center;">17</td><td style="border:1px solid #cbd5e1; text-align:center;"><b>' + draw + '</b></td><td style="border:1px solid #cbd5e1; text-align:center;">' + (draw>=30?'A':'B') + '</td></tr>' : '') +
          '</tbody>' +
        '</table>' +

        '<div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; background:#f1f5f9; padding:10px; border-radius:6px; border:1px solid #cbd5e1; margin-bottom:35px; text-align:center; font-size:12px;">' +
          '<div><b>Max Marks:</b><br>' + maxTotal + '</div>' +
          '<div><b>Marks Obtained:</b><br><span style="font-weight:800; color:#1e3a8a; font-size:14px;">' + calculatedTotal + '</span></div>' +
          '<div><b>Percentage:</b><br><span style="font-weight:800; color:#16a34a; font-size:14px;">' + calculatedPct + '%</span></div>' +
          '<div><b>Final Result:</b><br><span style="font-weight:800; color:#0f172a;">PASSED (' + grade + ')</span></div>' +
        '</div>' +

        '<div style="display:flex; justify-content:space-between; padding:0 20px; font-size:12px; font-weight:700; color:#0f172a;">' +
          '<div style="text-align:center;"><div>____________________</div><div style="margin-top:4px;">Class Teacher</div></div>' +
          '<div style="text-align:center;"><div><b>G. K. Thakur</b></div><div style="margin-top:2px; font-size:11px; color:#475569;">Director (Assent Public School)</div></div>' +
          '<div style="text-align:center;"><div>____________________</div><div style="margin-top:4px;">Principal Signature</div></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  box.innerHTML = html;
}

function downloadReportCardPDF() {
  var element = document.getElementById("officialA4ReportSheet");
  if (!element) return;
  html2pdf().set({
    margin: [10, 10, 10, 10],
    filename: (currentStudent.name || "Student") + "_Report_Card.pdf",
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(element).save();
}

// ----------------------------------------------------
// 5. LIVE FEE STATUS VIEW
// ----------------------------------------------------
function renderFeeStatus(s) {
  var box = document.getElementById("studentFeeStatusContainer");
  if (!box) return;

  var total = Number(s.totalFee || 0);
  var paid = Number(s.paidFee || 0);
  var due = Math.max(0, total - paid);

  box.innerHTML =
    '<div class="card-p4" style="background:#fff; border-radius:12px; padding:20px; border:1px solid #e2e8f0;">' +
      '<h3 style="margin-top:0; color:#0f172a;"><i class="fa fa-receipt" style="color:#1e3a8a;"></i> Tuition & Examination Fee Ledger</h3>' +
      '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin:14px 0; text-align:center;">' +
        '<div style="background:#f8fafc; padding:12px; border-radius:8px; border:1px solid #cbd5e1;"><small style="color:#64748b;">Total Fee</small><div style="font-size:18px; font-weight:800; color:#0f172a;">₹' + total + '</div></div>' +
        '<div style="background:#f0fdf4; padding:12px; border-radius:8px; border:1px solid #bbf7d0;"><small style="color:#15803d;">Paid Amount</small><div style="font-size:18px; font-weight:800; color:#16a34a;">₹' + paid + '</div></div>' +
        '<div style="background:' + (due > 0 ? '#fef2f2' : '#f0fdf4') + '; padding:12px; border-radius:8px; border:1px solid ' + (due > 0 ? '#fecaca' : '#bbf7d0') + ';"><small style="color:' + (due > 0 ? '#dc2626' : '#15803d') + ';">Remaining Due</small><div style="font-size:18px; font-weight:800; color:' + (due > 0 ? '#dc2626' : '#16a34a') + ';">₹' + due + '</div></div>' +
      '</div>' +
      '<p style="font-size:12px; color:#475569; margin:0;">Note: Kisi bhi fee update ke liye school office (Director: G. K. Thakur - 7739400300) se sampark karein.</p>' +
    '</div>';
}

// ----------------------------------------------------
// 6. AUTO-RESTORE SAVED STUDENT SESSION ON PAGE LOAD
// ----------------------------------------------------
window.addEventListener("DOMContentLoaded", function() {
  try {
    var saved = JSON.parse(localStorage.getItem("aps_student_persistent_session") || "null");
    if (saved && saved.className && saved.rollNo) {
      var clsEl = document.getElementById("loginClass");
      var rollEl = document.getElementById("loginRoll");
      if (clsEl) clsEl.value = saved.className;
      if (rollEl) rollEl.value = saved.rollNo;
      setTimeout(function() {
        verifyStudentCandidate(true);
      }, 200);
    }
  } catch (e) {}
});
