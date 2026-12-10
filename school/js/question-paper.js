// Strict Hierarchy Parser & Auto-Metadata Question Paper Controller
// (Includes Smart Math Grid, Vertical Column Sums & Student Writing Space Engine)

const CLASS_SUBJECT_CATALOG = {
  "Nur & Play": ["Hindi", "English", "Math", "Drawing"],
  "LKG":        ["Hindi", "English", "Math", "Drawing"],
  "UKG":        ["Hindi", "English", "Math", "EVS", "Drawing"],
  "1":          ["Hindi", "English", "Math", "Science", "SST", "Drawing"],
  "2":          ["Hindi", "English", "Math", "Science", "SST", "Drawing"],
  "3":          ["Hindi", "English", "Math", "Science", "SST", "Drawing"],
  "4":          ["Hindi", "English", "Math", "Science", "SST", "Drawing"],
  "5":          ["Hindi", "English", "Math", "Science", "SST", "Drawing"]
};

// Inject Print-Safe Math Layout Styles Automatically
(function injectMathPaperStyles() {
  if (document.getElementById("aps-math-paper-styles")) return;
  const style = document.createElement("style");
  style.id = "aps-math-paper-styles";
  style.textContent = `
    .math-grid-table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 10px 0;
      table-layout: fixed;
    }
    .math-grid-table td {
      border: 1.5px solid #1e293b;
      height: 26px;
      text-align: center;
      font-weight: 700;
      font-size: 13px;
      padding: 2px;
    }
    .math-grid-table td:first-child {
      background: #f1f5f9;
      width: 34px;
    }
    .math-vsum-row {
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      margin: 6px 0 10px 0;
      justify-content: flex-start;
    }
    .math-vsum-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 12px;
      min-width: 112px;
      background: #ffffff;
      font-family: 'Courier New', Courier, monospace;
      font-weight: 700;
      font-size: 13.5px;
    }
    .math-vsum-label {
      font-family: inherit;
      font-weight: 800;
      margin-bottom: 4px;
      color: #0f172a;
    }
    .math-vsum-line {
      white-space: pre;
      line-height: 1.45;
      letter-spacing: 0.5px;
    }
    .math-vsum-ans-box {
      margin-top: 4px;
      border-top: 1.5px solid #0f172a;
      border-bottom: 1.5px solid #0f172a;
      height: 24px;
      width: 100%;
    }
    .math-gs-table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 8px 0;
      font-size: 13px;
    }
    .math-gs-table th, .math-gs-table td {
      border: 1px solid #334155;
      padding: 5px 8px;
      text-align: left;
    }
    .math-gs-table th {
      background: #f1f5f9;
      font-weight: 700;
      text-align: center;
    }
    .math-gs-table td.write-cell {
      width: 34%;
      height: 24px;
    }
    .qp-write-box {
      display: inline-block;
      min-width: 48px;
      height: 20px;
      border: 1.3px solid #1e293b;
      border-radius: 3px;
      vertical-align: middle;
      margin: 0 3px;
      background: #fff;
    }
    .qp-write-circle {
      display: inline-block;
      width: 18px;
      height: 18px;
      border: 1.3px solid #1e293b;
      border-radius: 50%;
      vertical-align: middle;
      margin: 0 4px;
    }
    .qp-write-line {
      display: inline-block;
      min-width: 95px;
      border-bottom: 1.3px solid #1e293b;
      height: 16px;
      vertical-align: baseline;
      margin: 0 3px;
    }
    .qp-ans-full-line {
      display: block;
      width: 100%;
      border-bottom: 1.3px solid #1e293b;
      height: 24px;
      margin-top: 4px;
    }
    .qp-num-strip {
      letter-spacing: 2px;
      word-spacing: 10px;
      font-weight: 600;
      padding: 4px 0;
      font-size: 13.5px;
    }
  `;
  document.head.appendChild(style);
})();

window.addEventListener("DOMContentLoaded", () => {
  populateSubjectDropdown();
  syncPaperMeta();
});

