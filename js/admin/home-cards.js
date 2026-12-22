// =========================================================================
// MODULE: Home Screen 6-Card Banner & Text Controller
// File: js/admin/home-cards.js
// =========================================================================

var HOME_CARD_DEFINITIONS = [
  { key: "card_quizzes", label: "Card 1: Live Mock Tests & Quizzes", defaultTitle: "Live Mock Tests & Quizzes", defaultDesc: "Chapter-wise tests & BSEB/CBSE mock exams" },
  { key: "card_weekend", label: "Card 2: Weekend Paid Live Class", defaultTitle: "Weekend Paid Live Class", defaultDesc: "Request custom live class with chapter photo" },
  { key: "card_locked", label: "Card 3: My Locked Classes", defaultTitle: "My Locked Classes", defaultDesc: "Your password-protected private video classes" },
  { key: "card_notes", label: "Card 4: Study Notes & Mind Maps", defaultTitle: "Study Notes & Mind Maps", defaultDesc: "Download chapter PDFs & formula sheets" },
  { key: "card_leaderboard", label: "Card 5: Leaderboard & Certificates", defaultTitle: "Leaderboard & Certificates", defaultDesc: "View top rankers & download certificates" },
  { key: "card_dashboard", label: "Card 6: Student Dashboard & Fee", defaultTitle: "Student Dashboard & Fee", defaultDesc: "Check attendance, test history & fee records" }
];

function compressCardBannerImage(file) {
  return new Promise(function(resolve) {
    if (!file) return resolve("");
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var maxW = 640, maxH = 360;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = function() { resolve(""); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function openAdminHomeCardsView() {
  var container = document.getElementById("adminContentBody");
  if (!container) return;

  var savedCards = {};
  if (typeof db !== "undefined" && db) {
    try {
      var doc = await db.collection("app_settings").doc("home_cards").get();
      if (doc.exists) savedCards = doc.data() || {};
    } catch (e) {}
  }

  var rowsHtml = HOME_CARD_DEFINITIONS.map(function(c) {
    var item = savedCards[c.key] || {};
    var imgUrl = item.imageUrl || "";
    var title = item.title || c.defaultTitle;
    var desc = item.desc || c.defaultDesc;

    return '<div style="background:white; border:1px solid #cbd5e1; border-radius:14px; padding:14px; margin-bottom:12px;">' +
      '<div style="font-weight:800; font-size:0.9rem; color:#1e3a8a; margin-bottom:8px;">' + c.label + '</div>' +
      '<div style="display:flex; gap:12px; align-items:center; margin-bottom:10px;">' +
        '<div id="previewBox_' + c.key + '" style="width:112px; height:63px; border-radius:10px; background:#f1f5f9; border:1px solid #cbd5e1; overflow:hidden; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' +
          (imgUrl ? '<img src="' + imgUrl + '" style="width:100%; height:100%; object-fit:cover;">' : '<span style="font-size:0.7rem; color:#94a3b8;">Default Icon</span>') +
        '</div>' +
        '<div style="flex:1;">' +
          '<label style="display:inline-block; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:6px 10px; border-radius:8px; font-size:0.76rem; font-weight:700; cursor:pointer; margin-bottom:6px;">' +
            '<i class="fas fa-upload"></i> Upload Banner Image' +
            '<input type="file" accept="image/*" style="display:none;" onchange="handleCardImageFileSelect(\'' + c.key + '\', this)">' +
          '</label>' +
          '<button type="button" onclick="clearCardBannerImage(\'' + c.key + '\')" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 8px; border-radius:8px; font-size:0.74rem; font-weight:700; cursor:pointer; margin-left:6px;">Reset</button>' +
          '<input type="text" id="imgUrl_' + c.key + '" value="' + imgUrl + '" placeholder="Or paste image URL..." onchange="updateCardPreviewFromUrl(\'' + c.key + '\')" style="width:100%; padding:7px 9px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.76rem; box-sizing:border-box;">' +
        '</div>' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
        '<input type="text" id="cardTitle_' + c.key + '" value="' + title + '" placeholder="Card Title" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.8rem; font-weight:700; box-sizing:border-box;">' +
        '<input type="text" id="cardDesc_' + c.key + '" value="' + desc + '" placeholder="Card Subtitle" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.78rem; box-sizing:border-box;">' +
      '</div>' +
    '</div>';
  }).join("");

  container.innerHTML = buildSubViewTopBar("Customize 6 Home Screen Cards", currentAdminBottomTab) +
    '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px; margin-bottom:12px; font-size:0.8rem; color:#1e3a8a;">' +
      '<i class="fas fa-info-circle"></i> Upload 16:9 banner images for your 6 coaching cards. Changes apply immediately to all student devices.' +
    '</div>' +
    rowsHtml +
    '<button type="button" id="btnSaveHomeCards" onclick="saveAdminHomeCardsConfig()" class="btn-primary" style="background:#1e40af; margin-top:4px;">' +
      '<i class="fas fa-save"></i> Save All Card Banners & Titles' +
    '</button>';
}

async function handleCardImageFileSelect(cardKey, input) {
  if (!input.files || !input.files[0]) return;
  var compressed = await compressCardBannerImage(input.files[0]);
  if (!compressed) {
    alert("Failed to process selected image. Please try another file.");
    return;
  }
  var urlInput = document.getElementById("imgUrl_" + cardKey);
  if (urlInput) urlInput.value = compressed;
  var box = document.getElementById("previewBox_" + cardKey);
  if (box) box.innerHTML = '<img src="' + compressed + '" style="width:100%; height:100%; object-fit:cover;">';
}

function updateCardPreviewFromUrl(cardKey) {
  var val = document.getElementById("imgUrl_" + cardKey).value.trim();
  var box = document.getElementById("previewBox_" + cardKey);
  if (!box) return;
  box.innerHTML = val
    ? '<img src="' + val + '" style="width:100%; height:100%; object-fit:cover;">'
    : '<span style="font-size:0.7rem; color:#94a3b8;">Default Icon</span>';
}

function clearCardBannerImage(cardKey) {
  var urlInput = document.getElementById("imgUrl_" + cardKey);
  if (urlInput) urlInput.value = "";
  updateCardPreviewFromUrl(cardKey);
}

async function saveAdminHomeCardsConfig() {
  var btn = document.getElementById("btnSaveHomeCards");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  }

  var payload = {};
  HOME_CARD_DEFINITIONS.forEach(function(c) {
    payload[c.key] = {
      imageUrl: document.getElementById("imgUrl_" + c.key).value.trim(),
      title: document.getElementById("cardTitle_" + c.key).value.trim() || c.defaultTitle,
      desc: document.getElementById("cardDesc_" + c.key).value.trim() || c.defaultDesc
    };
  });

  try {
    if (typeof db !== "undefined" && db) {
      await db.collection("app_settings").doc("home_cards").set(payload, { merge: true });
    }
    if (typeof loadDynamicCardAppearance === "function") {
      await loadDynamicCardAppearance();
    }
    alert("Home screen card images and titles updated successfully.");
  } catch (e) {
    alert("Error saving card settings: " + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-save"></i> Save All Card Banners & Titles';
    }
  }
}
