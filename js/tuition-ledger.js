// ========================================================
// AK LEARNING POINT - STUDENT CLASSIFICATION & TUITION LEDGER (FIRESTORE SYNCED)
// ========================================================

function getTuitionData(key, fallback) {
  try {
    var val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setTuitionData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn("Storage full or unavailable", e);
  }
}

var tuitionLedger = getTuitionData("ak_tuition_ledger", []);
var ledgerSearchTerm = "";
var ledgerStatusFilter = "ALL"; // "ALL" | "DUE" | "PAID"
var isLedgerCloudSynced = false;

// Financial Calculations (Cycle-wise Auto-Calculate Setup)
function calculateStudentFinancials(student) {
  var start = new Date(student.startDate || student.Start_Date || new Date());
  var today = new Date();

  var totalMonthsDue = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
  if (today.getDate() >= start.getDate()) {
    totalMonthsDue += 1;
  }
  totalMonthsDue = Math.max(1, totalMonthsDue);

  var feeRate = Number(student.monthlyFee !== undefined ? student.monthlyFee : (student.Monthly_Fee || 0));
  if (student.category === "Guest Student") {
    feeRate = 0;
  }

  var totalFeeObligation = totalMonthsDue * feeRate;
  var totalPaid = 0;
  var hist = Array.isArray(student.history) ? student.history : (Array.isArray(student.paidHistory) ? student.paidHistory : []);
  for (var i = 0; i < hist.length; i++) {
    totalPaid += Number(hist[i].amount || 0);
  }

  var pendingBalance = Math.max(0, totalFeeObligation - totalPaid);
  return {
    totalMonthsDue: totalMonthsDue,
    totalFeeObligation: totalFeeObligation,
    totalPaid: totalPaid,
    pendingBalance: pendingBalance
  };
}

// Sync Student Record to Firestore
async function syncStudentRecordToFirestore(studentObj) {
  if (typeof API !== "undefined" && API.post) {
    try {
      await API.post("saveStudentLedger", studentObj);
    } catch (err) {
      console.warn("Firestore ledger sync error:", err);
    }
  }
}

