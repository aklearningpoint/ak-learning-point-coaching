// =========================================================================
// MASTER CONTROLLER FOR TEACHER PANEL & ADMINISTRATION
// File: school/js/teacher-panel.js (Admin-Controlled Profiles + Request Linking)
// =========================================================================

let isClassLocked = false;
let currentLockedClass = "Nur & Play";
let activeSelectedStudent = null;

function normalizeClsString(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchClassFlexible(classA, classB) {
  var a = normalizeClsString(classA);
  var b = normalizeClsString(classB);
  if (!a || !b) return false;
  if (a === b || a === ("class" + b) || ("class" + a) === b) return true;
  if ((a.includes("nur") || a.includes("play")) && (b.includes("nur") || b.includes("play"))) return true;
  return false;
}

function getGlobalStudentsList() {
  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.getStudents === "function") {
    var list = SchoolDB.getStudents();
    if (list && list.length > 0) return list;
  }
  try {
    return JSON.parse(localStorage.getItem("ak_school_students") || "[]");
  } catch (e) {
    return [];
  }
}

function saveGlobalStudentsList(list) {
  localStorage.setItem("ak_school_students", JSON.stringify(list));
}

// 1. Admin Emergency Key Fallback Login
function verifyTeacherAccess() {
  const pass = document.getElementById("teacherPassInput").value;
  if (pass === "pass" || pass === "APS@2026") {
    const sess = { name: "Ankur Kumar", role: "both", designation: "System Admin", isSuperAdmin: true, loggedAt: Date.now() };
    localStorage.setItem("aps_teacher_persistent_session", JSON.stringify(sess));
    const gate = document.getElementById("teacherAuthGate");
    if (gate) {
      gate.classList.add("hidden-gate");
      gate.style.setProperty("display", "none", "important");
    }
    document.getElementById("teacherWorkspace").style.display = "block";
    renderManageStudents();
    renderFacultyDirectoryAdmin();
  } else {
    alert("Incorrect Master Key. Access denied.");
  }
}

function logoutTeacher() {
  if (typeof SchoolDB !== "undefined" && SchoolDB.logoutTeacherSession) {
    SchoolDB.logoutTeacherSession();
  }
  document.getElementById("teacherWorkspace").style.display = "none";
  const gate = document.getElementById("teacherAuthGate");
  if (gate) {
    gate.classList.remove("hidden-gate");
    gate.style.setProperty("display", "flex", "important");
  }
}

// 2. Navigation Switcher
function switchAdminTab(tabId) {
  document.querySelectorAll(".admin-tab-pane").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".t-tab").forEach(el => el.classList.remove("active"));

  var target = document.getElementById(tabId);
  if (target) target.classList.add("active");
  if (window.event && window.event.currentTarget) {
    window.event.currentTarget.classList.add("active");
  }
  if (tabId === "tabManage") {
    renderManageStudents();
  }
  if (tabId === "tabMedia") {
    renderFacultyDirectoryAdmin();
  }
  if (tabId === "tabPapers") {
    renderSavedPapersFolder();
  }
}

// 3. Rapid Admission Logic (100% Firestore Synced)
function getNextRollForClass(className) {
  const students = getGlobalStudentsList();
  const classStudents = students.filter(s => matchClassFlexible(s.className || s.class, className));
  let maxRoll = 0;
  classStudents.forEach(s => {
    let r = parseInt(s.rollNo || s.roll, 10);
    if (!isNaN(r) && r > maxRoll) maxRoll = r;
  });
  return maxRoll + 1;
}

function toggleLockClass() {
  const sel = document.getElementById("rapidClassSelect");
  const lockBtn = document.getElementById("btnLockClass");
  const entryRow = document.getElementById("rapidEntryInputRow");

  if (!isClassLocked) {
    isClassLocked = true;
    currentLockedClass = sel.value;
    sel.disabled = true;
    lockBtn.innerHTML = '<i class="fa fa-unlock"></i> Unlock Class';
    lockBtn.classList.add("unlocked-state");
    entryRow.style.display = "flex";
    document.getElementById("currentLockedClassText").innerText = currentLockedClass;
    updateNextRollDisplay();
    renderRapidClassList();
    document.getElementById("rapidStudentName").focus();
  } else {
    isClassLocked = false;
    sel.disabled = false;
    lockBtn.innerHTML = '<i class="fa fa-lock"></i> Lock Class';
    lockBtn.classList.remove("unlocked-state");
    entryRow.style.display = "none";
  }
}

function updateNextRollDisplay() {
  const nextRoll = getNextRollForClass(currentLockedClass);
  document.getElementById("nextRollDisp").innerText = nextRoll;
}

