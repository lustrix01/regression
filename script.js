// ── GLOBAL STATE ───────────────────────────────────────────────
const LABELS = [
  'Pregnancies', 'Glucose', 'BloodPressure', 'SkinThickness',
  'Insulin', 'BMI', 'DiabetesPedigreeFunction', 'Age'
];
const KEYS = [
  'Pregnancies', 'Glucose', 'BloodPressure', 'SkinThickness',
  'Insulin', 'BMI', 'DiabetesPedigreeFunction', 'Age'
];
const TARGET = 'Outcome';

let DATA = [];
let SLOPES = [];
let INTERCEPTS = [];
let X_MEANS = [];
let Y_MEAN = 0;

// ── UTILITIES ──────────────────────────────────────────────────
const sum = arr => arr.reduce((a, b) => a + b, 0);
const mean = arr => sum(arr) / arr.length;
const fmt = n => n.toFixed(4);

function setStep(n) {
  for (let i = 1; i <= 3; i++) {
    const el = document.getElementById('step' + i);
    el.classList.remove('active', 'done');
    if (i < n) el.classList.add('done');
    else if (i === n) el.classList.add('active');
  }
}

// ── FILE UPLOAD ────────────────────────────────────────────────
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');

fileInput.addEventListener('change', e => {
  if (e.target.files.length) loadFile(e.target.files[0]);
});

dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) loadFile(e.dataTransfer.files[0]);
});

// ── PARSE CSV ──────────────────────────────────────────────────
function loadFile(file) {
  const reader = new FileReader();
  reader.onload = evt => parseCSV(evt.target.result, file.name);
  reader.readAsText(file);
}

function parseCSV(text, name) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) {
    alert('CSV file must have at least a header row and one data row.');
    return;
  }

  const firstLine = lines[0];
  const sep = firstLine.includes(',') ? ',' : (firstLine.includes('\t') ? '\t' : ',');
  const headers = firstLine.split(sep).map(h => h.trim().replace(/^"|"$/g, ''));

  const aliases = {
    Pregnancies: ['pregn'],
    Glucose: ['gluco'],
    BloodPressure: ['blood', 'bp', 'pressure'],
    SkinThickness: ['skin'],
    Insulin: ['insul'],
    BMI: ['bmi'],
    DiabetesPedigreeFunction: ['pedigree', 'dpf', 'pedi'],
    Age: ['age'],
    Outcome: ['outcome', 'diabet', 'target', 'label', 'class']
  };

  const colIdx = {};
  for (const [field, pats] of Object.entries(aliases)) {
    const found = headers.find(h => pats.some(p => h.toLowerCase().replace(/[\s_]/g, '').includes(p)));
    if (found) colIdx[field] = headers.indexOf(found);
  }

  const allFields = [...KEYS, TARGET];
  const missing = allFields.filter(f => colIdx[f] === undefined);
  if (missing.length > 0) {
    alert('Could not find columns: ' + missing.join(', ') + '\n\nDetected headers: ' + headers.join(', '));
    return;
  }

  DATA = [];
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(sep).map(c => c.trim().replace(/^"|"$/g, ''));
    if (row.length < 2) continue;
    const obj = {};
    let ok = true;
    for (const f of allFields) {
      const v = parseFloat(row[colIdx[f]]);
      if (isNaN(v)) {
        ok = false;
        break;
      }
      obj[f] = v;
    }
    if (ok) DATA.push(obj);
  }

  if (DATA.length === 0) {
    alert('No valid numeric rows found. Please check your file format.');
    return;
  }

  document.getElementById('fileName').textContent = name;
  document.getElementById('rowCount').textContent = '· ' + DATA.length + ' rows loaded';
  document.getElementById('fileBadge').classList.add('show');

  buildModel();
}

// ── BUILD MODEL ────────────────────────────────────────────────
function buildModel() {
  const yArr = DATA.map(d => d[TARGET]);
  Y_MEAN = mean(yArr);
  SLOPES = [];
  INTERCEPTS = [];
  X_MEANS = [];

  KEYS.forEach(key => {
    const xArr = DATA.map(d => d[key]);
    const xm = mean(xArr);
    X_MEANS.push(xm);
    const num = sum(xArr.map((x, i) => (x - xm) * (yArr[i] - Y_MEAN)));
    const den = sum(xArr.map(x => Math.pow(x - xm, 2)));
    const m = den === 0 ? 0 : num / den;
    SLOPES.push(m);
    INTERCEPTS.push(Y_MEAN - m * xm);
  });

  const overallB = mean(INTERCEPTS);

  document.getElementById('computationArea').classList.add('show');
  setStep(2);

  renderDataPreview();
  renderVarBlocks(yArr);
  renderInterceptTable(overallB);
  renderModelEquation(overallB);

  document.getElementById('predSection').classList.add('show');
  setStep(3);

  setTimeout(() => document.getElementById('computationArea').scrollIntoView({ behavior: 'smooth' }), 250);
}

