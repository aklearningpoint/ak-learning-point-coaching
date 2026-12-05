// =========================================================================
// STATIC PRINT ENGINE: CUSTOM INSTITUTION HEADER, ECO/CLEAR FONT MODES & SEPARATE ANSWER KEY
// File: js/quiz-print-engine.js (Complete Full-File Replaceable Code)
// =========================================================================

function escapeQuizPrintHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveQuizQuestionAnswerLetter(item, opts) {
  var letters = ["a", "b", "c", "d", "e"];
  var raw = undefined;

  var candidateKeys = ["correct", "correctOption", "ans", "answer", "rightAns", "correctAnswer", "correctIndex", "key"];
  for (var i = 0; i < candidateKeys.length; i++) {
    if (item[candidateKeys[i]] !== undefined && item[candidateKeys[i]] !== null && item[candidateKeys[i]] !== "") {
      raw = item[candidateKeys[i]];
      break;
    }
  }

  if (raw === undefined) return "—";

  if (typeof raw === "number") {
    if (raw >= 0 && raw < letters.length) return letters[raw];
    if (raw >= 1 && raw <= letters.length) return letters[raw - 1];
  }

  var str = String(raw).trim();
  if (/^\d+$/.test(str)) {
    var num = parseInt(str, 10);
    if (num >= 0 && num < letters.length) return letters[num];
    if (num >= 1 && num <= letters.length) return letters[num - 1];
  }

  var letterMatch = str.toLowerCase().replace(/^option\s*/i, "").replace(/[\(\)\.\:\-\s]/g, "");
  if (letters.indexOf(letterMatch) !== -1) {
    return letterMatch;
  }

  if (Array.isArray(opts) && opts.length > 0) {
    var cleanTarget = str.toLowerCase().replace(/^\([a-e]\)\s*/i, "").trim();
    for (var j = 0; j < opts.length; j++) {
      var cleanOpt = String(opts[j] || "").toLowerCase().replace(/^\([a-e]\)\s*/i, "").trim();
      if (cleanOpt && cleanOpt === cleanTarget) {
        return letters[j] || str;
      }
    }
  }

  return str;
}