function handleRapidNameKey(e) {
  if (e.key === "Enter") {
    submitRapidStudent();
  }
}

async function submitRapidStudent() {
  const nameInput = document.getElementById("rapidStudentName");
  const name = nameInput.value.trim();
  if (!name) return;

  const nextRoll = getNextRollForClass(currentLockedClass);
  const students = getGlobalStudentsList();
  const docId = normalizeClsString(currentLockedClass) + "_roll_" + nextRoll;

  const newStudent = {
    id: docId,
    name: name,
    className: currentLockedClass,
    rollNo: nextRoll,
    regNo: "REG-" + (100 + students.length + 1),
    status: "ACTIVE",
    father: "",
    mother: "",
    gender: "Male",
    transport: "School Transport",
    mobile1: "",
    mobile2: "",
    dob: "",
    photo: "https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(name),
    fees: { total: 0, paid: 0, due: 0 }
  };

  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.updateStudent === "function") {
    await SchoolDB.updateStudent(newStudent);
  } else {
    students.push(newStudent);
    saveGlobalStudentsList(students);
  }

  nameInput.value = "";
  nameInput.focus();
  updateNextRollDisplay();
  renderRapidClassList();
}

function renderRapidClassList() {
  const students = getGlobalStudentsList();
  const classList = students.filter(s => matchClassFlexible(s.className || s.class, currentLockedClass) && s.status !== "BLOCKED");
  const tbody = document.getElementById("rapidClassStudentList");
  if (!tbody) return;
  tbody.innerHTML = "";

  classList.slice().reverse().forEach(s => {
    tbody.innerHTML += `
      <tr>
        <td><b>Roll ${s.rollNo || s.roll}</b></td>
        <td>${s.name}</td>
        <td>${s.className || s.class}</td>
        <td><button onclick="handleSoftDelete('${s.id}', '${s.className || s.class}', '${s.rollNo || s.roll}')" class="btn-sm-del"><i class="fa fa-trash"></i></button></td>
      </tr>
    `;
  });
}