// ── DATA PREVIEW ───────────────────────────────────────────────
function renderDataPreview() {
  const show = Math.min(DATA.length, 10);
  document.getElementById('dataPreviewDesc').textContent =
    'Showing first ' + show + ' of ' + DATA.length + ' records  |  ȳ (Outcome mean) = ' + Y_MEAN.toFixed(4);

  let h = '<table><thead><tr><th>#</th>';
  LABELS.forEach((l, i) => h += `<th>x${i + 1} · ${l}</th>`);
  h += '<th>y · Outcome</th></tr></thead><tbody>';

  DATA.slice(0, show).forEach((row, i) => {
    h += `<tr><td>${i + 1}</td>`;
    KEYS.forEach(k => h += `<td>${fmt(row[k])}</td>`);
    h += `<td>${row[TARGET]}</td></tr>`;
  });
  if (DATA.length > show) h += `<tr><td colspan="${KEYS.length + 2}" style="text-align:center;color:var(--text-muted);padding:10px;font-size:0.72rem">… ${DATA.length - show} more rows not shown …</td></tr>`;

  h += '<tr class="row-mean"><td>x̄ / ȳ</td>';
  KEYS.forEach((_, i) => h += `<td>${X_MEANS[i].toFixed(4)}</td>`);
  h += `<td>${Y_MEAN.toFixed(4)}</td></tr>`;
  h += '</tbody></table>';
  document.getElementById('dataPreviewTable').innerHTML = h;
}

// ── PER-VARIABLE BLOCKS ────────────────────────────────────────
function renderVarBlocks(yArr) {
  const container = document.getElementById('varBlocks');
  container.innerHTML = '';

  KEYS.forEach((key, idx) => {
    const xArr = DATA.map(d => d[key]);
    const xm = X_MEANS[idx], m = SLOPES[idx], b = INTERCEPTS[idx];
    const fullProd = sum(xArr.map((x, i) => (x - xm) * (yArr[i] - Y_MEAN)));
    const fullSq = sum(xArr.map(x => Math.pow(x - xm, 2)));

    const div = document.createElement('div');
    div.className = 'card';
    div.style.animationDelay = (idx * 0.05) + 's';

    let h = `<div class="card-title">Variable x${idx + 1} — ${LABELS[idx]}</div>`;
    h += `<div class="card-desc">m${idx + 1} = Σ[(x${idx + 1}−x̄${idx + 1})(y−ȳ)] ÷ Σ[(x${idx + 1}−x̄${idx + 1})²]&nbsp;&nbsp;|&nbsp;&nbsp;b${idx + 1} = ȳ − m${idx + 1}·x̄${idx + 1}</div>`;

    h += '<div class="table-wrap"><table><thead><tr>';
    [`x${idx + 1}`, 'y (Outcome)', `x${idx + 1} − x̄${idx + 1}`, 'y − ȳ', `(x${idx + 1}−x̄${idx + 1})(y−ȳ)`, `(x${idx + 1}−x̄${idx + 1})²`]
      .forEach(c => h += `<th>${c}</th>`);
    h += '</tr></thead><tbody>';

    const showN = Math.min(DATA.length, 10);
    DATA.slice(0, showN).forEach(row => {
      const xi = row[key], yi = row[TARGET], dx = xi - xm, dy = yi - Y_MEAN;
      h += `<tr><td>${fmt(xi)}</td><td>${fmt(yi)}</td><td>${fmt(dx)}</td><td>${fmt(dy)}</td><td>${fmt(dx * dy)}</td><td>${fmt(dx * dx)}</td></tr>`;
    });
    if (DATA.length > showN) h += `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:8px;font-size:0.72rem">… ${DATA.length - showN} more rows …</td></tr>`;

    h += `<tr class="row-mean"><td>x̄ = ${xm.toFixed(4)}</td><td>ȳ = ${Y_MEAN.toFixed(4)}</td><td></td><td></td><td></td><td></td></tr>`;
    h += `<tr class="row-total"><td colspan="4">Total</td><td>${fullProd.toFixed(4)}</td><td>${fullSq.toFixed(4)}</td></tr>`;
    h += '</tbody></table></div>';

    h += `<div class="callout-row">
      <div class="callout-box"><div class="cb-label">Slope m${idx + 1}</div><div class="cb-value">${m.toFixed(6)}</div></div>
      <div class="callout-box"><div class="cb-label">Y-Intercept b${idx + 1} = ȳ − m${idx + 1}·x̄${idx + 1}</div><div class="cb-value">${b.toFixed(6)}</div></div>
    </div>`;

    div.innerHTML = h;
    container.appendChild(div);
    if (idx < KEYS.length - 1) {
      const d = document.createElement('div');
      d.className = 'divider';
      container.appendChild(d);
    }
  });
}