function openQuizPrintSetupModal(idx) {
  var quiz = (typeof activeTeacherQuizzes !== "undefined") ? activeTeacherQuizzes[idx] : null;
  if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
    alert("Is quiz me koi questions nahi mile!");
    return;
  }

  var savedInstName = localStorage.getItem("ak_print_inst_name") || "AK LEARNING POINT COACHING";
  var savedInstSub = localStorage.getItem("ak_print_inst_sub") || "Singhiya Khurd, Samastipur, Bihar";
  var savedFontMode = localStorage.getItem("ak_print_font_mode") || "eco";
  var totalQ = quiz.questions.length;

  var existing = document.getElementById("quizPrintSetupModal");
  if (existing) existing.remove();

  var modalHtml = '<div class="modal-overlay" style="display:flex; z-index:4500;" id="quizPrintSetupModal">' +
    '<div class="modal-card" style="max-width:460px; width:92%;">' +
      '<div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">' +
        '<h3 style="margin:0; color:#0f172a;"><i class="fas fa-print" style="color:#059669;"></i> Print Question Paper Setup</h3>' +
        '<button class="close-btn" onclick="document.getElementById(\'quizPrintSetupModal\').remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;"><i class="fas fa-times"></i></button>' +
      '</div>' +

      '<div style="margin-top:12px; display:flex; flex-direction:column; gap:10px;">' +
        '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
          '<button type="button" onclick="document.getElementById(\'qpPrintInstName\').value=\'AK LEARNING POINT COACHING\'; document.getElementById(\'qpPrintInstSub\').value=\'Singhiya Khurd, Samastipur, Bihar\';" style="background:#eff6ff; color:#1e3a8a; border:1px solid #bfdbfe; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">AK Learning Point</button>' +
          '<button type="button" onclick="document.getElementById(\'qpPrintInstName\').value=\'ASSENT PUBLIC SCHOOL\'; document.getElementById(\'qpPrintInstSub\').value=\'Singhiya Khurd, Samastipur, Bihar - 848113\';" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">Assent Public School</button>' +
        '</div>' +

        '<div class="form-group" style="margin:0;">' +
          '<label style="font-size:0.82rem; font-weight:700;">Institution Name (Header Bold):</label>' +
          '<input type="text" id="qpPrintInstName" value="' + escapeQuizPrintHtml(savedInstName) + '" style="width:100%; padding:9px; border:1px solid #cbd5e1; border-radius:8px; font-weight:700;">' +
        '</div>' +

        '<div class="form-group" style="margin:0;">' +
          '<label style="font-size:0.82rem; font-weight:700;">Address / Sub-heading (Optional):</label>' +
          '<input type="text" id="qpPrintInstSub" value="' + escapeQuizPrintHtml(savedInstSub) + '" style="width:100%; padding:9px; border:1px solid #cbd5e1; border-radius:8px;">' +
        '</div>' +

        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          '<div class="form-group" style="margin:0;">' +
            '<label style="font-size:0.82rem; font-weight:700;">Full Marks:</label>' +
            '<input type="number" id="qpPrintFullMarks" value="' + totalQ + '" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px;">' +
          '</div>' +
          '<div class="form-group" style="margin:0;">' +
            '<label style="font-size:0.82rem; font-weight:700;">Font & Page Style:</label>' +
            '<select id="qpPrintFontMode" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-weight:700;">' +
              '<option value="eco" ' + (savedFontMode === "eco" ? "selected" : "") + '>Eco-Friendly Compact (10.5px - Min Pages)</option>' +
              '<option value="standard" ' + (savedFontMode === "standard" ? "selected" : "") + '>Standard Clear (12px)</option>' +
              '<option value="extra" ' + (savedFontMode === "extra" ? "selected" : "") + '>Extra Large (14px - Weak Eyesight)</option>' +
            '</select>' +
          '</div>' +
        '</div>' +

        '<div class="form-group" style="margin:0;">' +
          '<label style="font-size:0.82rem; font-weight:700;">Answer Key Page:</label>' +
          '<select id="qpPrintIncludeAns" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-weight:700;">' +
            '<option value="yes" selected>Yes (Alag Page par Answer Key)</option>' +
            '<option value="no">No (Sirf Student Paper)</option>' +
          '</select>' +
        '</div>' +

        '<button type="button" onclick="executeQuizEcoPrint(' + idx + ')" class="btn-primary" style="background:#059669; margin-top:6px;">' +
          '<i class="fas fa-print"></i> Generate & Print Question Paper' +
        '</button>' +
      '</div>' +
    '</div>' +
  '</div>';

  var div = document.createElement("div");
  div.innerHTML = modalHtml;
  document.body.appendChild(div.firstElementChild);
}

function executeQuizEcoPrint(idx) {
  var instName = (document.getElementById("qpPrintInstName").value || "AK LEARNING POINT COACHING").trim();
  var instSub = (document.getElementById("qpPrintInstSub").value || "").trim();
  var fullMarks = document.getElementById("qpPrintFullMarks").value || "";
  var fontMode = document.getElementById("qpPrintFontMode").value || "eco";
  var includeAnswerKeyPage = (document.getElementById("qpPrintIncludeAns").value === "yes");

  localStorage.setItem("ak_print_inst_name", instName);
  localStorage.setItem("ak_print_inst_sub", instSub);
  localStorage.setItem("ak_print_font_mode", fontMode);

  var modal = document.getElementById("quizPrintSetupModal");
  if (modal) modal.remove();

  printActualQuizByIndex(idx, {
    instName: instName,
    instSub: instSub,
    fullMarks: fullMarks,
    fontMode: fontMode,
    includeAnswerKeyPage: includeAnswerKeyPage
  });
}