// Render Ledger & Classification in Admin Portal
async function renderTuitionLedgerSection(container) {
  if (!container) return;

  // Initial render from local cache, then live sync from Firestore once
  if (!isLedgerCloudSynced && typeof API !== "undefined" && API.get) {
    isLedgerCloudSynced = true;
    API.get("getLedger").then(function(res) {
      if (res && Array.isArray(res.data)) {
        tuitionLedger = res.data.map(function(item) {
          return {
            id: item.id || item.mobile || item.Mobile || ("stu_" + Date.now()),
            name: item.name || item.Name || "Student",
            mobile: String(item.mobile || item.Mobile || "").trim(),
            className: item.className || item.Class || "Class 10",
            category: item.category || "Tuition Student",
            monthlyFee: Number(item.monthlyFee !== undefined ? item.monthlyFee : (item.Monthly_Fee || 0)),
            startDate: item.startDate || item.Start_Date || new Date().toISOString().split("T")[0],
            pin: item.pin || "1234",
            history: Array.isArray(item.history) ? item.history : (Array.isArray(item.paidHistory) ? item.paidHistory : [])
          };
        });
        setTuitionData("ak_tuition_ledger", tuitionLedger);
        var activeBody = document.getElementById("adminContentBody");
        if (activeBody) renderTuitionLedgerSection(activeBody);
      }
    }).catch(function() {});
  }

  var totalMonthlyPotential = 0;
  var totalOutstandingDues = 0;
  var monthlyCollectionMap = {};

  for (var i = 0; i < tuitionLedger.length; i++) {
    var s = tuitionLedger[i];
    if (s.category !== "Guest Student") {
      totalMonthlyPotential += Number(s.monthlyFee || 0);
    }
    var fin = calculateStudentFinancials(s);
    totalOutstandingDues += fin.pendingBalance;

    var hist = s.history || [];
    for (var j = 0; j < hist.length; j++) {
      var mKey = hist[j].monthName || "General";
      monthlyCollectionMap[mKey] = (monthlyCollectionMap[mKey] || 0) + Number(hist[j].amount || 0);
    }
  }

  var collectionCardsHtml = "";
  var mKeys = Object.keys(monthlyCollectionMap);
  for (var k = 0; k < mKeys.length; k++) {
    collectionCardsHtml += '<span style="background:#e0f2fe; color:#0369a1; padding:3px 7px; border-radius:6px; font-weight:700; margin:2px; display:inline-block; font-size:0.75rem;">' + mKeys[k] + ': ₹' + monthlyCollectionMap[mKeys[k]] + '</span>';
  }

  var rowsHtml = "";
  var visibleCount = 0;

  for (var idx = 0; idx < tuitionLedger.length; idx++) {
    var st = tuitionLedger[idx];
    var stFin = calculateStudentFinancials(st);

    // Search & Status Filter
    var q = ledgerSearchTerm.toLowerCase();
    var matchSearch = !q || String(st.name || "").toLowerCase().includes(q) || String(st.mobile || "").includes(q) || String(st.className || "").toLowerCase().includes(q);
    var matchStatus = (ledgerStatusFilter === "ALL") ||
                      (ledgerStatusFilter === "DUE" && stFin.pendingBalance > 0) ||
                      (ledgerStatusFilter === "PAID" && stFin.pendingBalance === 0);

    if (!matchSearch || !matchStatus) continue;
    visibleCount++;

    var cycleDay = new Date(st.startDate || new Date()).getDate();
    var histCount = Array.isArray(st.history) ? st.history.length : 0;

    rowsHtml += '<tr style="border-bottom:1px solid #e2e8f0;">' +
      '<td style="padding:8px;"><strong>' + st.name + '</strong><br><small style="color:#64748b;">' + st.mobile + '</small></td>' +
      '<td style="padding:8px;"><span style="background:#e0e7ff; color:#3730a3; padding:2px 6px; border-radius:4px; font-size:0.73rem; font-weight:700;">' + (st.category || 'Tuition Student') + '</span><br><small>' + (st.className || 'Class 10') + '</small></td>' +
      '<td style="padding:8px;">' + cycleDay + 'th of Month<br><small style="color:#64748b;">From ' + (st.startDate || '—') + ' (' + stFin.totalMonthsDue + 'm)</small></td>' +
      '<td style="padding:8px; font-weight:700;">₹' + (st.category === 'Guest Student' ? '0 (Free)' : st.monthlyFee) + '<br><small style="color:#16a34a;">Paid: ₹' + stFin.totalPaid + '</small></td>' +
      '<td style="padding:8px; font-weight:800; color:' + (stFin.pendingBalance > 0 ? '#dc2626' : '#16a34a') + ';">₹' + stFin.pendingBalance + '</td>' +
      '<td style="padding:8px;">' +
      '<div style="display:flex; gap:4px; flex-wrap:wrap;">' +
      '<button onclick="openRecordPaymentModal(' + idx + ')" style="background:#0284c7; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="Record / Partial Payment"><i class="fas fa-hand-holding-usd"></i> Pay</button>' +
      '<button onclick="openPaymentHistoryModal(' + idx + ')" style="background:#7c3aed; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="View / Edit Payments"><i class="fas fa-history"></i> (' + histCount + ')</button>' +
      '<button onclick="sendDueReminderWhatsApp(' + idx + ')" style="background:#f59e0b; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="WhatsApp Reminder"><i class="fab fa-whatsapp"></i> Due</button>' +
      '<button onclick="openAddEditStudentModal(' + idx + ')" style="background:#475569; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="Edit Student"><i class="fas fa-edit"></i></button>' +
      '<button onclick="deleteTuitionStudent(' + idx + ')" style="background:#dc2626; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="Delete Student"><i class="fas fa-trash"></i></button>' +
      '</div></td></tr>';
  }

  var ledgerHtml = '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:14px;">' +
    '<div style="background:#f8fafc; padding:12px; border-radius:8px; border:1px solid #cbd5e1; text-align:center;">' +
    '<small style="color:#64748b;">Monthly Potential</small>' +
    '<div style="font-size:1.25rem; font-weight:800; color:#0284c7;">₹' + totalMonthlyPotential + '</div>' +
    '</div>' +
    '<div style="background:#fef2f2; padding:12px; border-radius:8px; border:1px solid #fecaca; text-align:center;">' +
    '<small style="color:#dc2626;">Total Pending Dues</small>' +
    '<div style="font-size:1.25rem; font-weight:800; color:#dc2626;">₹' + totalOutstandingDues + '</div>' +
    '</div>' +
    '<div style="background:#f0fdf4; padding:12px; border-radius:8px; border:1px solid #bbf7d0; text-align:center;">' +
    '<small style="color:#16a34a;">Monthly Collection</small>' +
    '<div style="margin-top:4px; max-height:54px; overflow-y:auto;">' + (collectionCardsHtml || '<span style="font-size:0.8rem;">No payments yet</span>') + '</div>' +
    '</div>' +
    '</div>' +

    '<div class="modal-card" style="max-width:100%;">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">' +
    '<h3 style="color:var(--primary-navy, #0f172a); margin:0;">Student Classification & Ledger (' + visibleCount + ')</h3>' +
    '<button class="btn-primary" style="width:auto; padding:6px 14px; font-size:0.85rem; margin:0;" onclick="openAddEditStudentModal()">+ Add New Student</button>' +
    '</div>' +

    // Search & Filter Bar
    '<div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">' +
    '<input type="text" placeholder="Search name, mobile or class..." value="' + ledgerSearchTerm + '" oninput="ledgerSearchTerm=this.value; renderTuitionLedgerSection(document.getElementById(\'adminContentBody\'));" style="flex:1; min-width:180px; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.85rem;">' +
    '<select onchange="ledgerStatusFilter=this.value; renderTuitionLedgerSection(document.getElementById(\'adminContentBody\'));" style="padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.85rem; font-weight:600;">' +
    '<option value="ALL"' + (ledgerStatusFilter === 'ALL' ? ' selected' : '') + '>All Students</option>' +
    '<option value="DUE"' + (ledgerStatusFilter === 'DUE' ? ' selected' : '') + '>Dues Pending</option>' +
    '<option value="PAID"' + (ledgerStatusFilter === 'PAID' ? ' selected' : '') + '>No Dues (Cleared)</option>' +
    '</select>' +
    '</div>' +

    '<div style="overflow-x:auto;">' +
    '<table style="width:100%; border-collapse:collapse; font-size:0.85rem;">' +
    '<thead><tr style="background:#f1f5f9; text-align:left; border-bottom:2px solid #cbd5e1;">' +
    '<th style="padding:8px;">Name / Mob</th><th style="padding:8px;">Category / Class</th><th style="padding:8px;">Billing Cycle</th><th style="padding:8px;">Fee / Paid</th><th style="padding:8px;">Balance Due</th><th style="padding:8px;">Actions</th>' +
    '</tr></thead><tbody>' + (rowsHtml || '<tr><td colspan="6" style="text-align:center; padding:16px; color:#64748b;">No matching students found</td></tr>') + '</tbody></table>' +
    '</div></div>';

  container.innerHTML = ledgerHtml;
}

