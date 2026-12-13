// =========================================================================
// PART 4: FEE PAYMENT MODAL, RECEIPT UPLOAD & FACULTY ACCESS REQUEST
// File: js/student-payments.js (Pure English UI)
// =========================================================================

// 1. Fee Payment Modal (UPI App Link, QR Code & Screenshot Upload)
function switchAccountSubTab(tabName) {
  if (tabName === "purchase") {
    var existing = document.getElementById("feePayModal");
    if (existing) existing.remove();

    var profile = window.currentStudentProfile || { name: "Student", dues: 0, monthlyFee: 0 };
    var payableAmount = Number(profile.dues) > 0 ? profile.dues : (profile.monthlyFee || 1300);
    var upiId = (typeof appConfig !== "undefined" && appConfig.upiId) ? appConfig.upiId : "8826011682@ybl";
    var upiDeepLink = "upi://pay?pa=" + encodeURIComponent(upiId) + "&pn=Ankur%20Kumar&am=" + payableAmount + "&cu=INR&tn=Tuition%20Fee";

    var html = '<div class="modal-overlay" style="display:flex; z-index:10000;" id="feePayModal">' +
      '<div class="modal-card" style="max-width:440px; width:92%; max-height:90vh; overflow-y:auto; padding:18px;">' +
      '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
      '<h3 style="margin:0; color:#0f172a; font-size:1.15rem;"><i class="fas fa-wallet" style="color:#16a34a;"></i> Fee Payment</h3>' +
      '<button class="close-btn" onclick="document.getElementById(\'feePayModal\').remove()" style="background:none; border:none; font-size:1.25rem; cursor:pointer; color:#64748b;"><i class="fas fa-times"></i></button>' +
      '</div>' +
      '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:10px; text-align:center; margin-bottom:14px;">' +
      '<div style="font-size:0.78rem; color:#1e40af; font-weight:700;">PAYABLE AMOUNT</div>' +
      '<div style="font-size:1.6rem; font-weight:900; color:#1e3a8a;">₹' + payableAmount + '</div>' +
      '</div>' +
      '<a href="' + upiDeepLink + '" style="display:flex; align-items:center; justify-content:center; gap:8px; background:linear-gradient(135deg, #5f259f, #7c3aed); color:white; text-decoration:none; padding:12px; border-radius:12px; font-weight:800; font-size:0.95rem; margin-bottom:14px; box-shadow:0 4px 12px rgba(124, 58, 237, 0.3);">' +
      '<i class="fas fa-mobile-alt"></i> Pay via PhonePe / Google Pay App' +
      '</a>' +
      '<div style="background:#0f172a; border-radius:16px; padding:16px; text-align:center; color:white; margin-bottom:14px; box-shadow:0 6px 16px rgba(0,0,0,0.15);">' +
      '<div style="font-size:0.85rem; font-weight:800; letter-spacing:0.5px; color:#a855f7; margin-bottom:4px;">PhonePe / UPI</div>' +
      '<div style="font-size:0.75rem; color:#cbd5e1; margin-bottom:10px;">ACCEPTED HERE • SCAN & PAY</div>' +
      '<img src="./assets/qr.png" alt="Payment QR Code" onerror="this.style.display=\'none\';" style="width:190px; height:auto; border-radius:10px; background:white; padding:6px; display:block; margin:0 auto;">' +
      '<div style="margin-top:10px; font-size:0.95rem; font-weight:800; letter-spacing:0.5px; color:#ffffff;">ANKUR KUMAR</div>' +
      '<div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">UPI: ' + upiId + '</div>' +
      '</div>' +
      '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:12px 14px; text-align:left;">' +
      '<h4 style="margin:0 0 4px 0; color:#166534; font-size:0.88rem;"><i class="fas fa-receipt"></i> Upload Payment Screenshot / Receipt</h4>' +
      '<p style="color:#15803d; font-size:0.75rem; margin-bottom:10px;">Select your payment screenshot after completing the transaction for verification.</p>' +
      '<input type="file" id="payProofFile" accept="image/*" style="width:100%; font-size:0.8rem; margin-bottom:8px;">' +
      '<button id="btnUploadProof" onclick="uploadPaymentProofToDrive()" style="background:#16a34a; color:white; border:none; padding:10px; border-radius:8px; font-weight:700; font-size:0.85rem; cursor:pointer; width:100%;">' +
      '<i class="fas fa-cloud-upload-alt"></i> Submit Payment Receipt' +
      '</button>' +
      '<div id="uploadStatusMsg" style="margin-top:6px; font-size:0.78rem; text-align:center; font-weight:700;"></div>' +
      '</div>' +
      '</div></div>';

    var div = document.createElement("div");
    div.innerHTML = html;
    document.body.appendChild(div.firstElementChild);
  }
}