function printActualQuizByIndex(idx, customOpts) {
  var quiz = (typeof activeTeacherQuizzes !== "undefined") ? activeTeacherQuizzes[idx] : null;
  if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
    alert("Is quiz me koi questions nahi mile!");
    return;
  }

  if (!customOpts) {
    openQuizPrintSetupModal(idx);
    return;
  }

  var instName = customOpts.instName || "AK LEARNING POINT COACHING";
  var instSub = customOpts.instSub || "";
  var totalQ = quiz.questions.length;
  var fullMarks = customOpts.fullMarks || totalQ;
  var mode = customOpts.fontMode || "eco";
  var includeAnswerKeyPage = Boolean(customOpts.includeAnswerKeyPage);

  // Mode-based compact vs clear sizing
  var pageMargin = (mode === "eco") ? "6mm" : "8mm";
  var qFontSize = (mode === "eco") ? "10.5px" : (mode === "extra" ? "14px" : "12px");
  var optFontSize = (mode === "eco") ? "10px" : (mode === "extra" ? "13.5px" : "11.5px");
  var qLineHeight = (mode === "eco") ? "1.26" : "1.4";
  var qBlockMargin = (mode === "eco") ? "5px" : "9px";
  var qBlockPad = (mode === "eco") ? "3px" : "6px";
  var colGap = (mode === "eco") ? "14px" : "18px";
  var longOptLimit = (mode === "eco") ? 36 : 24;

  var letters = ["a", "b", "c", "d", "e"];
  var answerKeyCells = [];

  var questionsHtml = quiz.questions.map(function(item, qIdx) {
    var qText = item.q || item.question || item.text || "";
    var opts = Array.isArray(item.options) ? item.options : (Array.isArray(item.opts) ? item.opts : []);
    var ansLetter = resolveQuizQuestionAnswerLetter(item, opts);

    answerKeyCells.push(
      '<div class="ans-cell"><b>Q' + (qIdx + 1) + '.</b> (' + escapeQuizPrintHtml(ansLetter) + ')</div>'
    );

    var hasLongOpt = opts.some(function(o) { return String(o || "").length > longOptLimit; });
    var optsGridClass = hasLongOpt ? "eco-opts-stack" : "eco-opts-grid";

    var optsHtml = opts.map(function(optText, oIdx) {
      var lbl = letters[oIdx] || String(oIdx + 1);
      var cleanOptText = String(optText || "").replace(/^\([a-eA-E]\)\s*/, "");
      return '<div class="eco-opt"><b>(' + lbl + ')</b> ' + escapeQuizPrintHtml(cleanOptText) + '</div>';
    }).join("");

    return '<div class="eco-q-block">' +
      '<div class="eco-q-text"><b>Q' + (qIdx + 1) + '.</b> ' + escapeQuizPrintHtml(qText) + '</div>' +
      '<div class="' + optsGridClass + '">' + optsHtml + '</div>' +
    '</div>';
  }).join("");

  var durationLabel = (quiz.timerType === "per_question")
    ? (totalQ + " Qs × " + (quiz.timerValue || 30) + "s")
    : (quiz.timerType === "none" ? "No Limit" : ((quiz.timerValue || 15) + " Mins"));

  var separateAnswerPageHtml = includeAnswerKeyPage
    ? '<div class="answer-key-page">' +
        '<div class="eco-header">' +
          '<h1>' + escapeQuizPrintHtml(instName) + '</h1>' +
          (instSub ? '<div class="sub">' + escapeQuizPrintHtml(instSub) + '</div>' : '') +
          '<div class="eco-topic-pill">OFFICIAL ANSWER KEY • ' + escapeQuizPrintHtml(quiz.title) + ' (' + totalQ + ' Questions)</div>' +
        '</div>' +
        '<div class="ans-grid-5col">' + answerKeyCells.join("") + '</div>' +
      '</div>'
    : '';

  var printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup blocked! Browser settings me popups allow karein.");
    return;
  }

  printWindow.document.write(
    '<!DOCTYPE html>' +
    '<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>' + escapeQuizPrintHtml(quiz.title) + ' - ' + escapeQuizPrintHtml(instName) + '</title>' +
    '<style>' +
      '@page { size: A4 portrait; margin: ' + pageMargin + '; }' +
      '* { box-sizing: border-box; }' +
      'body { font-family: Arial, Helvetica, sans-serif; color: #000000; margin: 0; padding: 6px; background: #ffffff; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }' +
      '.eco-sheet { width: 100%; border: 2px solid #000; padding: 8px 10px; }' +
      '.eco-header { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 5px; margin-bottom: 5px; }' +
      '.eco-header h1 { margin: 0; font-size: 18px; font-weight: 900; letter-spacing: 0.4px; text-transform: uppercase; color: #000; }' +
      '.eco-header .sub { font-size: 10.5px; font-weight: 700; margin-top: 1px; color: #000; }' +
      '.eco-topic-pill { display: inline-block; border: 1.2px solid #000; padding: 2px 12px; border-radius: 10px; font-weight: 800; font-size: 11px; margin-top: 3px; background: #f8fafc; color: #000; }' +
      '.eco-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px; font-weight: 800; font-size: 10.5px; border-bottom: 1.2px solid #000; padding-bottom: 4px; margin-bottom: 4px; color: #000; }' +
      '.eco-stu-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: 10.5px; border-bottom: 1px dashed #444; padding-bottom: 4px; margin-bottom: 6px; color: #000; }' +
      '.eco-two-col { column-count: 2; column-gap: ' + colGap + '; column-rule: 1px solid #666; width: 100%; }' +
      '.eco-q-block { break-inside: avoid; page-break-inside: avoid; margin-bottom: ' + qBlockMargin + '; padding-bottom: ' + qBlockPad + '; border-bottom: 0.5px dotted #94a3b8; word-wrap: break-word; }' +
      '.eco-q-text { font-size: ' + qFontSize + '; font-weight: 700; color: #000000; margin-bottom: 2px; line-height: ' + qLineHeight + '; }' +
      '.eco-opts-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1px 8px; padding-left: 8px; font-size: ' + optFontSize + '; font-weight: 500; color: #000000; }' +
      '.eco-opts-stack { display: flex; flex-direction: column; gap: 1px; padding-left: 8px; font-size: ' + optFontSize + '; font-weight: 500; color: #000000; }' +
      '.eco-opt { word-wrap: break-word; overflow-wrap: break-word; line-height: ' + qLineHeight + '; color: #000000; }' +
      '.answer-key-page { page-break-before: always; break-before: page; width: 100%; border: 2px solid #000; padding: 12px 14px; margin-top: 14px; }' +
      '.ans-grid-5col { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }' +
      '.ans-cell { border: 1.2px solid #000; padding: 5px 6px; text-align: center; font-size: 11.5px; border-radius: 4px; background: #f8fafc; color: #000; }' +
      '@media print { body { padding: 0; } .answer-key-page { margin-top: 0; } }' +
    '</style></head><body>' +
    '<div class="eco-sheet">' +
      '<div class="eco-header">' +
        '<h1>' + escapeQuizPrintHtml(instName) + '</h1>' +
        (instSub ? '<div class="sub">' + escapeQuizPrintHtml(instSub) + '</div>' : '') +
        '<div class="eco-topic-pill">' + escapeQuizPrintHtml(quiz.title) + '</div>' +
      '</div>' +
      '<div class="eco-meta">' +
        '<span>Board: ' + escapeQuizPrintHtml(quiz.board || "CBSE") + '</span>' +
        '<span>Class: ' + escapeQuizPrintHtml(quiz.className || "All") + '</span>' +
        '<span>Subject: ' + escapeQuizPrintHtml(quiz.subject || "General") + '</span>' +
        '<span>Full Marks: ' + escapeQuizPrintHtml(String(fullMarks)) + ' | Time: ' + durationLabel + '</span>' +
      '</div>' +
      '<div class="eco-stu-row">' +
        '<span><b>Student Name:</b> ______________________</span>' +
        '<span><b>Roll / Mobile:</b> _______________</span>' +
        '<span><b>Date:</b> ___/___/2026</span>' +
      '</div>' +
      '<div class="eco-two-col">' + questionsHtml + '</div>' +
    '</div>' +
    separateAnswerPageHtml +
    '<script>window.onload = function() { setTimeout(function(){ window.print(); }, 250); };<\/script>' +
    '</body></html>'
  );
  printWindow.document.close();
}
