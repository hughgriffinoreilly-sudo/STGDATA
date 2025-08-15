
// --- Password Gate ---
const PWD_HASH_HEX = "e7f8d217b4fdc9b141bffe3277eb98546f5992bc530db655b5afac8d87338d6c"; // sha256('JAGUARS')

async function sha256Hex(str) {
  const enc = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  const arr = Array.from(new Uint8Array(digest));
  return arr.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function unlockIfValid() {
  const input = document.getElementById('gateInput');
  const err = document.getElementById('gateErr');
  const val = input.value || "";
  try {
    const h = await sha256Hex(val);
    if (h === PWD_HASH_HEX) {
      document.getElementById('gate').style.display = 'none';
      // continue init after unlock
      await initApp();
    } else {
      err.textContent = "Incorrect password.";
    }
  } catch (e) {
    err.textContent = "This browser cannot verify the password.";
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('gateBtn');
  const input = document.getElementById('gateInput');
  btn.addEventListener('click', unlockIfValid);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') unlockIfValid();
  });
});

// Wrap original init in initApp and only call after unlock
// App: St. Gabriel Catholic School Student Database
const state = {
  data: [],
  normalized: [],
  activeIndex: -1,
};

const byId = (id) => document.getElementById(id);

// (replaced by multi-field search)
function __deprecated_normalizeName_do_not_use(name) {
  const raw = (name || "").trim();
  const lc = raw.toLowerCase();
  // If it looks like "Last, First"
  if (lc.includes(",")) {
    const [last, first] = lc.split(",").map(s => s.trim());
    return {
      raw,
      lc,
      tokens: [first, last, `${first} ${last}`, `${last} ${first}`].filter(Boolean)
    };
  }
  // Otherwise assume space-separated
  const parts = lc.split(/\s+/).filter(Boolean);
  const first = parts[0] || "";
  const last = parts.slice(1).join(" ");
  return {
    raw,
    lc,
    tokens: [first, last, `${first} ${last}`, `${last} ${first}`].filter(Boolean)
  };
}