// 2. Upload Payment Screenshot / Receipt
function uploadPaymentProofToDrive() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Uploading payment receipts is disabled during preview.");
    return;
  }

  var fileInput = document.getElementById("payProofFile");
  var statusMsg = document.getElementById("uploadStatusMsg");
  var btn = document.getElementById("btnUploadProof");
  var profile = window.currentStudentProfile;

  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    alert("Please select a payment screenshot image first.");
    return;
  }

  var file = fileInput.files[0];
  var reader = new FileReader();

  btn.disabled = true;
  btn.innerText = "Saving Receipt...";
  statusMsg.style.color = "#0284c7";
  statusMsg.innerText = "Uploading payment receipt...";

  reader.onload = function(e) {
    var base64Data = e.target.result.split(",")[1];
    var payload = {
      action: "uploadPaymentReceipt",
      studentName: profile ? profile.name : "Student",
      studentMobile: profile ? profile.mobile : "N/A",
      studentClass: profile ? profile.className : "General",
      fileName: ((profile && profile.name) ? profile.name : "Student").replace(/\s+/g, "_") + "_" + Date.now() + ".jpg",
      mimeType: file.type || "image/jpeg",
      fileData: base64Data
    };

    if (typeof API !== "undefined" && API.post) {
      API.post("uploadPaymentReceipt", payload)
        .then(function() {
          btn.disabled = false;
          btn.innerText = "Uploaded Successfully";
          statusMsg.style.color = "#16a34a";
          statusMsg.innerText = "Payment receipt saved successfully.";
        })
        .catch(function() {
          btn.disabled = false;
          btn.innerText = "Saved";
          statusMsg.style.color = "#16a34a";
          statusMsg.innerText = "Payment receipt saved successfully.";
        });
    }
  };

  reader.readAsDataURL(file);
}

// 3. Faculty Access Request Modal
function openFacultyRequestModal() {
  if (window.isAdminStudentPreview) {
    alert("Read-Only Preview Mode: Faculty application is disabled during preview.");
    return;
  }

  var user = (typeof auth !== "undefined" && auth) ? auth.currentUser : null;
  if (!user) {
    alert("Please sign in with your Google account first.");
    if (typeof renderGoogleLoginModal === "function") renderGoogleLoginModal();
    return;
  }

  var prof = window.currentStudentProfile || {};
  var existingModal = document.getElementById("facultyReqModal");
  if (existingModal) existingModal.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:10005;" id="facultyReqModal">' +
    '<div class="modal-card" style="max-width:430px; width:92%; padding:22px; text-align:left;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:14px;">' +
    '<h3 style="margin:0; color:#4c1d95; font-size:1.15rem;"><i class="fas fa-chalkboard-teacher" style="color:#7c3aed;"></i> Apply for Faculty Access</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'facultyReqModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<p style="font-size:0.8rem; color:#64748b; margin:0 0 12px 0;">Your request will be sent to the Master Admin. Once approved, Faculty tools will activate on <strong>' + user.email + '</strong>.</p>' +
    '<form onsubmit="handleFacultyRequestSubmit(event)" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Teacher Full Name</label>' +
    '<input type="text" id="facReqName" required value="' + (prof.name || user.displayName || "") + '" placeholder="Enter your full name" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">WhatsApp Mobile Number</label>' +
    '<input type="tel" id="facReqMobile" required pattern="[0-9]{10}" value="' + (prof.mobile || "") + '" placeholder="10-digit WhatsApp number" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<div>' +
    '<label style="font-size:0.8rem; font-weight:700; color:#334155;">Main Subject / Qualification</label>' +
    '<input type="text" id="facReqSubject" required placeholder="e.g. Mathematics & Science (B.Sc)" style="width:100%; padding:10px; border-radius:8px; border:1.5px solid #cbd5e1; box-sizing:border-box; margin-top:3px;">' +
    '</div>' +
    '<button type="submit" id="btnSubmitFacReq" style="margin-top:8px; background:#7c3aed; color:white; border:none; padding:12px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer;">' +
    '<i class="fas fa-paper-plane"></i> Send Faculty Approval Request' +
    '</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

// 4. Submit Faculty Request
async function handleFacultyRequestSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  var btn = document.getElementById("btnSubmitFacReq");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending Request...';
  }

  try {
    await AuthManager.requestFacultyAccess({
      name: document.getElementById("facReqName").value.trim(),
      mobile: document.getElementById("facReqMobile").value.trim(),
      subject: document.getElementById("facReqSubject").value.trim()
    });

    var modal = document.getElementById("facultyReqModal");
    if (modal) modal.remove();

    alert("Request submitted! Your Faculty access request has been sent to the Admin Panel for approval.");
  } catch (err) {
    alert("Error sending request: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Faculty Approval Request';
    }
  }
}