// 4. Manage Students & Soft Delete
function renderManageStudents() {
  const filterEl = document.getElementById("manageClassFilter");
  const cls = filterEl ? filterEl.value : "All";
  const students = getGlobalStudentsList();

  const active = students.filter(s => {
    if (!cls || cls === "All") return s.status !== "BLOCKED";
    return matchClassFlexible(s.className || s.class, cls) && s.status !== "BLOCKED";
  });

  const grid = document.getElementById("manageStudentsGrid");
  if (!grid) return;
  grid.innerHTML = "";

  if (active.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding:30px; color:#64748b;">
      <i class="fa fa-user-slash" style="font-size:32px; margin-bottom:8px;"></i>
      <p>Class ${cls} ke liye koi student record nahi mila.</p>
    </div>`;
    return;
  }

  active.forEach(s => {
    const thumb = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name || "Stu"));
    grid.innerHTML += `
      <div class="student-manage-card" onclick="inspectStudentProfile('${s.id || s.regNo}')">
        <div class="card-meta" style="display:flex; justify-content:space-between; align-items:center;">
          <span class="roll-badge">Roll ${s.rollNo || s.roll || '—'}</span>
          <span class="reg-badge">${s.regNo || 'PENDING'}</span>
        </div>
        <div style="display:flex; align-items:center; gap:10px; margin:8px 0;">
          <img src="${thumb}" style="width:44px; height:50px; border-radius:6px; object-fit:cover; border:1px solid #cbd5e1;">
          <div>
            <h4 style="margin:0;">${s.name}</h4>
            <small>Class: <b>${s.className || s.class}</b></small>
          </div>
        </div>
        <small>Father: ${s.father || 'Not Updated'}</small><br>
        <small>Contact: ${s.mobile1 || s.mobile || 'N/A'}</small>
        <div class="card-action-bar" onclick="event.stopPropagation()" style="margin-top:8px;">
          <button onclick="handleSoftDelete('${s.id || s.regNo}', '${s.className || s.class}', '${s.rollNo || s.roll}')" class="btn-sm-danger"><i class="fa fa-trash"></i> Delete</button>
        </div>
      </div>
    `;
  });
}

async function handleSoftDelete(studentId, className, rollNo) {
  if (confirm("Are you sure? Is student ko remove karna chahte hain?")) {
    if (typeof SchoolDB !== "undefined" && typeof SchoolDB.deleteStudentCloud === "function") {
      await SchoolDB.deleteStudentCloud(studentId, className, rollNo);
    } else {
      let students = getGlobalStudentsList().filter(s => String(s.id || s.regNo) !== String(studentId));
      saveGlobalStudentsList(students);
    }
    renderManageStudents();
    if (isClassLocked) {
      updateNextRollDisplay();
      renderRapidClassList();
    }
  }
}

function closeStudentModal() {
  const modal = document.getElementById("studentDetailModal");
  if (modal) modal.style.display = "none";
  activeSelectedStudent = null;
}

function inspectStudentProfile(id) {
  const students = getGlobalStudentsList();
  const s = students.find(st => String(st.id || st.regNo) === String(id));
  if (!s) return;

  activeSelectedStudent = s;
  const thumb = s.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(s.name || "Stu"));

  document.getElementById("modalStudentName").innerText = "Edit: " + s.name + " (" + (s.className || s.class) + " - Roll " + (s.rollNo || s.roll) + ")";

  document.getElementById("modalStudentBody").innerHTML = `
    <form id="editStudentForm" onsubmit="saveEditedStudentProfile(event)" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; align-items:center; gap:12px; background:#f8fafc; padding:8px; border-radius:8px; border:1px solid #e2e8f0;">
        <img id="editStuPhotoPreview" src="${thumb}" style="width:56px; height:64px; border-radius:6px; object-fit:cover; border:1px solid #94a3b8;">
        <div>
          <label style="font-size:12px; font-weight:700; display:block;">Update Student Photo (Auto-Compressed):</label>
          <input type="file" id="editStuPhotoInput" accept="image/*" class="input-ctrl" style="font-size:12px; margin-top:4px;">
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
        <div>
          <label style="font-size:12px; font-weight:700;">Student Full Name:</label>
          <input type="text" id="editStuName" class="input-ctrl" value="${s.name || ''}" required>
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Register No (ID):</label>
          <input type="text" id="editStuReg" class="input-ctrl" value="${s.regNo || ''}">
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Father's Name:</label>
          <input type="text" id="editStuFather" class="input-ctrl" value="${s.father || ''}">
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Mother's Name:</label>
          <input type="text" id="editStuMother" class="input-ctrl" value="${s.mother || ''}">
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Primary Mobile (Mobile 1):</label>
          <input type="tel" id="editStuMob1" class="input-ctrl" value="${s.mobile1 || s.mobile || ''}">
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Secondary Mobile (Mobile 2):</label>
          <input type="tel" id="editStuMob2" class="input-ctrl" value="${s.mobile2 || ''}">
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Gender:</label>
          <select id="editStuGender" class="input-ctrl">
            <option value="Male" ${s.gender === "Male" ? "selected" : ""}>Male</option>
            <option value="Female" ${s.gender === "Female" ? "selected" : ""}>Female</option>
          </select>
        </div>
        <div>
          <label style="font-size:12px; font-weight:700;">Transport Mode:</label>
          <select id="editStuTransport" class="input-ctrl">
            <option value="School Transport" ${s.transport === "School Transport" ? "selected" : ""}>School Transport</option>
            <option value="Own Private Mode" ${s.transport === "Own Private Mode" ? "selected" : ""}>Own Private Mode</option>
          </select>
        </div>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:10px;">
        <button type="button" onclick="closeStudentModal()" class="btn-sm-danger" style="padding:8px 16px;">Cancel</button>
        <button type="submit" class="btn-gold" style="padding:8px 20px;"><i class="fa fa-save"></i> Save to Cloud</button>
      </div>
    </form>
  `;
  document.getElementById("studentDetailModal").style.display = "flex";
}

async function saveEditedStudentProfile(e) {
  e.preventDefault();
  if (!activeSelectedStudent) return;

  activeSelectedStudent.name = document.getElementById("editStuName").value.trim();
  activeSelectedStudent.regNo = document.getElementById("editStuReg").value.trim();
  activeSelectedStudent.father = document.getElementById("editStuFather").value.trim();
  activeSelectedStudent.mother = document.getElementById("editStuMother").value.trim();
  activeSelectedStudent.mobile1 = document.getElementById("editStuMob1").value.trim();
  activeSelectedStudent.mobile2 = document.getElementById("editStuMob2").value.trim();
  activeSelectedStudent.gender = document.getElementById("editStuGender").value;
  activeSelectedStudent.transport = document.getElementById("editStuTransport").value;

  const photoFileEl = document.getElementById("editStuPhotoInput");
  if (photoFileEl && photoFileEl.files && photoFileEl.files[0] && window.SchoolDB && SchoolDB.compressImageFile) {
    activeSelectedStudent.photo = await SchoolDB.compressImageFile(photoFileEl.files[0], 240, 280, 0.72);
  }

  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.updateStudent === "function") {
    await SchoolDB.updateStudent(activeSelectedStudent);
  }

  alert("✅ Student details aur photo Firebase Cloud me update ho gayi!");
  closeStudentModal();
  renderManageStudents();
}

// 5. Fee Search & Cloud Sync
function searchFeeByRoll() {
  const cls = document.getElementById("feeSearchClass").value;
  const roll = parseInt(document.getElementById("feeSearchRoll").value, 10);
  const students = getGlobalStudentsList();
  const st = students.find(s => matchClassFlexible(s.className || s.class, cls) && parseInt(s.rollNo || s.roll, 10) === roll && s.status !== "BLOCKED");

  var sibBox = document.getElementById("siblingNoticeBox");
  if (sibBox) sibBox.style.display = "none";

  if (st) {
    displayStudentFeeProfile(st);
  } else {
    alert("No student found with Class " + cls + " and Roll " + roll);
  }
}

function searchFeeByRegister() {
  const reg = document.getElementById("feeSearchReg").value.trim().toLowerCase();
  if (!reg) return;

  const students = getGlobalStudentsList();
  const matched = students.filter(s => String(s.regNo || "").toLowerCase() === reg && s.status !== "BLOCKED");

  if (matched.length === 0) {
    alert("No active students found with Register Number: " + reg);
    return;
  }

  var sibBox = document.getElementById("siblingNoticeBox");
  if (matched.length === 1) {
    if (sibBox) sibBox.style.display = "none";
    displayStudentFeeProfile(matched[0]);
  } else {
    const container = document.getElementById("siblingListButtons");
    if (container) {
      container.innerHTML = "";
      matched.forEach(s => {
        container.innerHTML += `
          <button onclick='displayStudentFeeProfile(${JSON.stringify(s)})' class="btn-sibling-pick">
            ${s.name} (${s.className || s.class}, Roll ${s.rollNo || s.roll})
          </button>
        `;
      });
    }
    if (sibBox) sibBox.style.display = "block";
    displayStudentFeeProfile(matched[0]);
  }
}

function displayStudentFeeProfile(student) {
  activeSelectedStudent = student;
  if (!activeSelectedStudent.fees) {
    activeSelectedStudent.fees = {
      total: Number(student.totalFee || 0),
      paid: Number(student.paidFee || 0),
      due: Math.max(0, Number(student.totalFee || 0) - Number(student.paidFee || 0))
    };
  }

  document.getElementById("feeStudentTitle").innerText = `${student.name} (Class ${student.className || student.class}, Roll ${student.rollNo || student.roll}) - Reg: ${student.regNo || 'PENDING'}`;
  document.getElementById("statTotalFee").innerText = "₹" + activeSelectedStudent.fees.total;
  document.getElementById("statPaidFee").innerText = "₹" + activeSelectedStudent.fees.paid;
  document.getElementById("statDueFee").innerText = "₹" + activeSelectedStudent.fees.due;
  document.getElementById("activeFeeFormBox").style.display = "block";
}

async function applyFeeChange(type) {
  if (!activeSelectedStudent) return;
  const amountInput = type === "add" ? document.getElementById("inputAddFee") : document.getElementById("inputPayFee");
  const amt = parseFloat(amountInput.value) || 0;
  if (amt <= 0) return;

  if (type === "add") {
    activeSelectedStudent.fees.total += amt;
    activeSelectedStudent.fees.due += amt;
  } else {
    activeSelectedStudent.fees.paid += amt;
    activeSelectedStudent.fees.due = Math.max(0, activeSelectedStudent.fees.due - amt);
  }

  activeSelectedStudent.totalFee = activeSelectedStudent.fees.total;
  activeSelectedStudent.paidFee = activeSelectedStudent.fees.paid;

  if (typeof SchoolDB !== "undefined" && typeof SchoolDB.updateStudent === "function") {
    await SchoolDB.updateStudent(activeSelectedStudent);
  }

  amountInput.value = "";
  displayStudentFeeProfile(activeSelectedStudent);
  alert("✅ Fee record cloud par update ho gaya!");
}

// 6. Ads & Notices
async function saveAdsSettings() {
  const marquee = document.getElementById("inputNoticeMarquee").value.trim();
  if (marquee) {
    localStorage.setItem("ak_school_notice_marquee", marquee);
    if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
      try {
        await SchoolDB.getFirestore().collection("school_config").doc("exam_notice").set({
          marqueeText: marquee,
          updatedAt: Date.now()
        }, { merge: true });
      } catch (e) {}
    }
    alert("Live notice posted to school dashboard wall.");
  }
}

// 7. Admin-Controlled Faculty Profile Maker & Request Linking
function getAllSavedTeachers() {
  try {
    return JSON.parse(localStorage.getItem("ak_school_teachers") || "[]");
  } catch (e) {
    return [];
  }
}

async function approvePendingTeacher(reqId, categoryChoice) {
  const teachers = getAllSavedTeachers();
  const reqObj = teachers.find(item => String(item.id) === String(reqId));
  if (!reqObj) return;

  reqObj.status = "APPROVED";
  if (categoryChoice) reqObj.institute = categoryChoice;
  reqObj.updatedAt = Date.now();

  if (window.SchoolDB && typeof SchoolDB.saveFacultyCloud === "function") {
    await SchoolDB.saveFacultyCloud(reqObj);
  } else {
    localStorage.setItem("ak_school_teachers", JSON.stringify(teachers));
  }

  renderFacultyDirectoryAdmin();
  alert("✅ " + reqObj.name + " (" + reqObj.email + ") approved!");
}

// Link incoming Gmail login request to a pre-created faculty/director profile
async function linkPendingGmailToExistingProfile(reqId, targetProfileId) {
  if (!targetProfileId) return;
  const teachers = getAllSavedTeachers();
  const reqObj = teachers.find(item => String(item.id) === String(reqId));
  const targetObj = teachers.find(item => String(item.id) === String(targetProfileId));
  if (!reqObj || !targetObj) return;

  targetObj.email = reqObj.email;
  if (!targetObj.photo && reqObj.photo) targetObj.photo = reqObj.photo;
  targetObj.status = "APPROVED";
  targetObj.updatedAt = Date.now();

  if (window.SchoolDB && typeof SchoolDB.saveFacultyCloud === "function") {
    await SchoolDB.saveFacultyCloud(targetObj);
  }

  // Delete temporary pending request entry
  await deleteFacultyMember(reqId, true);
  renderFacultyDirectoryAdmin();
  alert("✅ Gmail (" + targetObj.email + ") ko '" + targetObj.name + " (" + targetObj.designation + ")' profile se link kar diya gaya!");
}

async function addFacultyMember() {
  const editId = document.getElementById("facEditId") ? document.getElementById("facEditId").value.trim() : "";
  const name = document.getElementById("facName").value.trim();
  const email = document.getElementById("facEmail") ? document.getElementById("facEmail").value.toLowerCase().trim() : "";
  const designation = document.getElementById("facDesig").value;
  const institute = document.getElementById("facCategory") ? document.getElementById("facCategory").value : "school";
  const classes = document.getElementById("facClasses").value.trim();
  const subject = document.getElementById("facSubject").value.trim();
  const mobile = document.getElementById("facMobile") ? document.getElementById("facMobile").value.trim() : "";
  const photoInput = document.getElementById("facPhoto");

  if (!name) {
    alert("Kripya Faculty / Director / Principal ka naam darj karein.");
    document.getElementById("facName").focus();
    return;
  }

  let teachers = getAllSavedTeachers();
  let existing = editId ? teachers.find(t => String(t.id) === String(editId)) : null;

  let photoUrl = (existing && existing.photo)
    ? existing.photo
    : ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(name));

  if (photoInput && photoInput.files && photoInput.files[0] && window.SchoolDB && SchoolDB.compressImageFile) {
    photoUrl = await SchoolDB.compressImageFile(photoInput.files[0], 240, 280, 0.72);
  }

  const teacherObj = {
    id: editId || ("fac_" + Date.now()),
    name: name,
    email: email,
    designation: designation || "Assistant Teacher",
    institute: institute || "school",
    classes: classes || "All Classes",
    subject: subject || "All Subjects",
    mobile: mobile,
    photo: photoUrl,
    status: "APPROVED",
    updatedAt: Date.now()
  };

  if (window.SchoolDB && typeof SchoolDB.saveFacultyCloud === "function") {
    await SchoolDB.saveFacultyCloud(teacherObj);
  } else {
    const idx = teachers.findIndex(t => String(t.id) === String(teacherObj.id));
    if (idx !== -1) teachers[idx] = teacherObj;
    else teachers.push(teacherObj);
    localStorage.setItem("ak_school_teachers", JSON.stringify(teachers));
  }

  resetFacultyForm();
  renderFacultyDirectoryAdmin();
  alert("✅ Faculty Profile & Designation app par save ho gayi!");
}

function resetFacultyForm() {
  if (document.getElementById("facEditId")) document.getElementById("facEditId").value = "";
  if (document.getElementById("facultyFormHeading")) {
    document.getElementById("facultyFormHeading").innerHTML = '<i class="fa fa-user-tie"></i> Create / Edit Faculty Profile & Designation';
  }
  document.getElementById("facName").value = "";
  if (document.getElementById("facEmail")) document.getElementById("facEmail").value = "";
  document.getElementById("facDesig").value = "Assistant Teacher";
  if (document.getElementById("facCategory")) document.getElementById("facCategory").value = "school";
  document.getElementById("facClasses").value = "";
  document.getElementById("facSubject").value = "";
  if (document.getElementById("facMobile")) document.getElementById("facMobile").value = "";
  if (document.getElementById("facPhoto")) document.getElementById("facPhoto").value = "";
  if (document.getElementById("btnCancelFacEdit")) document.getElementById("btnCancelFacEdit").style.display = "none";
}

function editFacultyMember(facId) {
  const teachers = getAllSavedTeachers();
  const t = teachers.find(item => String(item.id) === String(facId));
  if (!t) return;

  if (document.getElementById("facEditId")) document.getElementById("facEditId").value = t.id;
  if (document.getElementById("facultyFormHeading")) {
    document.getElementById("facultyFormHeading").innerHTML = '<i class="fa fa-edit"></i> Editing: ' + t.name;
  }
  document.getElementById("facName").value = t.name || "";
  if (document.getElementById("facEmail")) document.getElementById("facEmail").value = t.email || "";
  document.getElementById("facDesig").value = t.designation || "Assistant Teacher";
  if (document.getElementById("facCategory")) document.getElementById("facCategory").value = t.institute || "school";
  document.getElementById("facClasses").value = t.classes || "";
  document.getElementById("facSubject").value = t.subject || "";
  if (document.getElementById("facMobile")) document.getElementById("facMobile").value = t.mobile || "";
  if (document.getElementById("btnCancelFacEdit")) document.getElementById("btnCancelFacEdit").style.display = "inline-block";
}

async function deleteFacultyMember(facId, skipConfirm) {
  if (!skipConfirm && !confirm("Kya aap is faculty profile/request ko remove karna chahte hain?")) return;
  const teachers = getAllSavedTeachers().filter(t => String(t.id) !== String(facId));
  localStorage.setItem("ak_school_teachers", JSON.stringify(teachers));

  if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
    try {
      await SchoolDB.getFirestore().collection("school_teachers").doc(String(facId)).delete();
    } catch (e) {}
  }
  if (!skipConfirm) renderFacultyDirectoryAdmin();
}

function renderFacultyDirectoryAdmin() {
  const allTeachers = getAllSavedTeachers();
  const approvedAll = allTeachers.filter(t => t.status !== "PENDING");

  // 1. Render Pending Gmail Access Requests (With Link-to-Existing-Profile Dropdown)
  const pendingBox = document.getElementById("pendingTeacherRequestsBox");
  const pendingGrid = document.getElementById("pendingRequestsGrid");
  const pendingList = allTeachers.filter(t => t.status === "PENDING");

  if (pendingBox && pendingGrid) {
    if (pendingList.length > 0) {
      pendingBox.style.display = "block";
      const profileOptions = approvedAll.map(ap => `<option value="${ap.id}">${ap.name} (${ap.designation || 'Teacher'})</option>`).join("");

      pendingGrid.innerHTML = pendingList.map(p => `
        <div class="student-manage-card" style="border-left:4px solid #f59e0b; background:#fff;">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
            <img src="${p.photo || 'https://api.dicebear.com/7.x/bottts/svg?seed=req'}" style="width:44px; height:44px; border-radius:50%; object-fit:cover;">
            <div>
              <h4 style="margin:0; font-size:14px;">${p.name}</h4>
              <small style="color:#b45309; font-weight:700;">${p.email}</small>
            </div>
          </div>

          ${approvedAll.length > 0 ? `
            <div style="margin-bottom:8px;">
              <select onchange="if(this.value) linkPendingGmailToExistingProfile('${p.id}', this.value);" class="input-ctrl" style="font-size:11.5px; padding:4px 8px;">
                <option value="">-- Link to Pre-Created Profile --</option>
                ${profileOptions}
              </select>
            </div>
          ` : ''}

          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
            <button type="button" onclick="approvePendingTeacher('${p.id}', 'school')" style="background:#16a34a; color:#fff; border:none; padding:5px 9px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">Approve School</button>
            <button type="button" onclick="approvePendingTeacher('${p.id}', 'coaching')" style="background:#2563eb; color:#fff; border:none; padding:5px 9px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">Approve Coaching</button>
            <button type="button" onclick="approvePendingTeacher('${p.id}', 'both')" style="background:#0f172a; color:#fbbf24; border:none; padding:5px 9px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">Approve Both</button>
            <button type="button" onclick="deleteFacultyMember('${p.id}')" class="btn-sm-danger" style="padding:5px 8px; font-size:11px; cursor:pointer;"><i class="fa fa-times"></i></button>
          </div>
        </div>
      `).join("");
    } else {
      pendingBox.style.display = "none";
    }
  }

  // 2. Render Approved Faculty Profiles
  const grid = document.getElementById("adminFacultyDirectoryGrid");
  if (!grid) return;

  const filterCat = document.getElementById("filterFacultyCategory") ? document.getElementById("filterFacultyCategory").value : "all";
  let approved = approvedAll;

  if (filterCat !== "all") {
    approved = approved.filter(t => (t.institute || "school") === filterCat);
  }

  if (approved.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:24px; color:#64748b;">Is category mein abhi koi faculty profile save nahi hai. Upar form se Director, Principal ya Teacher profile banayein.</div>';
    return;
  }

  const catLabels = {
    school: { text: "Assent Public School", bg: "#dbeafe", color: "#1e40af" },
    coaching: { text: "AK Learning Point", bg: "#fef3c7", color: "#92400e" },
    both: { text: "School + Coaching", bg: "#dcfce7", color: "#15803d" }
  };

  grid.innerHTML = approved.map(t => {
    const badge = catLabels[t.institute || "school"] || catLabels.school;
    const photo = t.photo || ("https://api.dicebear.com/7.x/bottts/svg?seed=" + encodeURIComponent(t.name));
    const linkedStatus = t.email ? `<small style="color:#15803d;"><b>Gmail Linked:</b> ${t.email}</small><br>` : `<small style="color:#d97706;"><b>Gmail:</b> Not logged in yet</small><br>`;
    return `
      <div class="student-manage-card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
            <span style="background:${badge.bg}; color:${badge.color}; font-size:10.5px; font-weight:800; padding:3px 8px; border-radius:12px;">${badge.text}</span>
            <span style="font-size:11px; font-weight:700; color:#475569;">${t.designation || 'Teacher'}</span>
          </div>
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
            <img src="${photo}" style="width:48px; height:54px; border-radius:8px; object-fit:cover; border:1px solid #cbd5e1;">
            <div>
              <h4 style="margin:0; font-size:14px;">${t.name}</h4>
              <small style="color:#1e3a8a; font-weight:700;">${t.subject || 'All Subjects'}</small>
            </div>
          </div>
          ${linkedStatus}
          <small><b>Classes:</b> ${t.classes || 'All'}</small><br>
          ${t.mobile ? `<small><b>Mobile:</b> ${t.mobile}</small>` : ''}
        </div>
        <div style="display:flex; gap:8px; margin-top:10px;">
          <button type="button" onclick="editFacultyMember('${t.id}')" class="btn-sm-socket" style="flex:1; padding:5px; cursor:pointer;"><i class="fa fa-edit"></i> Edit Profile</button>
          <button type="button" onclick="deleteFacultyMember('${t.id}')" class="btn-sm-danger" style="padding:5px 10px; cursor:pointer;"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    `;
  }).join("");
}

// 8. Study Video Lecture Management
async function addStudyVideo() {
  const title = document.getElementById("vidTitle").value.trim();
  const group = document.getElementById("vidClass").value;
  let url = document.getElementById("vidUrl").value.trim();

  if (!title || !url) {
    alert("Please provide both Video Title and YouTube Link/ID.");
    return;
  }

  let videoId = url;
  if (url.includes("v=")) {
    videoId = url.split("v=")[1].split("&")[0];
  } else if (url.includes("youtu.be/")) {
    videoId = url.split("youtu.be/")[1].split("?")[0];
  }

  const vidObj = {
    id: "vid_" + Date.now(),
    title: title,
    group: group,
    videoId: videoId
  };

  if (window.SchoolDB && typeof SchoolDB.saveVideoCloud === "function") {
    await SchoolDB.saveVideoCloud(vidObj);
  }

  document.getElementById("vidTitle").value = "";
  document.getElementById("vidUrl").value = "";

  alert("✅ Video Lecture Saved & Published to School Feed!");
}

// 9. Organised Question Papers Folder (Session -> Term -> Class + Session Box)
async function getAllSavedQuestionPapers() {
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem("aps_saved_question_papers") || "[]");
  } catch (e) {}

  if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
    try {
      const snap = await SchoolDB.getFirestore().collection("school_question_papers").get();
      const cloud = [];
      snap.forEach(doc => cloud.push(doc.data()));
      if (cloud.length > 0) {
        list = cloud;
        localStorage.setItem("aps_saved_question_papers", JSON.stringify(list));
      }
    } catch (e) {}
  }
  return list;
}

async function renderSavedPapersFolder() {
  const grid = document.getElementById("teacherSavedPapersGrid");
  if (!grid) return;

  const statusFilter = document.getElementById("qpFolderStatusFilter").value;
  const sessionFilter = document.getElementById("qpFolderSessionFilter").value;
  const termFilter = document.getElementById("qpFolderTermFilter").value;
  const classFilter = document.getElementById("qpFolderClassFilter").value;

  let papers = await getAllSavedQuestionPapers();

  papers = papers.filter(p => {
    const isArch = Boolean(p.archived);
    if (statusFilter === "active" && isArch) return false;
    if (statusFilter === "archived" && !isArch) return false;
    if (sessionFilter !== "all" && (p.session || "2026-27") !== sessionFilter) return false;
    if (termFilter !== "all" && (p.term || "") !== termFilter) return false;
    if (classFilter !== "all" && (p.className || "") !== classFilter) return false;
    return true;
  });

  if (papers.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:28px; color:#64748b;">
      <i class="fa fa-folder-open" style="font-size:30px; margin-bottom:8px;"></i>
      <p>Is folder mein abhi koi saved question paper nahi hai.</p>
    </div>`;
    return;
  }

  grid.innerHTML = papers.map(p => {
    const archBtnText = p.archived ? "Restore from Box" : "Move to Session Box";
    return `
      <div class="student-manage-card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
            <span class="roll-badge">${p.session || "2026-27"}</span>
            <span class="reg-badge">${p.term || "Term-II"}</span>
          </div>
          <h4 style="margin:4px 0; color:#0f172a;">${p.className} — ${p.subject}</h4>
          <small><b>Full Marks:</b> ${p.marks || 100} | <b>Time:</b> ${p.time || "2 Hours"}</small><br>
          <small style="color:#64748b;">Updated: ${p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : "Saved"}</small>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:10px;">
          <a href="question-paper.html?editPaperId=${encodeURIComponent(p.id)}" class="btn-gold" style="flex:1; text-align:center; text-decoration:none; padding:6px 10px; font-size:12px;"><i class="fa fa-edit"></i> Open / Print</a>
          <button type="button" onclick="togglePaperArchive('${p.id}', ${!p.archived})" class="btn-sm-socket" style="padding:6px 8px; font-size:11px; cursor:pointer;" title="${archBtnText}"><i class="fa fa-box-archive"></i></button>
          <button type="button" onclick="deleteSavedQuestionPaperAdmin('${p.id}')" class="btn-sm-danger" style="padding:6px 8px; font-size:11px; cursor:pointer;"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    `;
  }).join("");
}

