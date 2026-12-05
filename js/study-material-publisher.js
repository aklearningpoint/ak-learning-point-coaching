// =========================================================================
// STATIC STUDY MATERIAL PUBLISHER (TEXT, PDF, PPT, IMAGE & VIDEO LINKS)
// File: js/study-material-publisher.js (Create New File in root js/ folder)
// =========================================================================

function openTeacherMaterialModal() {
  if (typeof updateTeacherTabAppearance === "function") {
    updateTeacherTabAppearance('material');
  }

  var existing = document.getElementById("teacherMaterialModal");
  if (existing) existing.remove();

  var modalHtml = '<div class="modal-overlay" style="display:flex; z-index:3600;" id="teacherMaterialModal">' +
    '<div class="modal-card" style="max-width:680px; width:92%; max-height:90vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:var(--primary-navy, #0f172a);"><i class="fas fa-book-reader" style="color:#d97706;"></i> Post Study Material</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'teacherMaterialModal\').remove(); if(typeof updateTeacherTabAppearance===\'function\'){updateTeacherTabAppearance(currentTeacherActiveTab);}" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px; display:flex; flex-direction:column; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Material Title / Chapter Topic</label><input type="text" id="matTitle" placeholder="e.g. Chapter 4: Motion and Force Notes" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Class</label><select id="matClass" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="Class 1">Class 1</option><option value="Class 2">Class 2</option><option value="Class 3">Class 3</option><option value="Class 4">Class 4</option><option value="Class 5">Class 5</option><option value="Class 6">Class 6</option><option value="Class 7">Class 7</option><option value="Class 8">Class 8</option><option value="Class 9">Class 9</option><option value="Class 10">Class 10</option><option value="Class 11">Class 11</option><option value="Class 12">Class 12</option></select></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Subject</label><select id="matSubject" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="Science">Science</option><option value="Math">Math</option><option value="Hindi">Hindi</option><option value="English">English</option><option value="S.St">S.St</option><option value="G.K">G.K</option><option value="Computer">Computer</option></select></div>' +
    '</div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Content Format</label><select id="matType" onchange="toggleMaterialInputFields()" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="TEXT">📝 Text Notes</option><option value="PDF">📄 PDF Link</option><option value="PPT">📊 PPT Link</option><option value="IMAGE">🖼️ Image Link</option><option value="VIDEO">🎥 YouTube Link</option></select></div>' +
    '<div class="form-group" id="matUrlContainer" style="display:none;"><label id="matUrlLabel" style="font-size:0.85rem; font-weight:600;">Link</label><input type="url" id="matUrl" placeholder="https://..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div class="form-group" id="matTextContainer"><label style="font-size:0.85rem; font-weight:600;">Notes Content</label><textarea id="matTextContent" rows="6" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></textarea></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Remarks (Optional)</label><input type="text" id="matDesc" placeholder="e.g. Read before test" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;"><button class="nav-pill-btn nav-back-btn" onclick="document.getElementById(\'teacherMaterialModal\').remove(); if(typeof updateTeacherTabAppearance===\'function\'){updateTeacherTabAppearance(currentTeacherActiveTab);}">Cancel</button><button class="btn-primary" style="background:#16a34a; width:auto; padding:6px 18px; margin:0;" onclick="saveTeacherMaterial()"><i class="fas fa-check"></i> Publish Material</button></div>' +
    '</div></div></div>';

  var div = document.createElement("div");
  div.innerHTML = modalHtml;
  document.body.appendChild(div.firstElementChild);
}

function toggleMaterialInputFields() {
  var type = document.getElementById("matType").value;
  var urlGrp = document.getElementById("matUrlContainer");
  var textGrp = document.getElementById("matTextContainer");
  urlGrp.style.display = (type === "TEXT") ? "none" : "block";
  textGrp.style.display = (type === "TEXT") ? "block" : "none";
}

async function saveTeacherMaterial() {
  var title = document.getElementById("matTitle").value.trim();
  var className = document.getElementById("matClass").value;
  var subject = document.getElementById("matSubject").value;
  var type = document.getElementById("matType").value;
  var url = document.getElementById("matUrl") ? document.getElementById("matUrl").value.trim() : "";
  var textContent = document.getElementById("matTextContent") ? document.getElementById("matTextContent").value.trim() : "";
  var desc = document.getElementById("matDesc").value.trim();

  if (!title) { alert("Title bharna zaroori hai!"); return; }
  if (type === "TEXT" && !textContent) { alert("Content likhna zaroori hai!"); return; }
  if (type !== "TEXT" && !url) { alert("Link dalna zaroori hai!"); return; }

  var newMat = {
    id: "mat_" + Date.now(),
    title: title,
    className: className,
    subject: subject,
    type: type,
    url: url,
    content: textContent,
    desc: desc,
    date: new Date().toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }),
    timestamp: new Date().toISOString()
  };

  var materials = (typeof getTeacherData === "function") ? getTeacherData("ak_study_materials", []) : [];
  materials.unshift(newMat);
  if (typeof setTeacherData === "function") {
    setTeacherData("ak_study_materials", materials);
  } else {
    localStorage.setItem("ak_study_materials", JSON.stringify(materials));
  }

  if (typeof API !== "undefined" && API.post) {
    await API.post("saveMaterial", newMat);
  }

  alert("Study Material Firebase par publish ho gaya!");
  var modal = document.getElementById("teacherMaterialModal");
  if (modal) modal.remove();
  if (typeof updateTeacherTabAppearance === "function") {
    updateTeacherTabAppearance(currentTeacherActiveTab);
  }
}