// ── OVERALL INTERCEPT ──────────────────────────────────────────
function renderInterceptTable(overallB) {
  let h = '<table><thead><tr>';
  LABELS.forEach((l, i) => h += `<th>b${i + 1} · ${l}</th>`);
  h += '<th>Sum</th><th>÷ 8 = b</th></tr></thead><tbody><tr>';
  INTERCEPTS.forEach(b => h += `<td>${b.toFixed(6)}</td>`);
  h += `<td style="color:var(--text-muted)">${sum(INTERCEPTS).toFixed(6)}</td>`;
  h += `<td style="color:var(--accent);font-weight:700">${overallB.toFixed(6)}</td></tr>`;
  h += '</tbody></table>';
  document.getElementById('overallInterceptTable').innerHTML = h;

  let sg = '';
  KEYS.forEach((_, i) => {
    sg += `<div class="sg-card">
      <div class="sg-label">x${i + 1} · ${LABELS[i]}</div>
      <div class="sg-slope">m${i + 1} = ${SLOPES[i].toFixed(5)}</div>
      <div class="sg-b">b${i + 1} = ${INTERCEPTS[i].toFixed(5)}</div>
    </div>`;
  });
  document.getElementById('summaryGrid').innerHTML = sg;
}

// ── MODEL EQUATION ─────────────────────────────────────────────
function renderModelEquation(overallB) {
  let terms = SLOPES.map((m, i) => {
    const sign = m >= 0 ? (i === 0 ? '' : ' + ') : ' ';
    return `${sign}(${m.toFixed(4)})x${i + 1}`;
  }).join('');
  const bSign = overallB >= 0 ? ' + ' : ' ';

  document.getElementById('modelBox').innerHTML = `
    <h2>✅ Final Multi-Variate Regression Model</h2>
    <div class="eq-pill">y = m₁x₁ + m₂x₂ + m₃x₃ + m₄x₄ + m₅x₅ + m₆x₆ + m₇x₇ + m₈x₈ + b</div>
    <br>
    <div class="eq-pill">y = ${terms}${bSign}(${overallB.toFixed(4)})</div>
    <div class="eq-note">Threshold: raw score ≥ 0.5 → Outcome = 1 (With Diabetes) &nbsp;·&nbsp; raw score &lt; 0.5 → Outcome = 0 (No Diabetes)</div>
  `;
}

// ── PREDICT ────────────────────────────────────────────────────
function predict() {
  const vals = [];
  for (let i = 1; i <= 8; i++) {
    const v = parseFloat(document.getElementById('i' + i).value);
    if (isNaN(v)) {
      alert('Please fill in all 8 patient fields before predicting.');
      return;
    }
    vals.push(v);
  }

  const overallB = mean(INTERCEPTS);
  let rawScore = overallB;
  SLOPES.forEach((m, i) => rawScore += m * vals[i]);
  const outcome = rawScore >= 0.5 ? 1 : 0;
  const isDM = outcome === 1;

  // Substitution table
  let tbl = '<table><thead><tr>';
  LABELS.forEach((l, i) => tbl += `<th>x${i + 1} · ${l}</th>`);
  tbl += '<th>Raw y</th><th>Outcome</th></tr></thead><tbody><tr>';
  vals.forEach(v => tbl += `<td>${v}</td>`);
  tbl += `<td style="color:var(--accent);font-weight:700">${rawScore.toFixed(6)}</td>`;
  tbl += `<td style="color:${isDM ? 'var(--danger-dark)' : 'var(--success-dark)'};font-weight:700">${outcome}</td>`;
  tbl += '</tr></tbody></table>';
  document.getElementById('predSubTable').innerHTML = tbl;

  // Step string
  let step = 'y = ';
  SLOPES.forEach((m, i) => {
    const sign = m >= 0 ? (i === 0 ? '' : ' + ') : ' ';
    step += `${sign}(${m.toFixed(4)})(${vals[i]})`;
  });
  const bSign = overallB >= 0 ? ' + ' : ' ';
  step += `${bSign}(${overallB.toFixed(4)})\ny = ${rawScore.toFixed(6)}`;
  document.getElementById('predStepStr').textContent = step;

  // Result card
  document.getElementById('predResultCard').innerHTML = `
    <div class="result-card ${isDM ? 'dm' : 'ok'}">
      <div class="res-eyebrow">Prediction Result</div>
      <div class="res-num">${outcome}</div>
      <div class="res-label">${isDM ? '⚠️ With Diabetes' : '✅ No Diabetes'}</div>
      <div class="res-raw">Raw Score: ${rawScore.toFixed(6)} &nbsp;|&nbsp; Threshold: 0.5 &nbsp;|&nbsp; ${rawScore.toFixed(6)} ${isDM ? '≥' : '<'} 0.5</div>
    </div>
  `;

  document.getElementById('predResult').className = 'show';
  setTimeout(() => document.getElementById('predResult').scrollIntoView({ behavior: 'smooth' }), 120);
}

function clearPred() {
  for (let i = 1; i <= 8; i++) document.getElementById('i' + i).value = '';
  document.getElementById('predResult').className = '';
}