async function togglePaperArchive(paperId, archiveState) {
  let list = await getAllSavedQuestionPapers();
  const idx = list.findIndex(p => p.id === paperId);
  if (idx === -1) return;
  list[idx].archived = archiveState;
  localStorage.setItem("aps_saved_question_papers", JSON.stringify(list));

  if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
    try {
      await SchoolDB.getFirestore().collection("school_question_papers").doc(paperId).set({ archived: archiveState }, { merge: true });
    } catch (e) {}
  }
  renderSavedPapersFolder();
}

async function archiveEntireSessionToBox() {
  const sessToBox = prompt("Kis Session ke sabhi papers ko Session Box me store karna hai? (e.g. 2026-27)", "2026-27");
  if (!sessToBox) return;

  let list = await getAllSavedQuestionPapers();
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    if ((list[i].session || "2026-27") === sessToBox.trim() && !list[i].archived) {
      list[i].archived = true;
      count++;
      if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
        try {
          await SchoolDB.getFirestore().collection("school_question_papers").doc(list[i].id).set({ archived: true }, { merge: true });
        } catch (e) {}
      }
    }
  }
  localStorage.setItem("aps_saved_question_papers", JSON.stringify(list));
  alert(`📦 Session ${sessToBox} ke ${count} question papers ko Session Box me archive kar diya gaya!`);
  renderSavedPapersFolder();
}

async function deleteSavedQuestionPaperAdmin(paperId) {
  if (!confirm("Kya aap is question paper ko permanently delete karna chahte hain?")) return;
  let list = (await getAllSavedQuestionPapers()).filter(p => p.id !== paperId);
  localStorage.setItem("aps_saved_question_papers", JSON.stringify(list));
  if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
    try {
      await SchoolDB.getFirestore().collection("school_question_papers").doc(paperId).delete();
    } catch (e) {}
  }
  renderSavedPapersFolder();
}
