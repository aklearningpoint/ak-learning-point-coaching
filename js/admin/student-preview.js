// =========================================================================
// MODULE: Admin Read-Only Student Dashboard Preview
// File: js/admin/student-preview.js
// =========================================================================

async function openAdminStudentPreviewView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var students = getAdminData("ak_tuition_ledger", []);
  if (typeof db !== "undefined" && db) {
    try {
      var snap = await db.collection("student_profiles").get();
      snap.forEach(function(doc) {
        var d = doc.data();
        if (!students.some(function(x) { return (x.email && x.email === d.email) || (x.mobile && x.mobile === d.mobile); })) {
          students.push(d);
        }
      });
    } catch (e) {}
  }

  var listHtml = students.length === 0
    ? '<p style="color:#64748b; font-size:0.84rem;">No registered student profiles found yet. You can still launch a sample student preview below.</p>'
    : students.map(function(st, idx) {
        var sName = st.name || st.Name || st.studentName || "Student " + (idx + 1);
        var sClass = st.className || st.Class || st.studentClass || "Class";
        var sEmail = st.email || "Not linked";
        var sMobile = st.mobile || st.Mobile || "N/A";
        return '<div style="background:white; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
          '<div>' +
            '<strong style="color:#0f172a; font-size:0.92rem;">' + sName + '</strong> <span style="background:#eff6ff; color:#1d4ed8; font-size:0.7rem; font-weight:700; padding:2px 7px; border-radius:6px;">' + sClass + '</span>' +
            '<div style="font-size:0.75rem; color:#64748b; margin-top:2px;">Email: ' + sEmail + ' • Mobile: ' + sMobile + '</div>' +
          '</div>' +
          '<button type="button" onclick="launchStudentReadOnlyPreview(\'' + encodeURIComponent(JSON.stringify(st)) + '\')" style="background:#059669; color:white; border:none; padding:7px 12px; border-radius:8px; font-size:0.76rem; font-weight:700; cursor:pointer; white-space:nowrap;">' +
            '<i class="fas fa-eye"></i> View Dashboard' +
          '</button>' +
        '</div>';
      }).join("");

  container.innerHTML = buildSubViewTopBar("Student Dashboard Preview (Read-Only)", currentAdminBottomTab) +
    '<div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:12px; padding:12px; margin-bottom:12px; font-size:0.8rem; color:#065f46;">' +
      '<i class="fas fa-shield-alt"></i> <strong>Safe Read-Only Mode:</strong> Inspect any student\'s dashboard directly on your screen. Editing, fee updates, and test submissions are automatically locked during preview.' +
    '</div>' +
    '<div style="margin-bottom:12px;">' +
      '<button type="button" onclick="launchStudentReadOnlyPreview(\'' + encodeURIComponent(JSON.stringify({ name: "Demo Student", className: "Class 10", email: "demo.student@aklearningpoint.com", mobile: "9999999999" })) + '\')" style="width:100%; background:#0f172a; color:#fbbf24; border:none; padding:11px; border-radius:10px; font-weight:800; font-size:0.84rem; cursor:pointer;">' +
        '<i class="fas fa-user-check"></i> Open Sample Student View' +
      '</button>' +
    '</div>' +
    listHtml;
}

function launchStudentReadOnlyPreview(encodedStudentJson) {
  try {
    var profile = JSON.parse(decodeURIComponent(encodedStudentJson));
    window.isAdminStudentPreview = true;
    window.previewStudentProfile = profile;

    var bar = document.getElementById("adminPreviewBanner");
    var label = document.getElementById("adminPreviewLabel");
    if (bar) bar.style.display = "flex";
    if (label) {
      label.innerHTML = '<i class="fas fa-eye"></i> Previewing: ' + (profile.name || profile.Name || "Student") + ' (Read-Only)';
    }

    var dv = document.getElementById("dynamicView");
    if (dv) dv.innerHTML = "";

    if (typeof openStudentAccountModal === "function") {
      openStudentAccountModal(profile);
    } else {
      alert("Student portal module is loading. Please try again.");
    }
  } catch (e) {
    alert("Unable to open student preview: " + e.message);
  }
}