function populateSubjectDropdown() {
  const cls = document.getElementById("qpClass").value;
  const list = CLASS_SUBJECT_CATALOG[cls] || [];
  const sel = document.getElementById("qpSubject");
  sel.innerHTML = "";
  list.forEach(sub => {
    sel.innerHTML += `<option value="${sub}">${sub}</option>`;
  });
}

function syncPaperMeta() {
  const cls = document.getElementById("qpClass").value;
  const sub = document.getElementById("qpSubject").value;
  const term = document.getElementById("qpTerm").value;
  const time = document.getElementById("qpTime").value;

  // 1. Auto Full Marks Detection
  const fm = (sub === "Drawing") ? 50 : 100;
  document.getElementById("qpFullMarks").value = fm;

  // 2. Auto Date Fetch from Exam Planner
  let scheduledDate = "";
  if (typeof SchoolDB !== "undefined" && SchoolDB.KEYS && typeof SchoolDB.get === "function") {
    const plans = SchoolDB.get(SchoolDB.KEYS.EXAM_PLANS, {});
    if (plans[cls] && plans[cls][term] && plans[cls][term].schedule) {
      scheduledDate = plans[cls][term].schedule[sub] || "";
    }
  }
  
  if (scheduledDate) {
    document.getElementById("qpDate").value = scheduledDate;
  }

  const userDate = document.getElementById("qpDate").value;

  // 3. Update Preview Header Elements
  document.getElementById("previewTermBadge").innerText = `EXAMINATION: ${term.toUpperCase()} (2026-2027)`;
  document.getElementById("previewClass").innerText = cls;
  document.getElementById("previewSubject").innerText = sub;
  document.getElementById("previewFM").innerText = fm;
  document.getElementById("previewTime").innerText = time;
  document.getElementById("previewDate").innerText = userDate || "___________";
}

document.getElementById("qpClass").addEventListener("change", () => {
  populateSubjectDropdown();
  syncPaperMeta();
});

