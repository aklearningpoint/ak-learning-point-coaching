// =========================================================================
// MODULE: Security, UPI Setup, Logo & Cloud Config
// File: js/admin/security-upi.js
// =========================================================================

function openAdminSecurityBrandingView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var html = buildSubViewTopBar("UPI Setup, Logo & Passwords", "settings") +
    '<div class="modal-card" style="max-width:100%; border-radius:16px;">' +
    '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px; margin-bottom:14px;">' +
    '<h4 style="margin:0 0 8px 0; color:#1e3a8a; font-size:0.92rem;"><i class="fas fa-qrcode"></i> Tuition & Live Class UPI Settings</h4>' +
    '<div class="form-group"><label style="font-size:0.8rem;">Official UPI ID (e.g. aklearning@upi)</label><input type="text" id="cfgUpiId" value="' + (appConfig.upiId || "") + '" placeholder="yourname@upi"></div>' +
    '<div class="form-group" style="margin-bottom:0;"><label style="font-size:0.8rem;">Payment QR Image Link (Optional)</label><input type="url" id="cfgUpiQr" value="' + (appConfig.upiQrUrl || "") + '" placeholder="https://..."></div>' +
    '</div>' +

    '<div class="form-group">' +
    '<label>Upload App Logo</label>' +
    '<input type="file" id="adminLogoFileInput" accept="image/*" onchange="previewAndStoreLogo(this)">' +
    '<div style="margin-top:8px; display:flex; align-items:center; gap:12px;">' +
    '<img id="logoPreviewImg" src="' + (appConfig.logoData || "./assets/icon-192.png") + '" style="width:54px; height:54px; border-radius:50%; border:2px solid #cbd5e1; object-fit:cover;">' +
    '<small id="logoUploadStatus" style="color:#64748b;">Ready</small>' +
    '</div>' +
    '</div>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label>Admin Backup Password</label><input type="text" id="cfgAdminPass" value="' + appConfig.adminPass + '"></div>' +
    '<div class="form-group"><label>Tuition Batch Passkey</label><input type="text" id="cfgTuitionPass" value="' + appConfig.tuitionPass + '"></div>' +
    '</div>' +

    '<button class="btn-primary" id="btnSaveConfig" onclick="saveAdminSecurityConfig()"><i class="fas fa-cloud-upload-alt"></i> Save Settings to Cloud</button>' +
    '</div>';

  container.innerHTML = html;
}

function previewAndStoreLogo(input) {
  if (input.files && input.files[0]) {
    var status = document.getElementById("logoUploadStatus");
    if (status) status.innerText = "Optimizing image...";

    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxDim = 160;
        var width = img.width;
        var height = img.height;
        if (width > height && width > maxDim) { height *= maxDim / width; width = maxDim; }
        else if (height > maxDim) { width *= maxDim / height; height = maxDim; }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        var compressedBase64 = canvas.toDataURL("image/png");
        appConfig.logoData = compressedBase64;
        applyLogoToUI(compressedBase64);
        if (status) status.innerHTML = "<span style='color:#16a34a;'>Logo ready. Click 'Save Settings to Cloud' below.</span>";
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

async function saveAdminSecurityConfig() {
  var saveBtn = document.getElementById("btnSaveConfig");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = "<i class='fas fa-spinner fa-spin'></i> Saving...";
  }

  appConfig.adminPass = document.getElementById("cfgAdminPass").value.trim() || "password";
  appConfig.tuitionPass = document.getElementById("cfgTuitionPass").value.trim() || "pass";
  var upiEl = document.getElementById("cfgUpiId");
  var qrEl = document.getElementById("cfgUpiQr");
  if (upiEl) appConfig.upiId = upiEl.value.trim();
  if (qrEl) appConfig.upiQrUrl = qrEl.value.trim();

  setAdminData("ak_app_config", appConfig);

  try {
    if (typeof API !== "undefined" && API.post) {
      await API.post("saveAppConfig", appConfig);
    }
    alert("Settings saved to cloud successfully.");
  } catch (err) {
    alert("Settings saved locally.");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = "<i class='fas fa-cloud-upload-alt'></i> Save Settings to Cloud";
    }
  }
}