// Compute age from birth date string (e.g., "2/29/20")
function computeAge(birthStr) {
  if (!birthStr) return "";
  // Try MM/DD/YY or M/D/YY
  const parsed = new Date(birthStr);
  if (isNaN(parsed.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  return age;
}

// Format date to a friendly string (preserve original if parsing fails)
function formatDate(birthStr) {
  const d = new Date(birthStr);
  if (isNaN(d.getTime())) return birthStr;
  const opts = { year: 'numeric', month: 'long', day: 'numeric' };
  return d.toLocaleDateString(undefined, opts);
}

// Render result card
function renderResult(student) {
  const result = byId('result');
  if (!student) {
    result.innerHTML = '<p class="muted">No matching student found.</p>';
    return;
  }
  const age = computeAge(student.birth_date);
  result.innerHTML = `
    <div class="card">
      <h2>${student.name}</h2>
      <div class="kv">
        <div class="label">Class</div><div>${student.homeroom || ""}</div>
        <div class="label">DOB</div><div>${formatDate(student.birth_date || "")}</div>
        <div class="label">Age</div><div>${Number.isFinite(age) ? age : ""}</div>
        <div class="label">Gender</div><div>${student.gender || ""}</div>
      </div>
    </div>
  `;
}

// Build suggestions
function buildSuggestions(matches) {
  const list = byId('suggestions');
  list.innerHTML = "";
  if (!matches.length) {
    list.classList.remove('visible');
    return;
  }
  matches.slice(0, 12).forEach((s, idx) => {
    const li = document.createElement('li');
    li.textContent = s.name;
    li.setAttribute('data-index', s._index);
    li.addEventListener('click', () => {
      selectIndex(s._index);
    });
    list.appendChild(li);
  });
  list.classList.add('visible');
}

function selectIndex(i) {
  const student = state.data[i];
  renderResult(student);
  const input = byId('searchInput');
  input.value = student.name;
  state.activeIndex = -1;
  byId('suggestions').classList.remove('visible');
}

function handleArrowNavigation(e) {
  const list = byId('suggestions');
  const items = Array.from(list.querySelectorAll('li'));
  if (!items.length) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.activeIndex = (state.activeIndex + 1) % items.length;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.activeIndex = (state.activeIndex - 1 + items.length) % items.length;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (state.activeIndex >= 0) {
      items[state.activeIndex].click();
    }
    return;
  } else {
    return;
  }
  items.forEach(el => el.classList.remove('active'));
  if (state.activeIndex >= 0) items[state.activeIndex].classList.add('active');
}

function __deprecated_fuzzyMatch_do_not_use(q, nameObj) {
  const needle = q.toLowerCase().trim();
  if (!needle) return false;
  // Simple contains match across tokens and full strings
  if (nameObj.lc.includes(needle)) return true;
  return nameObj.tokens.some(t => t.includes(needle));
}


// Helpers to normalize text and dates
const clean = (s) => (s || '').toString().trim();
const toLower = (s) => clean(s).toLowerCase();
const stripNonAlnum = (s) => toLower(s).replace(/[^a-z0-9]/g, '');

// Parse "Last, First" and "First Last"
function splitName(rawName) {
  const raw = clean(rawName);
  const lower = toLower(raw);
  if (lower.includes(',')) {
    const [last, first] = lower.split(',').map(s => s.trim());
    return { raw, first, last };
  }
  const parts = lower.split(/\s+/).filter(Boolean);
  const first = parts[0] || '';
  const last = parts.slice(1).join(' ');
  return { raw, first, last };
}

// Build multiple date representations to match user input
function buildDateKeys(birthStr) {
  const raw = clean(birthStr);
  const d = new Date(raw);
  if (isNaN(d)) {
    return [raw, stripNonAlnum(raw)];
  }
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const dd = String(d.getDate()).padStart(2,'0');
  const yyyy = String(d.getFullYear());
  const yy = yyyy.slice(-2);
  const monthLong = d.toLocaleString(undefined, { month: 'long' });
  const monthShort = d.toLocaleString(undefined, { month: 'short' });
  const keys = [
    `${mm}/${dd}/${yyyy}`,
    `${mm}/${dd}/${yy}`,
    `${yyyy}-${mm}-${dd}`,
    `${monthLong} ${d.getDate()}, ${yyyy}`,
    `${monthShort} ${d.getDate()}, ${yyyy}`,
    raw
  ];
  // Also stripped variants for flexible typing (e.g., "02292020")
  keys.push(...keys.map(stripNonAlnum));
  return Array.from(new Set(keys));
}

// Build a searchable index entry for each student
function buildIndexEntry(row) {
  const name = clean(row.name);
  const { first, last } = splitName(name);
  const homeroom = clean(row.homeroom);
  const gender = clean(row.gender);
  const dobKeys = buildDateKeys(row.birth_date);

  const nameForms = [
    name.toLowerCase(),
    `${first} ${last}`.trim(),
    `${last} ${first}`.trim(),
    first,
    last
  ].filter(Boolean);

  // A big bag of searchable strings
  const bag = Array.from(new Set([
    ...nameForms,
    homeroom.toLowerCase(),
    gender.toLowerCase(),
    ...dobKeys.map(k => k.toLowerCase())
  ]));

  // Also add stripped, alnum-only variants for loose matching
  const bagStripped = bag.map(stripNonAlnum);

  return {
    bag,
    bagStripped,
    first, last,
    _display: name
  };
}

// Flexible match: checks both normal and stripped bags
function matchesQuery(entry, q) {
  const qn = q.toLowerCase().trim();
  if (!qn) return false;
  if (entry.bag.some(s => s.includes(qn))) return true;
  const qstripped = stripNonAlnum(qn);
  if (qstripped && entry.bagStripped.some(s => s.includes(qstripped))) return true;
  return false;
}

async function initApp() {
  // load data
  const res = await fetch('data.json');
  const data = await res.json();
  // Deduplicate by name defensively
  const seen = new Set();
  const clean = [];
  for (const row of data) {
    const key = (row.name || '').trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      clean.push(row);
    }
  }
  state.data = clean.length ? clean : data;
  state.normalized = state.data.map((r, idx) => ({ _index: idx, ...buildIndexEntry(r) }));
  // Footer year
  document.getElementById('year').textContent = new Date().getFullYear();

  const input = byId('searchInput');
  input.addEventListener('input', () => {
    const q = input.value;
    if (!q) {
      byId('suggestions').classList.remove('visible');
      byId('result').innerHTML = '<p class="muted">Search to see a student\'s details (Age, Class, DOB, Gender).</p>';
      return;
    }
    const matches = state.normalized
      .map((nm, i) => ({ _index: i, nm }))
      .filter(obj => matchesQuery(obj.nm, q))
      .map(obj => ({ _index: obj._index, name: state.data[obj._index].name }));
    buildSuggestions(matches);
    // Auto-populate details with the top match as you type
    if (matches.length > 0) {
      const firstIndex = matches[0]._index;
      renderResult(state.data[firstIndex]);
    } else {
      byId('result').innerHTML = '<p class="muted">No matching student found.</p>';
    }
  });

  input.addEventListener('keydown', handleArrowNavigation);
}

document.addEventListener('click', (e) => {
  const sugg = byId('suggestions');
  if (!sugg.contains(e.target) && e.target !== byId('searchInput')) {
    sugg.classList.remove('visible');
  }
});


