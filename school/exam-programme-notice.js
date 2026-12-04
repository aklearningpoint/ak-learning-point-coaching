// =========================================================================
// ASSENT PUBLIC SCHOOL - PERMANENT EXAM PROGRAMME, PDF & 2-IN-1 A4 NOTICE
// File: school/exam-programme-notice.js (100% Firestore Cloud + Multi-Year Archive + APS Logo)
// =========================================================================

(function() {
  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var LOCAL_ACTIVE_KEY = "aps_official_exam_notice";
  var LOCAL_ARCHIVE_KEY = "aps_saved_exam_programmes_archive";

  var DEFAULT_SCHEDULES = {
    "Term-I": [
      { time: "09:00 to 11:00", ukg: "Oral Hindi", primary: "English" },
      { time: "09:00 to 11:00", ukg: "Oral English & Evs", primary: "Hindi" },
      { time: "09:00 to 11:00", ukg: "Math", primary: "Math" },
      { time: "09:00 to 11:00", ukg: "English", primary: "Social Studies" },
      { time: "09:00 to 11:00", ukg: "Hindi", primary: "Science" }
    ],
    "Term-II": [
      { time: "09:00 to 11:00", ukg: "Oral Hindi", primary: "English" },
      { time: "09:00 to 11:00", ukg: "Oral English & Evs", primary: "Hindi" },
      { time: "09:00 to 11:00", ukg: "Math", primary: "Math" },
      { time: "09:00 to 11:00", ukg: "English", primary: "Social Studies" },
      { time: "09:00 to 11:00", ukg: "Hindi", primary: "Science" },
      { time: "09:00 to 11:00", ukg: "Drawing", primary: "Drawing" }
    ],
    "Term-III": [
      { time: "09:00 to 11:00", ukg: "Oral Hindi", primary: "English" },
      { time: "09:00 to 11:00", ukg: "Oral English & Evs", primary: "Hindi" },
      { time: "09:00 to 11:00", ukg: "Math", primary: "Math" },
      { time: "09:00 to 11:00", ukg: "English", primary: "Social Studies" },
      { time: "09:00 to 11:00", ukg: "Hindi", primary: "Science" },
      { time: "09:00 to 11:00", ukg: "Drawing", primary: "Drawing" }
    ]
  };

  var cachedArchiveList = [];

  function formatDDMMYYYY(isoDate) {
    if (!isoDate) return "";
    var parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function getDayNameFromISO(isoDate) {
    if (!isoDate) return "";
    var parts = String(isoDate).split("-");
    if (parts.length !== 3) return "";
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return DAY_NAMES[d.getDay()] || "";
  }

  function addSchoolDays(startIso, offsetDays) {
    var parts = String(startIso).split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var added = 0;
    while (added < offsetDays) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) {
        added++;
      }
    }
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  function makeArchiveDocId(session, term) {
    return ("exam_" + session + "_" + term).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  }

  function getSavedNoticeConfig() {
    try {
      var raw = localStorage.getItem(LOCAL_ACTIVE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) return parsed;
      }
    } catch (e) {}
    return {
      session: "2026 - 27",
      term: "Term-I",
      startDate: "2026-08-18",
      feeLastDate: "2026-08-12",
      feeUkg: "150",
      feePrimary: "200",
      directorName: "Govind Kumar Thakur",
      directorMobile: "7739400300",
      rows: JSON.parse(JSON.stringify(DEFAULT_SCHEDULES["Term-I"]))
    };
  }

  var state = getSavedNoticeConfig();

  async function fetchAllArchivedProgrammes() {
    var list = [];
    try {
      list = JSON.parse(localStorage.getItem(LOCAL_ARCHIVE_KEY) || "[]");
    } catch (e) {}

    if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
      try {
        var snap = await SchoolDB.getFirestore().collection("school_exam_programmes").get();
        var cloud = [];
        snap.forEach(function(doc) { cloud.push(doc.data()); });
        if (cloud.length > 0) {
          cloud.sort(function(a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
          list = cloud;
          localStorage.setItem(LOCAL_ARCHIVE_KEY, JSON.stringify(list));
        }
      } catch (e) {}
    }
    cachedArchiveList = list;
    return list;
  }

  async function refreshArchiveDropdown(selectedId) {
    var list = await fetchAllArchivedProgrammes();
    var sel = document.getElementById("savedExamProgrammesSelect");
    if (!sel) return;
    sel.innerHTML = '<option value="">-- Permanently Saved Exam Programmes (' + list.length + ') --</option>' +
      list.map(function(item) {
        return '<option value="' + item.id + '">' + item.session + ' • ' + item.term + ' Examination (Start: ' + formatDDMMYYYY(item.startDate) + ')</option>';
      }).join("");
    if (selectedId) sel.value = selectedId;
  }

  function renderOfficialExamNoticeBuilder() {
    var host = document.getElementById("officialExamNoticeBuilderHost");
    if (!host) return;

    var isDrawingTerm = (state.term === "Term-II" || state.term === "Term-III");

    var tableRowsHtml = "";
    state.rows.forEach(function(r, idx) {
      var rowIsoDate = r.date || addSchoolDays(state.startDate, idx);
      var dayLabel = getDayNameFromISO(rowIsoDate);

      tableRowsHtml += '<tr style="border-bottom:1px solid #cbd5e1;">' +
        '<td style="padding:6px; font-weight:700; text-align:center;">Day ' + (idx + 1) + '</td>' +
        '<td style="padding:6px;"><input type="date" value="' + rowIsoDate + '" onchange="ExamNoticeModule.updateRow(' + idx + ', \'date\', this.value)" style="padding:5px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">' +
        '<div style="font-size:11px; color:#1e40af; font-weight:700; margin-top:2px;">' + dayLabel + '</div></td>' +
        '<td style="padding:6px;"><input type="text" value="' + (r.time || '09:00 to 11:00') + '" onchange="ExamNoticeModule.updateRow(' + idx + ', \'time\', this.value)" style="width:115px; padding:5px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;"></td>' +
        '<td style="padding:6px;"><input type="text" value="' + (r.ukg || '') + '" onchange="ExamNoticeModule.updateRow(' + idx + ', \'ukg\', this.value)" style="width:100%; min-width:120px; padding:5px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;"></td>' +
        '<td style="padding:6px;"><input type="text" value="' + (r.primary || '') + '" onchange="ExamNoticeModule.updateRow(' + idx + ', \'primary\', this.value)" style="width:100%; min-width:120px; padding:5px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;"></td>' +
        '</tr>';
    });

    host.innerHTML = '<div style="background:#ffffff; border:2px solid #d97706; border-radius:12px; padding:16px; margin-bottom:20px; box-shadow:0 4px 12px rgba(0,0,0,0.06);">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid #e2e8f0; padding-bottom:10px; margin-bottom:12px;">' +
      '<div>' +
      '<h3 style="margin:0; color:#0f172a; font-size:1.1rem;"><i class="fa fa-file-pdf" style="color:#dc2626;"></i> Official Exam Programme & 2-in-1 A4 Notice</h3>' +
      '<small style="color:#64748b;">Saved permanently in Cloud • Access from Phone or Laptop anytime • Auto-updates Student Admit Cards</small>' +
      '</div>' +
      '<span style="background:' + (isDrawingTerm ? '#dcfce7' : '#e0f2fe') + '; color:' + (isDrawingTerm ? '#15803d' : '#0369a1') + '; padding:4px 10px; border-radius:20px; font-size:11px; font-weight:800;">' +
      (isDrawingTerm ? '✓ Drawing Subject Added (6 Days)' : '5 Days Schedule (No Drawing in Term-I)') +
      '</span>' +
      '</div>' +

      // Permanent Cloud Archive Bar
      '<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:10px 12px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">' +
      '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:1;">' +
      '<label style="font-size:12px; font-weight:800; color:#1e3a8a;"><i class="fa fa-archive"></i> Saved Exam Programmes:</label>' +
      '<select id="savedExamProgrammesSelect" onchange="ExamNoticeModule.loadFromArchive()" style="padding:6px 10px; border:1px solid #93c5fd; border-radius:6px; font-size:12.5px; min-width:220px; max-width:340px;">' +
      '<option value="">-- Loading Saved Programmes... --</option>' +
      '</select>' +
      '<button type="button" onclick="ExamNoticeModule.deleteFromArchive()" style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:6px 10px; border-radius:6px; font-size:12px; cursor:pointer;" title="Delete Selected Programme"><i class="fa fa-trash"></i></button>' +
      '</div>' +
      '<button type="button" onclick="ExamNoticeModule.saveAndSyncNotice()" style="background:#1d4ed8; color:#fff; border:none; padding:7px 14px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;"><i class="fa fa-cloud-upload-alt"></i> Save to Permanent Archive</button>' +
      '</div>' +

      // Top Controls Grid
      '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:10px; margin-bottom:12px;">' +
      '<div><label style="font-size:12px; font-weight:700;">Select Term:</label>' +
      '<select id="enTermSelect" onchange="ExamNoticeModule.changeTerm(this.value)" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-weight:700;">' +
      '<option value="Term-I"' + (state.term === 'Term-I' ? ' selected' : '') + '>Term-I Examination</option>' +
      '<option value="Term-II"' + (state.term === 'Term-II' ? ' selected' : '') + '>Term-II (+ Drawing)</option>' +
      '<option value="Term-III"' + (state.term === 'Term-III' ? ' selected' : '') + '>Term-III / Annual (+ Drawing)</option>' +
      '</select></div>' +

      '<div><label style="font-size:12px; font-weight:700;">Session:</label>' +
      '<input type="text" value="' + state.session + '" onchange="ExamNoticeModule.updateMeta(\'session\', this.value)" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +

      '<div><label style="font-size:12px; font-weight:700;">Exam Start Date:</label>' +
      '<input type="date" value="' + state.startDate + '" onchange="ExamNoticeModule.changeStartDate(this.value)" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +

      '<div><label style="font-size:12px; font-weight:700;">Fee Deposit Last Date:</label>' +
      '<input type="date" value="' + state.feeLastDate + '" onchange="ExamNoticeModule.updateMeta(\'feeLastDate\', this.value)" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>' +
      '</div>' +

      // Editable Exam Fees Row
      '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:10px; background:#fefce8; border:1px solid #fde047; padding:10px; border-radius:8px; margin-bottom:14px;">' +
      '<div><label style="font-size:12px; font-weight:700; color:#854d0e;">Exam Fee (Play to U.K.G) ₹:</label>' +
      '<input type="number" value="' + state.feeUkg + '" onchange="ExamNoticeModule.updateMeta(\'feeUkg\', this.value)" style="width:100%; padding:6px; border:1px solid #eab308; border-radius:6px; font-weight:700;"></div>' +

      '<div><label style="font-size:12px; font-weight:700; color:#854d0e;">Exam Fee (One to Five) ₹:</label>' +
      '<input type="number" value="' + state.feePrimary + '" onchange="ExamNoticeModule.updateMeta(\'feePrimary\', this.value)" style="width:100%; padding:6px; border:1px solid #eab308; border-radius:6px; font-weight:700;"></div>' +

      '<div><label style="font-size:12px; font-weight:700; color:#854d0e;">Director Name:</label>' +
      '<input type="text" value="' + state.directorName + '" onchange="ExamNoticeModule.updateMeta(\'directorName\', this.value)" style="width:100%; padding:6px; border:1px solid #eab308; border-radius:6px;"></div>' +

      '<div><label style="font-size:12px; font-weight:700; color:#854d0e;">Director Mobile:</label>' +
      '<input type="text" value="' + state.directorMobile + '" onchange="ExamNoticeModule.updateMeta(\'directorMobile\', this.value)" style="width:100%; padding:6px; border:1px solid #eab308; border-radius:6px;"></div>' +
      '</div>' +

      // Editable Programme Table
      '<div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:8px; margin-bottom:14px;">' +
      '<table style="width:100%; border-collapse:collapse; font-size:13px;">' +
      '<thead><tr style="background:#0f172a; color:white;">' +
      '<th style="padding:8px;">Day</th>' +
      '<th style="padding:8px;">Exam Date & Day</th>' +
      '<th style="padding:8px;">Time</th>' +
      '<th style="padding:8px;">Play to UKG Subject</th>' +
      '<th style="padding:8px;">Class I to V Subject</th>' +
      '</tr></thead>' +
      '<tbody>' + tableRowsHtml + '</tbody>' +
      '</table>' +
      '</div>' +

      // Action Buttons (Save + Direct Download PDF + Print)
      '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
      '<button type="button" onclick="ExamNoticeModule.saveAndSyncNotice()" style="background:#16a34a; color:white; border:none; padding:10px 15px; border-radius:8px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px;"><i class="fa fa-save"></i> Save & Publish Live</button>' +
      '<button type="button" id="btnDownloadNoticePdf" onclick="ExamNoticeModule.downloadAsPdf()" style="background:#dc2626; color:white; border:none; padding:10px 16px; border-radius:8px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px;"><i class="fa fa-file-pdf"></i> Download as PDF (2-in-1 A4)</button>' +
      '<button type="button" onclick="ExamNoticeModule.printTwoPerA4()" style="background:#0f172a; color:#fbbf24; border:none; padding:10px 15px; border-radius:8px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px;"><i class="fa fa-print"></i> Print Preview</button>' +
      '</div>' +
      '</div>';

    refreshArchiveDropdown(state.id || "");
  }

  function buildSingleNoticeCardHTML() {
    var startFormatted = formatDDMMYYYY(state.startDate);
    var startDay = getDayNameFromISO(state.startDate);
    var lastDateFormatted = formatDDMMYYYY(state.feeLastDate);
    var shortSession = state.session.replace(/\s+/g, "");

    var dateHeaders = "";
    var timeCells = "";
    var ukgCells = "";
    var primaryCells = "";

    state.rows.forEach(function(r, idx) {
      var dIso = r.date || addSchoolDays(state.startDate, idx);
      var dStr = formatDDMMYYYY(dIso);
      var dayStr = getDayNameFromISO(dIso);

      dateHeaders += '<th style="border:1.5px solid #000; padding:3px 2px; background:#f1f5f9; font-weight:bold; font-size:11.5px; line-height:1.18;">' + dStr + '<br><span style="font-weight:600;">' + dayStr + '</span></th>';
      timeCells += '<td style="border:1.5px solid #000; padding:3px 2px; font-weight:600; font-size:11px;">' + (r.time || '09:00 to 11:00') + '</td>';
      ukgCells += '<td style="border:1.5px solid #000; padding:3px 2px; font-weight:700; font-size:11.5px;">' + (r.ukg || '') + '</td>';
      primaryCells += '<td style="border:1.5px solid #000; padding:3px 2px; font-weight:700; font-size:11.5px;">' + (r.primary || '') + '</td>';
    });

    return '<div style="width:100%; height:474px; padding:4px 8px; box-sizing:border-box; display:flex; flex-direction:column; justify-content:space-between; color:#000; background:#fff; overflow:hidden;">' +
      '<div style="display:flex; align-items:center; justify-content:center; gap:12px;">' +
        '<img src="assets/aps-logo.jpg" onerror="this.style.display=\'none\'" style="width:50px; height:50px; border-radius:50%; border:1.5px solid #000; padding:1px; background:#fff;">' +
        '<div style="text-align:center;">' +
          '<div style="margin:0; font-size:23px; font-weight:900; letter-spacing:0.5px; font-family:Arial, sans-serif; color:#000; line-height:1.1;">ASSENT PUBLIC SCHOOL</div>' +
          '<div style="font-size:12px; font-weight:bold; margin-top:2px; font-family:\'Times New Roman\', serif; color:#000;">(Singhiya Khurd, Samastipur, Bihar)</div>' +
          '<div style="display:inline-block; background:#111; color:#fff; font-family:Arial, sans-serif; font-size:11.5px; font-weight:bold; padding:2px 14px; margin-top:3px;">' + state.term + ' Examination ' + state.session + ' Notice</div>' +
        '</div>' +
      '</div>' +

      '<div style="font-size:12.5px; line-height:1.3; text-align:justify; margin:3px 0; font-family:\'Times New Roman\', serif; color:#000;">' +
        '<strong>Dear Parents,</strong><br>' +
        'It is brought to your kind notice that as per the academic calendar the school will conduct ' + state.term + ' examination ' + shortSession +
        ' from <strong>' + startFormatted + ' (' + startDay + ')</strong>. Preparations are in full swing to ensure smooth execution. ' +
        'Students can contact teacher for highlighted topic. All the teachers are directed to provide topic keeping syllabus in mind prescribed for the Examination.' +
      '</div>' +

      '<div style="text-align:center; margin:2px 0 3px 0;">' +
        '<span style="font-weight:900; font-size:13.5px; font-family:Arial, sans-serif; color:#000; border-bottom:2px solid #000; padding-bottom:2px; display:inline-block; line-height:1.1;">PROGRAMME</span>' +
      '</div>' +

      '<table style="width:100%; border-collapse:collapse; text-align:center; font-family:Arial, sans-serif; color:#000;">' +
        '<tr><th style="width:12%; border:1.5px solid #000; padding:3px 2px; background:#f1f5f9; font-size:11.5px;">Date</th>' + dateHeaders + '</tr>' +
        '<tr><th style="border:1.5px solid #000; padding:3px 2px; background:#f1f5f9; font-size:11.5px;">Time</th>' + timeCells + '</tr>' +
        '<tr><th style="border:1.5px solid #000; padding:3px 2px; background:#f1f5f9; font-size:11.5px; line-height:1.15;">Play to<br>UKG</th>' + ukgCells + '</tr>' +
        '<tr><th style="border:1.5px solid #000; padding:3px 2px; background:#f1f5f9; font-size:11.5px;">I to V</th>' + primaryCells + '</tr>' +
      '</table>' +

      '<div style="font-size:12.5px; font-weight:900; font-family:Arial, sans-serif; margin-top:3px; color:#000;">' +
        'Examination Fee – Play to U.K.G – ' + state.feeUkg + '/-, One to Five – ' + state.feePrimary +
      '</div>' +

      '<div style="font-size:12px; line-height:1.28; margin-top:2px; font-weight:700; font-family:Arial, sans-serif; color:#000;">' +
        'नोट - अभिभावकों से अनुरोध है कि अपने बच्चों का बकाया शुल्क दिनांक ' + lastDateFormatted + ' तक जमा करके प्रवेश पत्र ले लें, अन्यथा बच्चों को परीक्षा में सम्मिलित नहीं किया जाएगा।' +
      '</div>' +

      '<div style="display:flex; justify-content:flex-end; margin-top:2px;">' +
        '<div style="text-align:center; font-size:12.5px; font-family:Arial, sans-serif; line-height:1.22; color:#000;">' +
          '<strong>Director</strong><br>' +
          '<strong>' + state.directorName + '</strong><br>' +
          '<strong>(' + state.directorMobile + ')</strong>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function buildFullDualA4SheetHTML() {
    var singleCard = buildSingleNoticeCardHTML();
    return '<div id="a4PdfCaptureRoot" style="width:740px; height:1030px; padding:10px 14px; background:#ffffff; color:#000000; display:flex; flex-direction:column; justify-content:space-between; box-sizing:border-box; margin:0; position:relative; left:0; top:0;">' +
      singleCard +
      '<div style="width:100%; display:flex; align-items:center; justify-content:center; gap:8px; margin:6px 0;">' +
        '<div style="flex:1; border-top:1.5px dashed #1e293b;"></div>' +
        '<span style="font-size:10.5px; font-family:Arial, sans-serif; font-weight:700; color:#334155; letter-spacing:1px;">CUT HERE</span>' +
        '<div style="flex:1; border-top:1.5px dashed #1e293b;"></div>' +
      '</div>' +
      singleCard +
    '</div>';
  }

  window.ExamNoticeModule = {
    init: function() {
      state.rows.forEach(function(r, idx) {
        if (!r.date) r.date = addSchoolDays(state.startDate, idx);
      });
      renderOfficialExamNoticeBuilder();
    },

    changeTerm: function(newTerm) {
      state.term = newTerm;
      var template = DEFAULT_SCHEDULES[newTerm] || DEFAULT_SCHEDULES["Term-I"];
      state.rows = template.map(function(item, idx) {
        return {
          date: addSchoolDays(state.startDate, idx),
          time: item.time,
          ukg: item.ukg,
          primary: item.primary
        };
      });
      renderOfficialExamNoticeBuilder();
    },

    changeStartDate: function(newStart) {
      if (!newStart) return;
      state.startDate = newStart;
      state.rows.forEach(function(r, idx) {
        r.date = addSchoolDays(newStart, idx);
      });
      renderOfficialExamNoticeBuilder();
    },

    updateMeta: function(key, val) {
      state[key] = val;
    },

    updateRow: function(idx, field, val) {
      if (state.rows[idx]) {
        state.rows[idx][field] = val;
        if (field === "date") renderOfficialExamNoticeBuilder();
      }
    },

    saveAndSyncNotice: async function() {
      try {
        var docId = makeArchiveDocId(state.session, state.term);
        state.id = docId;
        state.updatedAt = Date.now();

        localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(state));

        var marqueeMsg = state.term + " Examination " + state.session + " starts from " + formatDDMMYYYY(state.startDate) +
          " (" + getDayNameFromISO(state.startDate) + "). Exam Fee: Play-UKG ₹" + state.feeUkg + ", Class I-V ₹" + state.feePrimary +
          ". Deposit dues before " + formatDDMMYYYY(state.feeLastDate) + ".";
        localStorage.setItem("ak_school_notice_marquee", marqueeMsg);

        // Save in Permanent Multi-Year Archive
        var archive = await fetchAllArchivedProgrammes();
        var idx = archive.findIndex(function(item) { return item.id === docId; });
        if (idx !== -1) archive[idx] = JSON.parse(JSON.stringify(state));
        else archive.unshift(JSON.parse(JSON.stringify(state)));
        localStorage.setItem(LOCAL_ARCHIVE_KEY, JSON.stringify(archive));

        // Sync to Firebase Firestore
        if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
          var db = SchoolDB.getFirestore();
          await db.collection("school_config").doc("exam_notice").set({
            noticeData: state,
            marqueeText: marqueeMsg,
            updatedAt: Date.now()
          }, { merge: true });

          await db.collection("school_exam_programmes").doc(docId).set(state, { merge: true });
        }

        await refreshArchiveDropdown(docId);
        alert("✅ Official Exam Programme (" + state.session + " • " + state.term + ") permanently Firebase Cloud par save aur publish ho gaya! Ab aap ise kisi bhi device se load, PDF download ya print kar sakte hain.");
      } catch (e) {
        alert("Saved locally.");
      }
    },

    loadFromArchive: function() {
      var sel = document.getElementById("savedExamProgrammesSelect");
      if (!sel || !sel.value) return;
      var item = cachedArchiveList.find(function(x) { return x.id === sel.value; });
      if (!item) return;

      state = JSON.parse(JSON.stringify(item));
      renderOfficialExamNoticeBuilder();
    },

    deleteFromArchive: async function() {
      var sel = document.getElementById("savedExamProgrammesSelect");
      if (!sel || !sel.value) {
        alert("Pehle dropdown se koi saved Exam Programme select karein.");
        return;
      }
      var idToDelete = sel.value;
      if (!confirm("Kya aap is saved Exam Programme ko permanently delete karna chahte hain?")) return;

      var archive = cachedArchiveList.filter(function(x) { return x.id !== idToDelete; });
      localStorage.setItem(LOCAL_ARCHIVE_KEY, JSON.stringify(archive));

      if (window.SchoolDB && SchoolDB.getFirestore && SchoolDB.getFirestore()) {
        try {
          await SchoolDB.getFirestore().collection("school_exam_programmes").doc(idToDelete).delete();
        } catch (e) {}
      }
      await refreshArchiveDropdown("");
      alert("Saved Exam Programme delete ho gaya.");
    },

    downloadAsPdf: async function() {
      localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(state));

      if (typeof html2pdf === "undefined") {
        alert("PDF engine load ho raha hai, 2 second baad dobara tap karein ya Print Preview use karein.");
        return;
      }

      var btn = document.getElementById("btnDownloadNoticePdf");
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Generating PDF...';
      }

      var prevScrollX = window.scrollX;
      var prevScrollY = window.scrollY;
      window.scrollTo(0, 0);

      var overlay = document.createElement("div");
      overlay.style.position = "fixed";
      overlay.style.top = "0";
      overlay.style.left = "0";
      overlay.style.width = "740px";
      overlay.style.height = "1030px";
      overlay.style.margin = "0";
      overlay.style.padding = "0";
      overlay.style.background = "#ffffff";
      overlay.style.zIndex = "99999";
      overlay.style.overflow = "visible";
      overlay.innerHTML = buildFullDualA4SheetHTML();
      document.body.appendChild(overlay);

      try {
        await new Promise(function(r) { setTimeout(r, 250); });
        var targetEl = document.getElementById("a4PdfCaptureRoot");
        var fileName = "Assent_Public_School_" + state.term.replace(/[^a-zA-Z0-9]/g, "_") + "_2in1_A4.pdf";

        var opt = {
          margin: [5, 6, 5, 6],
          filename: fileName,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            x: 0,
            y: 0,
            width: 740,
            height: 1030,
            windowWidth: 740,
            scrollX: 0,
            scrollY: 0,
            useCORS: true,
            logging: false
          },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
        };

        await html2pdf().set(opt).from(targetEl).save();
      } catch (err) {
        alert("PDF download error: " + err.message);
      } finally {
        if (overlay && overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
        window.scrollTo(prevScrollX, prevScrollY);
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa fa-file-pdf"></i> Download as PDF (2-in-1 A4)';
        }
      }
    },

    printTwoPerA4: function() {
      localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(state));
      var win = window.open("", "_blank");
      if (!win) {
        alert("Popup blocked! Direct Download as PDF button use karein.");
        return;
      }

      win.document.write(
        '<!DOCTYPE html><html><head><title>Assent Public School - ' + state.term + ' Notice (2-in-1 A4)</title>' +
        '<style>@page { size: A4 portrait; margin: 4mm; } body { margin: 0; padding: 0; background: #fff; }</style>' +
        '</head><body>' +
        buildFullDualA4SheetHTML() +
        '<script>window.onload = function() { window.print(); };<\/script>' +
        '</body></html>'
      );
      win.document.close();
    }
  };

  window.addEventListener("DOMContentLoaded", function() {
    ExamNoticeModule.init();
  });
})();