// Add / Edit Student Modal
function openAddEditStudentModal(idx) {
  var isEdit = (idx !== undefined && idx !== null && tuitionLedger[idx]);
  var student = isEdit ? tuitionLedger[idx] : {
    name: "",
    mobile: "",
    className: "Class 10",
    category: "Tuition Student",
    monthlyFee: 800,
    startDate: new Date().toISOString().split("T")[0],
    pin: "1234"
  };

  var categories = ["Tuition Student", "Online Class Student", "Weekend Class Student", "Guest Student"];
  var catOptions = "";
  categories.forEach(function(cat) {
    catOptions += '<option value="' + cat + '" ' + (student.category === cat ? 'selected' : '') + '>' + cat + '</option>';
  });

  var classes = ["Play", "Nur", "LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];
  var classOptions = "";
  classes.forEach(function(c) {
    classOptions += '<option value="' + c + '" ' + (student.className === c ? 'selected' : '') + '>' + c + '</option>';
  });

  var html = '<div class="modal-overlay" style="display:flex; z-index:3500;" id="tuitionModal">' +
    '<div class="modal-card" style="max-width:620px; width:92%; max-height:90vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:var(--primary-navy);">' + (isEdit ? 'Edit Student Details' : 'Add Student & Classification') + '</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'tuitionModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<form onsubmit="handleSaveTuitionStudent(event, ' + (isEdit ? idx : 'null') + ')" style="margin-top:12px; display:flex; flex-direction:column; gap:10px;">' +
    
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Student Name</label><input type="text" id="tsName" value="' + student.name + '" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Mobile Number</label><input type="tel" id="tsMobile" pattern="[0-9]{10}" value="' + student.mobile + '" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '</div>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Select Class</label>' +
    '<select id="tsClass" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;">' + classOptions + '</select></div>' +

    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Student Category</label>' +
    '<select id="tsCategory" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-weight:700;">' + catOptions + '</select></div>' +
    '</div>' +

    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Monthly Fee (₹)</label><input type="number" id="tsFee" value="' + (student.monthlyFee !== undefined ? student.monthlyFee : 800) + '" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Billing Cycle Start Date</label><input type="date" id="tsStartDate" value="' + (student.startDate || '') + '" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '</div>' +

    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Security PIN (Optional)</label><input type="text" id="tsPin" value="' + (student.pin || '1234') + '" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +

    '<button type="submit" id="btnSaveTuitionStu" class="btn-primary" style="background:#16a34a; margin-top:10px;"><i class="fas fa-cloud-upload-alt"></i> Save Student & Sync to Firebase</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function handleSaveTuitionStudent(e, idx) {
  e.preventDefault();
  var name = document.getElementById("tsName").value.trim();
  var mobile = document.getElementById("tsMobile").value.trim();
  var className = document.getElementById("tsClass").value;
  var category = document.getElementById("tsCategory").value;
  var fee = Number(document.getElementById("tsFee").value);
  var startDate = document.getElementById("tsStartDate").value;
  var pin = document.getElementById("tsPin").value.trim() || "1234";

  var btn = document.getElementById("btnSaveTuitionStu");
  if (btn) { btn.disabled = true; btn.innerText = "Saving to Firebase..."; }

  var oldMobile = (idx !== null && tuitionLedger[idx]) ? String(tuitionLedger[idx].mobile || "").trim() : "";

  var data = {
    id: mobile || ((idx !== null) ? tuitionLedger[idx].id : "stu_" + Date.now()),
    name: name,
    mobile: mobile,
    className: className,
    category: category,
    monthlyFee: fee,
    startDate: startDate,
    pin: pin,
    history: (idx !== null && Array.isArray(tuitionLedger[idx].history)) ? tuitionLedger[idx].history : []
  };

  if (idx !== null) {
    tuitionLedger[idx] = data;
  } else {
    tuitionLedger.push(data);
  }

  setTuitionData("ak_tuition_ledger", tuitionLedger);

  // If mobile number was changed during edit, remove old doc key in Firestore
  if (oldMobile && oldMobile !== mobile && typeof db !== "undefined" && db) {
    try { await db.collection("students_ledger").doc(oldMobile).delete(); } catch (err) {}
  }

  await syncStudentRecordToFirestore(data);

  var modal = document.getElementById("tuitionModal");
  if (modal) modal.remove();
  renderTuitionLedgerSection(document.getElementById("adminContentBody"));
  alert("Student details aur fee setup Firebase par save ho gaye!");
}

// Delete Student (Local + Firestore)
async function deleteTuitionStudent(idx) {
  var st = tuitionLedger[idx];
  if (!st) return;

  if (!confirm("Kya aap \"" + st.name + "\" (" + st.mobile + ") ko permanently delete karna chahte hain?")) {
    return;
  }

  var docKey = String(st.mobile || st.id || "").trim();
  tuitionLedger.splice(idx, 1);
  setTuitionData("ak_tuition_ledger", tuitionLedger);
  renderTuitionLedgerSection(document.getElementById("adminContentBody"));

  if (docKey && typeof db !== "undefined" && db) {
    try {
      await db.collection("students_ledger").doc(docKey).delete();
    } catch (err) {
      console.warn("Firestore delete student error:", err);
    }
  }
}

// Record Full OR Partial Fee Payment Modal
function openRecordPaymentModal(idx) {
  var student = tuitionLedger[idx];
  if (!student) return;
  var fin = calculateStudentFinancials(student);
  var defaultAmt = fin.pendingBalance > 0 ? Math.min(fin.pendingBalance, student.monthlyFee || fin.pendingBalance) : (student.monthlyFee || 0);
  var defaultMonth = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

  var html = '<div class="modal-overlay" style="display:flex; z-index:3600;" id="recordPayModal">' +
    '<div class="modal-card" style="max-width:460px; width:92%;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<h3 style="margin:0; color:var(--primary-navy);"><i class="fas fa-rupee-sign" style="color:#16a34a;"></i> Record / Partial Fee Payment</h3>' +
    '<button class="close-btn" onclick="document.getElementById(\'recordPayModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="background:#f8fafc; padding:10px; border-radius:8px; margin:10px 0; font-size:0.85rem; border:1px solid #e2e8f0;">' +
    '<div><strong>Student:</strong> ' + student.name + ' (' + student.className + ')</div>' +
    '<div><strong>Monthly Fee:</strong> ₹' + student.monthlyFee + ' • <strong style="color:#dc2626;">Current Due: ₹' + fin.pendingBalance + '</strong></div>' +
    '</div>' +
    '<form onsubmit="submitRecordedPayment(event, ' + idx + ')" style="display:flex; flex-direction:column; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Received Amount (₹) — Full ya Partial likhein</label><input type="number" id="payAmountInput" value="' + defaultAmt + '" min="1" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-weight:700;"></div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Month / Cycle Name</label><input type="text" id="payMonthInput" value="' + defaultMonth + '" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Payment Mode</label><select id="payModeInput" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"><option value="Cash">Cash</option><option value="UPI / QR">UPI / QR</option><option value="Bank Transfer">Bank Transfer</option></select></div>' +
    '</div>' +
    '<div class="form-group"><label style="font-size:0.85rem; font-weight:600;">Remarks (Optional — e.g. Half fee paid)</label><input type="text" id="payNoteInput" placeholder="e.g. Partial payment, rest next week" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
    '<label style="display:flex; align-items:center; gap:8px; font-size:0.85rem; cursor:pointer;"><input type="checkbox" id="paySendWhatsappChk" checked> Save ke baad WhatsApp par Receipt bhejein</label>' +
    '<button type="submit" class="btn-primary" style="background:#16a34a; margin-top:4px;"><i class="fas fa-check-circle"></i> Save Payment</button>' +
    '</form>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function submitRecordedPayment(e, idx) {
  e.preventDefault();
  var student = tuitionLedger[idx];
  if (!student) return;

  var amount = Number(document.getElementById("payAmountInput").value);
  var monthName = document.getElementById("payMonthInput").value.trim() || "General";
  var mode = document.getElementById("payModeInput").value;
  var note = document.getElementById("payNoteInput").value.trim();
  var sendWa = document.getElementById("paySendWhatsappChk").checked;

  if (!Array.isArray(student.history)) student.history = [];
  student.history.push({
    payId: "pay_" + Date.now(),
    amount: amount,
    monthName: monthName,
    mode: mode,
    note: note,
    date: new Date().toISOString()
  });

  setTuitionData("ak_tuition_ledger", tuitionLedger);
  await syncStudentRecordToFirestore(student);

  var modal = document.getElementById("recordPayModal");
  if (modal) modal.remove();
  renderTuitionLedgerSection(document.getElementById("adminContentBody"));

  if (sendWa) {
    var fin = calculateStudentFinancials(student);
    var text = encodeURIComponent(
      "✅ *AK Learning Point Coaching - Tuition Fee Receipt*\n" +
      "Dear " + student.name + ",\n" +
      "Aapki fee amount *₹" + amount + "* (" + monthName + " • " + mode + ") safaltapurvak prapt ho gayi hai." +
      (note ? "\nNote: " + note : "") + "\n" +
      "Total Remaining Balance Due: *₹" + fin.pendingBalance + "*\n\n" +
      "Portal: " + window.location.origin + window.location.pathname
    );
    window.open("https://api.whatsapp.com/send?phone=91" + student.mobile + "&text=" + text, "_blank");
  }
}

// View, Edit & Delete Past Payment Entries (For Partial Payment Updates)
function openPaymentHistoryModal(idx) {
  var student = tuitionLedger[idx];
  if (!student) return;
  var hist = Array.isArray(student.history) ? student.history : [];
  var fin = calculateStudentFinancials(student);

  var listHtml = "";
  if (hist.length === 0) {
    listHtml = '<p style="text-align:center; color:#64748b; padding:20px;">Abhi tak koi payment record nahi hai.</p>';
  } else {
    hist.forEach(function(h, hIdx) {
      var dStr = h.date ? new Date(h.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";
      listHtml += '<div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
        '<div>' +
        '<strong style="color:#0f172a;">₹' + h.amount + '</strong> <span style="font-size:0.78rem; background:#e0f2fe; color:#0369a1; padding:1px 6px; border-radius:4px;">' + (h.monthName || 'General') + '</span>' +
        (h.mode ? ' <small style="color:#475569;">(' + h.mode + ')</small>' : '') +
        '<div style="font-size:0.76rem; color:#64748b;">Date: ' + dStr + (h.note ? ' • ' + h.note : '') + '</div>' +
        '</div>' +
        '<div style="display:flex; gap:6px;">' +
        '<button onclick="editPaymentEntry(' + idx + ', ' + hIdx + ')" style="background:#0284c7; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="Edit Amount"><i class="fas fa-edit"></i> Edit</button>' +
        '<button onclick="deletePaymentEntry(' + idx + ', ' + hIdx + ')" style="background:#dc2626; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;" title="Delete Entry"><i class="fas fa-trash"></i></button>' +
        '</div>' +
        '</div>';
    });
  }

  var existing = document.getElementById("payHistoryModal");
  if (existing) existing.remove();

  var html = '<div class="modal-overlay" style="display:flex; z-index:3600;" id="payHistoryModal">' +
    '<div class="modal-card" style="max-width:520px; width:92%; max-height:85vh; overflow-y:auto;">' +
    '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
    '<div><h3 style="margin:0; color:var(--primary-navy);">Payment History: ' + student.name + '</h3>' +
    '<small style="color:#64748b;">Total Paid: ₹' + fin.totalPaid + ' • Balance Due: <strong style="color:#dc2626;">₹' + fin.pendingBalance + '</strong></small></div>' +
    '<button class="close-btn" onclick="document.getElementById(\'payHistoryModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div style="margin-top:12px;">' + listHtml + '</div>' +
    '<div style="margin-top:10px; display:flex; justify-content:space-between;">' +
    '<button class="btn-primary" style="width:auto; background:#16a34a; margin:0; padding:6px 14px; font-size:0.85rem;" onclick="document.getElementById(\'payHistoryModal\').remove(); openRecordPaymentModal(' + idx + ');">+ Add Installment</button>' +
    '<button class="nav-pill-btn nav-back-btn" onclick="document.getElementById(\'payHistoryModal\').remove()">Close</button>' +
    '</div>' +
    '</div></div>';

  var div = document.createElement("div");
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);
}

async function editPaymentEntry(stuIdx, payIdx) {
  var student = tuitionLedger[stuIdx];
  if (!student || !student.history || !student.history[payIdx]) return;

  var entry = student.history[payIdx];
  var newAmtStr = prompt("Update Paid Amount (₹) for " + (entry.monthName || "this entry") + ":", entry.amount);
  if (newAmtStr === null) return;

  var newAmt = Number(newAmtStr);
  if (isNaN(newAmt) || newAmt < 0) {
    alert("Sahi amount enter karein!");
    return;
  }

  var newNote = prompt("Update Note / Remark (Optional):", entry.note || "");
  entry.amount = newAmt;
  if (newNote !== null) entry.note = newNote.trim();

  setTuitionData("ak_tuition_ledger", tuitionLedger);
  await syncStudentRecordToFirestore(student);

  renderTuitionLedgerSection(document.getElementById("adminContentBody"));
  openPaymentHistoryModal(stuIdx);
}

async function deletePaymentEntry(stuIdx, payIdx) {
  var student = tuitionLedger[stuIdx];
  if (!student || !student.history || !student.history[payIdx]) return;

  if (!confirm("Kya aap ₹" + student.history[payIdx].amount + " ki is payment entry ko delete karna chahte hain?")) return;

  student.history.splice(payIdx, 1);
  setTuitionData("ak_tuition_ledger", tuitionLedger);
  await syncStudentRecordToFirestore(student);

  renderTuitionLedgerSection(document.getElementById("adminContentBody"));
  openPaymentHistoryModal(stuIdx);
}

function sendDueReminderWhatsApp(idx) {
  var student = tuitionLedger[idx];
  var fin = calculateStudentFinancials(student);

  var text = encodeURIComponent(
    "🔔 *AK Learning Point Coaching - Tuition Fee Reminder*\n" +
    "Dear Parent / " + student.name + ",\n" +
    "Aapki monthly tuition fee cycle update ho chuki hai:\n" +
    "• Monthly Fee: ₹" + student.monthlyFee + "\n" +
    "• Total Paid Till Date: ₹" + fin.totalPaid + "\n" +
    "• *Total Outstanding Due: ₹" + fin.pendingBalance + "*\n\n" +
    "Kripya samay par jama karein. Dhanyawad!\n" +
    "Portal: " + window.location.origin + window.location.pathname
  );
  window.open("https://api.whatsapp.com/send?phone=91" + student.mobile + "&text=" + text, "_blank");
}
