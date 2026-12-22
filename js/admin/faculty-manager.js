// =========================================================================
// MODULE: Faculty Profiles & Gmail Access Approvals
// File: js/admin/faculty-manager.js
// =========================================================================

var unifiedFacultyCache = [];

function openAdminFacultyView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;
  container.innerHTML = buildSubViewTopBar("Faculty Profiles & Approvals", currentAdminBottomTab) + '<div id="embeddedFacultyHost"></div>';
  renderFacultyManagementSection(document.getElementById("embeddedFacultyHost"));
}

function compressAdminFacultyPhoto(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 240, maxH = 280;
        var w = img.width, h = img.height;
        if (w > h && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        else if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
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

async function renderFacultyManagementSection(container) {
  if (!container) return;

  container.innerHTML =
    '<div id="adminPendingFacultyBox" style="display:none; background:#fffbeb; border:1.5px solid #f59e0b; border-radius:16px; padding:14px; margin-bottom:14px;">' +
      '<h4 style="margin:0 0 10px 0; color:#92400e; font-size:0.95rem;"><i class="fas fa-bell"></i> Pending Faculty Login Requests</h4>' +
      '<div id="adminPendingFacultyList"></div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; padding:16px; border-radius:16px; margin-bottom:14px;">' +
      '<h3 id="admFacFormHeading" style="color:#0f172a; margin:0 0 10px 0; font-size:1.02rem;"><i class="fas fa-user-plus" style="color:#6d28d9;"></i> Create / Edit Coaching Faculty Profile</h3>' +
      '<input type="hidden" id="admFacEditId" value="">' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Full Name *</label><input type="text" id="admFacName" placeholder="e.g. Ankur Kumar" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Gmail Address</label><input type="email" id="admFacEmail" placeholder="faculty@gmail.com" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Designation</label>' +
          '<select id="admFacDesig" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;">' +
            '<option value="Director">Director</option>' +
            '<option value="Senior Faculty">Senior Faculty</option>' +
            '<option value="Subject Specialist" selected>Subject Specialist</option>' +
            '<option value="Assistant Teacher">Assistant Teacher</option>' +
          '</select>' +
        '</div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Assigned Classes</label><input type="text" id="admFacClasses" placeholder="e.g. Class 8 to 12" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Subjects</label><input type="text" id="admFacSubject" placeholder="e.g. Mathematics, Science" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
        '<div><label style="font-size:0.78rem; font-weight:700;">Mobile Number</label><input type="tel" id="admFacMobile" placeholder="10-digit number" style="width:100%; padding:9px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box;"></div>' +
      '</div>' +

      '<div style="margin-bottom:12px;">' +
        '<label style="font-size:0.78rem; font-weight:700;">Profile Photo</label>' +
        '<input type="file" id="admFacPhoto" accept="image/*" style="width:100%; padding:6px; border-radius:8px; border:1px solid #cbd5e1; box-sizing:border-box; font-size:0.78rem;">' +
      '</div>' +

      '<div style="display:flex; gap:8px;">' +
        '<button type="button" onclick="saveAdminFacultyProfile()" style="flex:1; background:#6d28d9; color:white; border:none; padding:10px; border-radius:8px; font-weight:800; cursor:pointer;"><i class="fas fa-save"></i> Save Faculty Profile</button>' +
        '<button type="button" id="btnCancelAdmFacEdit" onclick="resetAdminFacultyForm()" style="display:none; background:#fee2e2; color:#dc2626; border:none; padding:10px 14px; border-radius:8px; font-weight:700; cursor:pointer;">Cancel</button>' +
      '</div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%; padding:16px; border-radius:16px;">' +
      '<h3 style="color:#0f172a; margin:0 0 12px 0; font-size:1.02rem;"><i class="fas fa-users" style="color:#1e3a8a;"></i> Authorized Coaching Faculty</h3>' +
      '<div id="facultyRequestsListBox"><p style="text-align:center; padding:16px; color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading profiles...</p></div>' +
    '</div>';

  await loadUnifiedFacultyDirectory();
}

async function loadUnifiedFacultyDirectory() {
  var list = [];
  if (typeof db !== "undefined" && db) {
    try {
      var snap = await db.collection("school_teachers").get();
      snap.forEach(function(doc) { list.push(doc.data()); });
    } catch (e) {}
  }
  if (list.length === 0) {
    list = getAdminData("ak_school_teachers", []);
  } else {
    setAdminData("ak_school_teachers", list);
  }
  unifiedFacultyCache = list;

  var pendingBox = document.getElementById("adminPendingFacultyBox");
  var pendingListEl = document.getElementById("adminPendingFacultyList");
  var pendingItems = list.filter(function(t) { return t.status === "PENDING"; });
  var approvedItems = list.filter(function(t) { return t.status !== "PENDING"; });

  if (pendingBox && pendingListEl) {
    if (pendingItems.length > 0) {
      pendingBox.style.display = "block";
      pendingListEl.innerHTML = pendingItems.map(function(p) {
        return '<div style="background:white; border:1px solid #fcd34d; border-left:4px solid #f59e0b; border-radius:10px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
          '<div><strong style="color:#0f172a;">' + p.name + '</strong><br><small style="color:#b45309; font-weight:700;">' + p.email + '</small></div>' +
          '<div style="display:flex; gap:6px;">' +
            '<button onclick="approveAdminPendingGmail(\'' + p.id + '\')" style="background:#16a34a; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:0.74rem; font-weight:700; cursor:pointer;">Approve Access</button>' +
            '<button onclick="deleteAdminFacultyProfile(\'' + p.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
          '</div>' +
        '</div>';
      }).join("");
    } else {
      pendingBox.style.display = "none";
    }
  }

  var box = document.getElementById("facultyRequestsListBox");
  if (!box) return;

  if (approvedItems.length === 0) {
    box.innerHTML = '<div style="text-align:center; padding:20px; color:#64748b; background:#f8fafc; border-radius:10px;">No faculty profiles saved yet.</div>';
    return;
  }

  box.innerHTML = approvedItems.map(function(t) {
    var photo = t.photo || ("https://api.dicebear.com/7.x/initials/svg?seed=" + encodeURIComponent(t.name || "T"));
    return '<div style="border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:10px; background:white; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '<div style="display:flex; align-items:center; gap:10px;">' +
        '<img src="' + photo + '" style="width:48px; height:54px; border-radius:8px; object-fit:cover; border:1px solid #cbd5e1;">' +
        '<div>' +
          '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
            '<strong style="color:#0f172a; font-size:0.95rem;">' + t.name + '</strong>' +
            '<span style="background:#fef3c7; color:#92400e; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:8px;">' + (t.designation || "Faculty") + '</span>' +
          '</div>' +
          '<div style="font-size:0.78rem; color:#475569; margin-top:3px;">' +
            (t.email ? "Email: " + t.email + " • " : "") +
            "Classes: " + (t.classes || "All") + " • " + (t.subject || "All") +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex; gap:6px;">' +
        '<button onclick="editAdminFacultyProfile(\'' + t.id + '\')" style="background:#eff6ff; color:#1d4ed8; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-edit"></i> Edit</button>' +
        '<button onclick="deleteAdminFacultyProfile(\'' + t.id + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 10px; border-radius:8px; font-weight:700; font-size:0.78rem; cursor:pointer;"><i class="fas fa-trash"></i></button>' +
      '</div>' +
    '</div>';
  }).join("");
}

async function saveAdminFacultyProfile() {
  var editId = document.getElementById("admFacEditId").value.trim();
  var name = document.getElementById("admFacName").value.trim();
  var email = document.getElementById("admFacEmail").value.toLowerCase().trim();
  var designation = document.getElementById("admFacDesig").value;
  var classes = document.getElementById("admFacClasses").value.trim() || "All Classes";
  var subject = document.getElementById("admFacSubject").value.trim() || "All Subjects";
  var mobile = document.getElementById("admFacMobile").value.trim();
  var photoInput = document.getElementById("admFacPhoto");

  if (!name) {
    alert("Please enter the faculty member's full name.");
    return;
  }

  var existing = editId ? unifiedFacultyCache.find(function(x) { return String(x.id) === String(editId); }) : null;
  var photoUrl = (existing && existing.photo) ? existing.photo : ("https://api.dicebear.com/7.x/initials/svg?seed=" + encodeURIComponent(name));

  if (photoInput && photoInput.files && photoInput.files[0]) {
    var compressed = await compressAdminFacultyPhoto(photoInput.files[0]);
    if (compressed) photoUrl = compressed;
  }

  var docId = editId || (email ? ("gmail_" + email.replace(/[^a-z0-9]/g, "_")) : ("fac_" + Date.now()));
  var profileObj = {
    id: docId,
    name: name,
    email: email,
    designation: designation,
    institute: "coaching",
    classes: classes,
    subject: subject,
    mobile: mobile,
    photo: photoUrl,
    status: "APPROVED",
    updatedAt: Date.now()
  };

  if (typeof db !== "undefined" && db) {
    await db.collection("school_teachers").doc(docId).set(profileObj, { merge: true });
    if (email && typeof API !== "undefined" && API.updateFacultyPermission) {
      await API.updateFacultyPermission(email, name, subject, true);
    }
  }

  resetAdminFacultyForm();
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
  alert("Faculty profile and permissions saved successfully.");
}

function editAdminFacultyProfile(facId) {
  var t = unifiedFacultyCache.find(function(x) { return String(x.id) === String(facId); });
  if (!t) return;
  document.getElementById("admFacEditId").value = t.id;
  document.getElementById("admFacFormHeading").innerHTML = '<i class="fas fa-edit" style="color:#6d28d9;"></i> Editing: ' + t.name;
  document.getElementById("admFacName").value = t.name || "";
  document.getElementById("admFacEmail").value = t.email || "";
  document.getElementById("admFacDesig").value = t.designation || "Subject Specialist";
  document.getElementById("admFacClasses").value = t.classes || "";
  document.getElementById("admFacSubject").value = t.subject || "";
  document.getElementById("admFacMobile").value = t.mobile || "";
  document.getElementById("btnCancelAdmFacEdit").style.display = "inline-block";
}

function resetAdminFacultyForm() {
  document.getElementById("admFacEditId").value = "";
  document.getElementById("admFacFormHeading").innerHTML = '<i class="fas fa-user-plus" style="color:#6d28d9;"></i> Create / Edit Coaching Faculty Profile';
  document.getElementById("admFacName").value = "";
  document.getElementById("admFacEmail").value = "";
  document.getElementById("admFacDesig").value = "Subject Specialist";
  document.getElementById("admFacClasses").value = "";
  document.getElementById("admFacSubject").value = "";
  document.getElementById("admFacMobile").value = "";
  document.getElementById("admFacPhoto").value = "";
  document.getElementById("btnCancelAdmFacEdit").style.display = "none";
}

async function approveAdminPendingGmail(reqId) {
  var req = unifiedFacultyCache.find(function(x) { return String(x.id) === String(reqId); });
  if (!req) return;
  req.status = "APPROVED";
  req.institute = "coaching";
  req.updatedAt = Date.now();

  if (typeof db !== "undefined" && db) {
    await db.collection("school_teachers").doc(reqId).set(req, { merge: true });
    if (req.email && typeof API !== "undefined" && API.updateFacultyPermission) {
      await API.updateFacultyPermission(req.email, req.name, req.subject || "All", true);
    }
  }
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
  alert("Access approved for " + req.name + ".");
}

async function deleteAdminFacultyProfile(facId) {
  if (!confirm("Are you sure you want to delete this faculty profile?")) return;
  if (typeof db !== "undefined" && db) {
    try { await db.collection("school_teachers").doc(String(facId)).delete(); } catch (e) {}
  }
  await loadUnifiedFacultyDirectory();
  refreshAdminLiveKpis();
}