// Helper: Escape HTML safely before injecting writing boxes/lines
function escapeHtmlSafe(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Helper: Convert [   ], (  ), and _____ into crisp printable writing spaces
function formatMathWritingSpaces(text) {
  let html = escapeHtmlSafe(text);
  // Replace [   ] with bordered answer box
  html = html.replace(/\[\s*\]/g, '<span class="qp-write-box"></span>');
  // Replace (   ) at end or after option with circle checkbox
  html = html.replace(/\(\s*\)/g, '<span class="qp-write-circle"></span>');
  // Replace long underscores ____ with clean bottom line
  html = html.replace(/_{4,}/g, '<span class="qp-write-line"></span>');
  return html;
}

// Helper: Render Pipe Table (| 5 |   |   | ...) into 10-column square grid
function buildMathPipeGrid(pipeLines) {
  const table = document.createElement("table");
  table.className = "math-grid-table";
  pipeLines.forEach(line => {
    const rawCells = line.replace(/^\||\|$/g, "").split("|");
    // Ensure at least 10 cells for multiplication tables (1 to 10)
    while (rawCells.length < 10) rawCells.push("");
    const tr = document.createElement("tr");
    rawCells.slice(0, 10).forEach(cell => {
      const td = document.createElement("td");
      td.innerText = cell.trim();
      tr.appendChild(td);
    });
    table.appendChild(tr);
  });
  return table;
}

// Helper: Render Side-by-Side Vertical Addition / Subtraction Blocks
function buildVerticalSumsRow(lines) {
  const rowDiv = document.createElement("div");
  rowDiv.className = "math-vsum-row";

  // Split lines into individual blocks starting with (a), (b), (c)...
  let blocks = [];
  let cur = null;

  lines.forEach(line => {
    // Check if line contains multiple horizontal columns like "(a) ₹ P   (b) ₹ P   (c) ₹ P"
    if (/\([a-z]\)/i.test(line) && (line.match(/\([a-z]\)/gi) || []).length > 1) {
      // Multi-column pasted block: split by 3+ spaces
      const cols = line.split(/\s{3,}/);
      cols.forEach((colText, idx) => {
        if (!blocks[idx]) blocks[idx] = [];
        blocks[idx].push(colText);
      });
    } else if (blocks.length > 1 && !/^\([a-z]\)/i.test(line)) {
      const cols = line.split(/\s{3,}/);
      cols.forEach((colText, idx) => {
        if (blocks[idx]) blocks[idx].push(colText);
      });
    } else {
      if (/^\([a-z]\)/i.test(line)) {
        if (cur) blocks.push(cur);
        cur = [line];
      } else {
        if (!cur) cur = [];
        cur.push(line);
      }
    }
  });
  if (cur) blocks.push(cur);

  blocks.forEach(blk => {
    const card = document.createElement("div");
    card.className = "math-vsum-card";

    blk.forEach((bLine, i) => {
      if (/^[-_=]{4,}$/.test(bLine.trim())) return; // Skip dashed separator, we draw real border
      const div = document.createElement("div");
      div.className = (i === 0) ? "math-vsum-label" : "math-vsum-line";
      div.innerText = bLine;
      card.appendChild(div);
    });

    const ansBox = document.createElement("div");
    ansBox.className = "math-vsum-ans-box";
    card.appendChild(ansBox);
    rowDiv.appendChild(card);
  });

  return rowDiv;
}

// Helper: Render Greatest & Smallest 3-Column Table
function buildGreatestSmallestTable(lines) {
  const table = document.createElement("table");
  table.className = "math-gs-table";

  const thead = document.createElement("thead");
  thead.innerHTML = `<tr><th>Digits</th><th>Greatest</th><th>Smallest</th></tr>`;
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  lines.forEach(line => {
    if (/greatest/i.test(line) && /smallest/i.test(line) && !/^\([a-z]\)/i.test(line)) return;
    // Extract "(a) 2, 3, 0" part before underscores
    const cleanDigits = line.replace(/_{2,}/g, "").replace(/greatest|smallest|[:\->]/gi, "").trim();
    if (!cleanDigits) return;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><b>${escapeHtmlSafe(cleanDigits)}</b></td><td class="write-cell"></td><td class="write-cell"></td>`;
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  return table;
}

// Strict Hierarchical Sequencing Parser (Preserves Other Subjects + Enhances Math)
function parseAndRenderPaper() {
  const raw = document.getElementById("rawQuestionText").value.trim();
  const bodyContainer = document.getElementById("previewBody");
  bodyContainer.innerHTML = "";

  if (!raw) {
    bodyContainer.innerHTML = "<p><i>No questions entered. Paste questions above and click Format.</i></p>";
    return;
  }

  // Keep raw spacing inside lines for vertical math alignment, only trim right side
  const rawLines = raw.split("\n").map(l => l.replace(/\s+$/, "")).filter(l => l.trim().length > 0);
  let parsedStructure = [];
  let currentParent = null;

  // Support both "1." and "1)" as parent question markers
  const parentPattern = /^(q\.?\s*\d+|question\s*\d+|\d+[\.\)])/i;
  const subPattern = /^(\([a-z0-9]+\)|[a-z]\.|\([ivx]+\)|[ivx]+\.)/i;

  rawLines.forEach(line => {
    const trimmed = line.trim();
    // Skip header line if user accidentally pasted "Class I | Math"
    if (/^class\s+[ivx0-9]+\s*\|/i.test(trimmed)) return;

    if (parentPattern.test(trimmed)) {
      if (currentParent) parsedStructure.push(currentParent);
      currentParent = { title: trimmed, subItems: [] };
    } else if (subPattern.test(trimmed)) {
      if (currentParent) {
        currentParent.subItems.push(line);
      } else {
        currentParent = { title: "Questions:", subItems: [line] };
      }
    } else {
      if (currentParent && currentParent.subItems.length > 0) {
        currentParent.subItems.push(line);
      } else if (currentParent && trimmed.startsWith("|")) {
        currentParent.subItems.push(line);
      } else if (currentParent && (/^ans\s*:/i.test(trimmed) || /^[\d,\s]+$/.test(trimmed) || /greatest/i.test(trimmed))) {
        currentParent.subItems.push(line);
      } else if (currentParent) {
        currentParent.title += " " + trimmed;
      } else {
        currentParent = { title: trimmed, subItems: [] };
      }
    }
  });

  if (currentParent) parsedStructure.push(currentParent);

  // Render parsed tree into DOM with sequence preservation
  parsedStructure.forEach(pq => {
    const parentDiv = document.createElement("div");
    parentDiv.className = "qp-parent-q";

    const titleDiv = document.createElement("div");
    titleDiv.className = "qp-parent-title";
    titleDiv.innerHTML = formatMathWritingSpaces(pq.title);
    parentDiv.appendChild(titleDiv);

    if (pq.subItems.length > 0) {
      const trimmedItems = pq.subItems.map(s => s.trim());

      // CASE A: Multiplication / Number Pipe Table Grid (| 5 |   |   | ...)
      if (trimmedItems.every(s => s.startsWith("|"))) {
        parentDiv.appendChild(buildMathPipeGrid(trimmedItems));
        bodyContainer.appendChild(parentDiv);
        return;
      }

      // CASE B: Vertical ₹ / P Addition & Subtraction Sums
      const isVerticalMoneySum = trimmedItems.some(s => /₹/.test(s) && /\bP\b/.test(s)) ||
                                 trimmedItems.some(s => /^[-_=]{4,}$/.test(s));
      if (isVerticalMoneySum) {
        parentDiv.appendChild(buildVerticalSumsRow(pq.subItems));
        bodyContainer.appendChild(parentDiv);
        return;
      }

      // CASE C: Greatest & Smallest Number Table
      const isGreatestSmallest = /greatest/i.test(pq.title) && /smallest/i.test(pq.title);
      if (isGreatestSmallest) {
        parentDiv.appendChild(buildGreatestSmallestTable(trimmedItems));
        bodyContainer.appendChild(parentDiv);
        return;
      }

      // CASE D: Number Strip + Full-Width Writing Line (Tick odd / Circle even / Ascending order)
      const hasNumberStrip = trimmedItems.length <= 2 && /^[\d,\s]+$/.test(trimmedItems[0]);
      if (hasNumberStrip) {
        const stripDiv = document.createElement("div");
        stripDiv.className = "qp-num-strip";
        stripDiv.innerText = trimmedItems[0];
        parentDiv.appendChild(stripDiv);

        if (trimmedItems[1] && /^ans/i.test(trimmedItems[1])) {
          const ansWrap = document.createElement("div");
          ansWrap.style.cssText = "display:flex; align-items:flex-end; gap:6px; margin-top:4px;";
          ansWrap.innerHTML = `<b>Ans:</b><span class="qp-ans-full-line"></span>`;
          parentDiv.appendChild(ansWrap);
        }
        bodyContainer.appendChild(parentDiv);
        return;
      }

      // CASE E: Standard Sub-Items (Works for Divide, Ordinal, MCQ, and all other subjects)
      // Split inline "(a) ... (b) ..." if pasted on the same line
      let expandedItems = [];
      trimmedItems.forEach(item => {
        const splitMatch = item.split(/\s{3,}(?=\([a-z0-9]+\))/i);
        splitMatch.forEach(part => expandedItems.push(part.trim()));
      });

      const isShort = expandedItems.every(item => item.length < 48);
      const subList = document.createElement("div");
      subList.className = "qp-sub-list" + (isShort && expandedItems.length >= 2 ? " two-col-grid" : "");

      expandedItems.forEach(item => {
        const itemDiv = document.createElement("div");
        itemDiv.className = "qp-sub-item";
        itemDiv.style.padding = "3px 0";
        itemDiv.innerHTML = formatMathWritingSpaces(item);
        subList.appendChild(itemDiv);
      });

      parentDiv.appendChild(subList);
    }

    bodyContainer.appendChild(parentDiv);
  });
}
