// ===== Football Matchmaker · אפליקציה ראשית =====

const POS_NAMES = {
  GK: "שוער", CB: "בלם", RB: "מגן ימני", LB: "מגן שמאלי", CDM: "קשר אחורי",
  CM: "קשר מרכזי", CAM: "קשר התקפי", RW: "כנף ימין", LW: "כנף שמאל", ST: "חלוץ",
};

const PHYSICAL_DEFS = [
  { key: "fitness",   q: "רמת הכושר הגופני הכללית", hint: "עד כמה אתה בכושר טוב באופן כללי" },
  { key: "speed",     q: "מהירות ריצה", hint: "כמה מהר אתה רץ עם וללא כדור" },
  { key: "stamina",   q: "סיבולת למשחק שלם", hint: "עד כמה אתה שומר על רמה גבוהה עד סוף המשחק" },
  { key: "strength",  q: "כוח פיזי", hint: "עמידה בחיכוך גופני מול יריב" },
  { key: "agility",   q: "זריזות ושינויי כיוון", hint: "כמה קל לך לשנות כיוון במהירות" },
  { key: "intensity", q: "עמידה במשחק אינטנסיבי", hint: "יכולת להחזיק קצב גבוה לאורך זמן" },
];

const ABILITY_DEFS = [
  { key: "ball_control", q: "שליטה בכדור", hint: "עד כמה אתה שומר על הכדור גם כשיריב לוחץ עליך" },
  { key: "dribbling",    q: "כדרור ומעבר שחקנים", hint: "היכולת לעבור יריב אחד על אחד" },
  { key: "passing",      q: "דיוק במסירות", hint: "כמה פעמים המסירה מגיעה בדיוק לחבר לקבוצה" },
  { key: "vision",       q: "ראיית משחק", hint: "עד כמה אתה מזהה מראש לאן כדאי למסור ואיפה יש מקום פנוי" },
  { key: "shooting",     q: "בעיטות לשער", hint: "היכולת לבעוט לכיוון השער בצורה מסוכנת" },
  { key: "shot_power",   q: "עוצמת בעיטה", hint: "כמה חזק אתה בועט" },
  { key: "finishing",    q: "דיוק מול השוער", hint: "עד כמה אתה מבקיע כשמגיעה הזדמנות" },
  { key: "heading",      q: "משחק ראש", hint: "נגיחות הגנתיות והתקפיות" },
  { key: "defending",    q: "הגנה ותיקולים", hint: "עד כמה אתה עוצר תוקפים ומוציא כדורים" },
  { key: "positioning",  q: "מיקום במגרש", hint: "עד כמה אתה עומד במקום הנכון בזמן הנכון" },
  { key: "decisions",    q: "קבלת החלטות", hint: "בחירה נכונה בין למסור, לכדרר או לבעוט" },
  { key: "teamwork",     q: "עבודת צוות", hint: "עד כמה אתה משחק עם הקבוצה ולא לבד" },
];

const App = {
  draft: {},
  build: { teamSize: 5, numTeams: 2, selected: new Set(), together: [], apart: [], locks: {}, result: null, seed: null },

  el() { return document.getElementById("app"); },

  sliderHTML(def, val) {
    const v = val == null ? 5 : val;
    return `
      <div class="slider-field">
        <div class="sf-top">
          <div>
            <div class="sf-q">${UI.esc(def.q)}</div>
            <div class="sf-hint">${UI.esc(def.hint)}</div>
          </div>
          <div class="sf-val" id="val_${def.key}" style="background:${Charts._valColor(v*10)}">${v}</div>
        </div>
        <input type="range" min="1" max="10" value="${v}" data-skey="${def.key}"
          oninput="App.onSlider('${def.key}', this.value)">
      </div>`;
  },

  onSlider(key, val) {
    val = parseInt(val);
    this.draft[key] = val;
    const badge = document.getElementById("val_" + key);
    if (badge) { badge.textContent = val; badge.style.background = Charts._valColor(val * 10); }
  },

  seg(key, options, current) {
    return `<div class="seg" data-seg="${key}">` + options.map(o =>
      `<button type="button" class="${current === o.v ? "on" : ""}" onclick="App.setSeg('${key}','${o.v}',this)">${UI.esc(o.l)}</button>`
    ).join("") + `</div>`;
  },

  setSeg(key, val, btn) {
    // ערכים בוליאניים מגיעים כמחרוזת
    if (val === "true") val = 1; else if (val === "false") val = 0;
    this.draft[key] = val;
    btn.parentElement.querySelectorAll("button").forEach(b => b.classList.remove("on"));
    btn.classList.add("on");
  },

  bindText(key) {
    return `value="${UI.esc(this.draft[key] != null ? this.draft[key] : "")}" oninput="App.draft['${key}']=this.value"`;
  },
  bindNum(key) {
    return `value="${this.draft[key] != null ? this.draft[key] : ""}" oninput="App.draft['${key}']=this.value===''?null:Number(this.value)"`;
  },
};

// ===================== ROUTER =====================
const Router = {
  routes: {},
  on(path, handler) { this.routes[path] = handler; },
  go(path) { window.location.hash = "#" + path; },
  current() { return window.location.hash.slice(1) || "/dashboard"; },

  resolve() {
    const path = this.current();
    // התאמת תבניות עם פרמטר
    for (const pattern in this.routes) {
      const names = [];
      const rx = new RegExp("^" + pattern.replace(/:([^/]+)/g, (_, n) => { names.push(n); return "([^/]+)"; }) + "$");
      const m = path.match(rx);
      if (m) {
        const params = {};
        names.forEach((n, i) => params[n] = decodeURIComponent(m[i + 1]));
        this.setActiveNav(pattern);
        this.routes[pattern](params);
        window.scrollTo(0, 0);
        return;
      }
    }
    App.el().innerHTML = UI.empty("🤔", "העמוד לא נמצא", "חזרו ללוח הבקרה", `<button class="btn btn-primary" onclick="Router.go('/dashboard')">ללוח הבקרה</button>`);
  },

  setActiveNav(pattern) {
    const base = "/" + (pattern.split("/")[1] || "");
    document.querySelectorAll("#mainnav a").forEach(a => {
      a.classList.toggle("active", a.dataset.route === base || (base === "/player" && a.dataset.route === "/players"));
    });
    document.getElementById("mainnav").classList.remove("open");
  },
};

// ===================== VIEW: לוח בקרה =====================
Router.on("/dashboard", async () => {
  App.el().innerHTML = UI.loader("טוען לוח בקרה...");
  try {
    const s = await API.getStats();
    const topHTML = s.top_players.length ? s.top_players.map((p, i) => miniPlayer(p, i + 1)).join("") :
      `<p style="color:var(--text-2)">אין עדיין שחקנים.</p>`;
    const recentHTML = s.recent_players.length ? s.recent_players.map(p => miniPlayer(p)).join("") :
      `<p style="color:var(--text-2)">אין עדיין שחקנים.</p>`;

    App.el().innerHTML = `
      <div class="view">
        <div class="page-head">
          <div><h1>לוח בקרה</h1><p>מבט כללי על המערכת</p></div>
          <div class="search-box" style="max-width:260px">
            <input type="text" id="dashSearch" placeholder="חיפוש שחקן לפי שם...">
          </div>
        </div>

        <div class="stat-grid">
          <div class="stat-tile accent-green"><div class="ico">👥</div><div class="stat-val">${s.player_count}</div><div class="stat-lbl">שחקנים רשומים</div></div>
          <div class="stat-tile accent-blue"><div class="ico">⭐</div><div class="stat-val">${s.avg_overall || 0}</div><div class="stat-lbl">ממוצע רמה כללי</div></div>
          <div class="stat-tile accent-orange"><div class="ico">⚽</div><div class="stat-val">${s.game_count}</div><div class="stat-lbl">משחקים שנבנו</div></div>
          <div class="stat-tile accent-yellow"><div class="ico">🏆</div><div class="stat-val">${s.top_players[0] ? s.top_players[0].analysis.overall : "-"}</div><div class="stat-lbl">הדירוג הגבוה ביותר</div></div>
        </div>

        <div class="dash-actions">
          <button class="btn btn-primary btn-lg" onclick="Router.go('/add')">➕ הוספת שחקן</button>
          <button class="btn btn-blue btn-lg" onclick="Router.go('/build')">⚔️ בניית משחק חדש</button>
          <button class="btn btn-ghost btn-lg" onclick="Router.go('/players')">📋 מאגר השחקנים</button>
        </div>

        <div class="dash-cols">
          <div class="card card-pad">
            <div class="section-title">🏅 השחקנים המדורגים ביותר</div>
            <div class="mini-list">${topHTML}</div>
          </div>
          <div class="card card-pad">
            <div class="section-title">🕒 שחקנים שנוספו לאחרונה</div>
            <div class="mini-list">${recentHTML}</div>
          </div>
        </div>
      </div>`;

    document.getElementById("dashSearch").addEventListener("input", e => {
      const q = e.target.value.trim();
      if (q.length) { Router.go("/players"); setTimeout(() => {
        const inp = document.getElementById("playerSearch");
        if (inp) { inp.value = q; inp.dispatchEvent(new Event("input")); }
      }, 60); }
    });
  } catch (e) { showError(e); }
});

function miniPlayer(p, rank) {
  const a = p.analysis;
  return `
    <div class="mini-player" onclick="Router.go('/player/${p.id}')">
      ${rank ? `<div class="mini-rank">${rank}</div>` : ""}
      ${UI.avatar(p, "sm")}
      <div class="mini-info">
        <div class="nm">${UI.esc(p.name)}</div>
        <div class="pos">${UI.esc(a.best_position_name)} · ${p.age ? p.age + " שנים" : ""}</div>
      </div>
      <div class="ovr-badge" style="background:${UI.ovrColor(a.overall)}">${a.overall}</div>
    </div>`;
}

// ===================== VIEW: מאגר שחקנים =====================
Router.on("/players", async () => {
  App.el().innerHTML = UI.loader("טוען שחקנים...");
  try {
    const players = await API.getPlayers();
    App._players = players;
    App.el().innerHTML = `
      <div class="view">
        <div class="page-head">
          <div><h1>מאגר שחקנים</h1><p>${players.length} שחקנים במערכת</p></div>
          <button class="btn btn-primary" onclick="Router.go('/add')">➕ הוספת שחקן</button>
        </div>
        <div class="toolbar">
          <div class="search-box"><input type="text" id="playerSearch" placeholder="חיפוש לפי שם או כינוי..."></div>
          <select class="filter" id="filterPos">
            <option value="">כל העמדות</option>
            ${Object.entries(POS_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}
          </select>
          <select class="filter" id="sortBy">
            <option value="overall">מיון: ציון כללי</option>
            <option value="name">מיון: שם</option>
            <option value="age">מיון: גיל</option>
            <option value="position">מיון: עמדה</option>
          </select>
        </div>
        <div class="players-grid" id="playersGrid"></div>
      </div>`;

    const render = () => {
      const q = (document.getElementById("playerSearch").value || "").trim();
      const pos = document.getElementById("filterPos").value;
      const sort = document.getElementById("sortBy").value;
      let list = App._players.filter(p =>
        (!q || (p.name && p.name.includes(q)) || (p.nickname && p.nickname.includes(q))) &&
        (!pos || p.analysis.best_position === pos));
      list.sort((a, b) => {
        if (sort === "name") return (a.name || "").localeCompare(b.name || "", "he");
        if (sort === "age") return (a.age || 0) - (b.age || 0);
        if (sort === "position") return a.analysis.best_position.localeCompare(b.analysis.best_position);
        return b.analysis.overall - a.analysis.overall;
      });
      const grid = document.getElementById("playersGrid");
      grid.innerHTML = list.length ? list.map(p => UI.fifaCard(p)).join("") :
        UI.empty("🔍", "לא נמצאו שחקנים", "נסו חיפוש אחר או הוסיפו שחקן חדש.");
    };
    ["playerSearch", "filterPos", "sortBy"].forEach(id =>
      document.getElementById(id).addEventListener("input", render));
    render();
  } catch (e) { showError(e); }
});

// ===================== VIEW: פרופיל שחקן =====================
Router.on("/player/:id", async ({ id }) => {
  App.el().innerHTML = UI.loader("טוען פרופיל...");
  try {
    const p = await API.getPlayer(id);
    const a = p.analysis;
    const games = await API.getGames();
    const gameTeams = (g) => (g.teams && g.teams.length ? g.teams : [g.team_a, g.team_b]).filter(t => t && t.player_ids);
    const playerGames = games.filter(g => gameTeams(g).some(t => (t.player_ids || []).includes(Number(id))));

    const posRows = a.positions.slice(0, 6).map(pf => `
      <div class="pos-row">
        <div class="pos-name">${UI.esc(pf.name)}</div>
        <div class="pos-track"><div class="pos-fill" style="width:${pf.fit}%"></div></div>
        <div class="pos-pct">${pf.fit}%</div>
      </div>`).join("");

    const info = (lbl, val) => `<div class="ir"><span>${lbl}</span><b>${val != null && val !== "" ? UI.esc(val) : "—"}</b></div>`;
    const compLabel = p.competitive ? "תחרותי" : "עם חברים";
    const regLabel = p.plays_regularly ? "כן" : "לא";

    App.el().innerHTML = `
      <div class="view">
        <div class="page-head">
          <div><h1>${UI.esc(p.name)} ${p.nickname ? `<span style="color:var(--text-2);font-size:1rem">· ${UI.esc(p.nickname)}</span>` : ""}</h1>
          <p>${UI.esc(a.best_position_name)} · ${UI.footLabel(p.strong_foot) || ""} ${p.shirt_number ? "· חולצה #" + p.shirt_number : ""}</p></div>
          <div class="profile-actions">
            <button class="btn btn-primary" onclick="Router.go('/edit/${p.id}')">✏️ עריכת פרופיל</button>
            <button class="btn btn-ghost" onclick="App.changePhoto(${p.id})">📷 החלפת תמונה</button>
            <button class="btn btn-danger" onclick="App.deletePlayer(${p.id},'${UI.esc(p.name)}')">🗑️ מחיקה</button>
          </div>
        </div>

        <div class="profile-grid">
          <div class="profile-side">
            <div class="card card-pad" style="display:grid;place-items:center">
              ${bigFifaCard(p)}
            </div>
            <div class="card card-pad">
              <div class="section-title">🎯 עמדות מומלצות</div>
              <div class="positions-list">${posRows}</div>
              <div class="explain-box" style="margin-top:14px">${UI.esc(a.explanation)}</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px">
            <div class="card card-pad">
              <div class="section-title">📊 גרף היכולות</div>
              <div class="radar-wrap">${Charts.radar(a.metrics, { color: "#10b981" })}</div>
            </div>
            <div class="card card-pad">
              <div class="section-title">📈 שמונת המדדים</div>
              ${Charts.bars(a.metrics)}
            </div>
            <div class="card card-pad">
              <div class="section-title">📋 פרטי השחקן</div>
              <div class="info-rows">
                ${info("גיל", p.age ? p.age + " שנים" : null)}
                ${info("גובה", p.height ? p.height + ' ס"מ' : null)}
                ${info('משקל', p.weight ? p.weight + ' ק"ג' : null)}
                ${info("רגל חזקה", UI.footLabel(p.strong_foot))}
                ${info("שנות ניסיון", p.years_experience)}
                ${info("משחק בשבוע", p.times_per_week ? p.times_per_week + " פעמים" : null)}
                ${info("משחק קבוע", regLabel)}
                ${info("מסגרת", compLabel)}
                ${info("עמדה מועדפת", p.preferred_position ? POS_NAMES[p.preferred_position] : null)}
                ${info("שוער בעת הצורך", p.gk_willing ? "כן" : "לא")}
              </div>
            </div>
            <div class="card card-pad">
              <div class="section-title">🕒 היסטוריית משחקים</div>
              ${playerGames.length ? playerGames.map(g => {
                const ts = gameTeams(g);
                const myIdx = ts.findIndex(t => (t.player_ids || []).includes(Number(id)));
                const res = g.results || null;
                const scoreLine = res && res.some(x => x != null) ? res.map(x => x != null ? x : "–").join(" : ") : "—";
                return `<div class="game-row" style="border-bottom:1px dashed var(--line);padding:8px 0">
                  <span class="game-date">${UI.esc(g.date)}</span>
                  <span class="game-format">${g.format} על ${g.format}</span>
                  <span>${(Charts.TEAM_LABELS[myIdx] || "—")}</span>
                  <span class="game-score">${scoreLine}</span>
                </div>`;
              }).join("") : `<p style="color:var(--text-2)">השחקן עדיין לא שותף במשחקים שמורים.</p>`}
            </div>
          </div>
        </div>
      </div>`;
  } catch (e) { showError(e); }
});

function bigFifaCard(p) {
  const a = p.analysis, m = a.metrics;
  const tier = UI.tier(a.overall);
  const photo = p.photo ? `<img src="/uploads/${UI.esc(p.photo)}" alt="">` : UI.esc(UI.initials(p.name));
  const mm = (k, lbl) => `<div><span>${lbl}</span><b>${m[k]}</b></div>`;
  return `
    <div class="fifa-card tier-${tier}" style="width:260px;cursor:default">
      <div class="fifa-top">
        <div>
          <div class="fifa-ovr"><b>${a.overall}</b><span>OVR</span></div>
          <div class="fifa-pos">${a.best_position} · ${UI.esc(a.best_position_name)}</div>
        </div>
        <div class="fifa-photo">${photo}</div>
      </div>
      <div class="fifa-name">${UI.esc(p.nickname || p.name)}</div>
      <div class="fifa-foot">${UI.footLabel(p.strong_foot)} ${p.shirt_number ? "· #" + p.shirt_number : ""}</div>
      <div class="fifa-metrics">
        ${mm("pace", "מהי'")}${mm("shooting", "בעי'")}${mm("passing", "מסי'")}${mm("dribbling", "כדר'")}
        ${mm("defending", "הגנ'")}${mm("physical", "פיז'")}${mm("stamina", "סיב'")}${mm("game_iq", "הבנ'")}
      </div>
    </div>`;
}

App.changePhoto = async function (id) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const dataUrl = await UI.readFileAsDataURL(file);
      const cropped = await UI.cropPhoto(dataUrl);
      if (!cropped) return;
      await API.uploadPhoto(id, cropped);
      UI.toast("התמונה נשמרה בהצלחה", "ok");
      Router.resolve();
    } catch (e) { UI.toast(e.message, "err"); }
  };
  input.click();
};

App.deletePlayer = async function (id, name) {
  const ok = await UI.confirm({ title: "מחיקת שחקן", text: `למחוק את ${name} לצמיתות? פעולה זו אינה הפיכה.`, okText: "מחק", danger: true });
  if (!ok) return;
  try { await API.deletePlayer(id); UI.toast("השחקן נמחק", "ok"); Router.go("/players"); }
  catch (e) { UI.toast(e.message, "err"); }
};

// ===================== VIEW: אשף הוספה / עריכה =====================
Router.on("/add", () => { App.draft = {}; App._editId = null; renderWizard(1); });
Router.on("/edit/:id", async ({ id }) => {
  App.el().innerHTML = UI.loader();
  try {
    const p = await API.getPlayer(id);
    App.draft = { ...p };
    delete App.draft.analysis;
    App._editId = Number(id);
    renderWizard(1);
  } catch (e) { showError(e); }
});

function renderWizard(step) {
  App._step = step;
  const isEdit = App._editId != null;
  const steps = ["פרטים אישיים", "נתונים פיזיים", "יכולות כדורגל", "העדפות משחק"];
  const stepsHTML = steps.map((t, i) => {
    const n = i + 1;
    const cls = n === step ? "active" : (n < step ? "done" : "");
    return `<div class="wstep ${cls}" onclick="goStep(${n})"><span class="num">${n < step ? "✓" : n}</span>${t}</div>`;
  }).join("");

  let body = "";
  if (step === 1) body = stepPersonal();
  else if (step === 2) body = stepPhysical();
  else if (step === 3) body = stepAbilities();
  else body = stepPreferences();

  const nav = `
    <div class="wizard-nav">
      ${step > 1 ? `<button class="btn btn-ghost" onclick="goStep(${step - 1})">→ הקודם</button>` : `<button class="btn btn-ghost" onclick="Router.go('/players')">ביטול</button>`}
      ${step < 4 ? `<button class="btn btn-primary" onclick="goStep(${step + 1})">הבא ←</button>`
        : `<button class="btn btn-primary btn-lg" onclick="submitPlayer()">${isEdit ? "💾 שמירת שינויים" : "⚽ צור פרופיל שחקן"}</button>`}
    </div>`;

  App.el().innerHTML = `
    <div class="view">
      <div class="page-head"><div><h1>${isEdit ? "עריכת שחקן" : "הוספת שחקן חדש"}</h1><p>שלב ${step} מתוך 4</p></div></div>
      <div class="wizard-steps">${stepsHTML}</div>
      <div class="card card-pad">${body}</div>
      ${nav}
    </div>`;
}

window.goStep = function (n) {
  if (n < 1 || n > 4) return;
  if (n > App._step && App._step === 1 && !(App.draft.name || "").trim()) {
    UI.toast("חובה להזין שם שחקן", "err"); return;
  }
  renderWizard(n);
};

function stepPersonal() {
  return `
    <div class="form-grid">
      <div class="field"><label>שם השחקן *</label><input type="text" ${App.bindText("name")} placeholder="שם מלא"></div>
      <div class="field"><label>כינוי במגרש</label><input type="text" ${App.bindText("nickname")} placeholder="כינוי (לא חובה)"></div>
      <div class="field"><label>גיל</label><input type="number" min="5" max="80" ${App.bindNum("age")}></div>
      <div class="field"><label>מספר חולצה מועדף</label><input type="number" min="1" max="99" ${App.bindNum("shirt_number")}></div>
      <div class="field"><label>גובה (ס"מ)</label><input type="number" min="100" max="230" ${App.bindNum("height")}></div>
      <div class="field"><label>משקל (ק"ג)</label><input type="number" min="30" max="200" ${App.bindNum("weight")}></div>
      <div class="field"><label>שנות ניסיון</label><input type="number" min="0" max="50" ${App.bindNum("years_experience")}></div>
      <div class="field"><label>פעמים בשבוע שמשחק</label><input type="number" min="0" max="14" ${App.bindNum("times_per_week")}></div>
      <div class="field"><label>האם משחק באופן קבוע?</label>${App.seg("plays_regularly", [{ v: "true", l: "כן" }, { v: "false", l: "לא" }], App.draft.plays_regularly ? "true" : (App.draft.plays_regularly === 0 ? "false" : null))}</div>
      <div class="field"><label>מסגרת המשחק</label>${App.seg("competitive", [{ v: "false", l: "עם חברים" }, { v: "true", l: "תחרותי" }], App.draft.competitive ? "true" : (App.draft.competitive === 0 ? "false" : null))}</div>
    </div>`;
}

function stepPhysical() {
  return `<p style="color:var(--text-2);margin-bottom:16px">דרגו כל יכולת מ-1 (נמוך) עד 10 (גבוה).</p>
    <div class="abilities-grid">${PHYSICAL_DEFS.map(d => App.sliderHTML(d, App.draft[d.key])).join("")}</div>`;
}

function stepAbilities() {
  return `<p style="color:var(--text-2);margin-bottom:16px">כל שאלה מתארת מצב מהמשחק — דרגו מ-1 עד 10.</p>
    <div class="abilities-grid">${ABILITY_DEFS.map(d => App.sliderHTML(d, App.draft[d.key])).join("")}</div>`;
}

function stepPreferences() {
  const d = App.draft;
  return `
    <div class="form-grid">
      <div class="field full"><label>רגל חזקה</label>${App.seg("strong_foot", [{ v: "right", l: "ימין" }, { v: "left", l: "שמאל" }, { v: "both", l: "שתי הרגליים" }], d.strong_foot)}</div>
      <div class="field"><label>איפה אוהב לשחק?</label>${App.seg("line_pref", [{ v: "attack", l: "התקפה" }, { v: "midfield", l: "קישור" }, { v: "defense", l: "הגנה" }], d.line_pref)}</div>
      <div class="field"><label>סגנון מסירה</label>${App.seg("tempo_pref", [{ v: "possession", l: "החזקת כדור" }, { v: "quick", l: "מהיר ולמסור" }], d.tempo_pref)}</div>
      <div class="field"><label>אזור במגרש</label>${App.seg("width_pref", [{ v: "center", l: "מרכז" }, { v: "wings", l: "אגפים" }], d.width_pref)}</div>
      <div class="field"><label>סגנון משחק</label>${App.seg("style_pref", [{ v: "technical", l: "טכני" }, { v: "physical", l: "פיזי" }], d.style_pref)}</div>
      <div class="field"><label>אוהב להוביל ולקחת אחריות?</label>${App.seg("leadership", [{ v: "true", l: "כן" }, { v: "false", l: "לא" }], d.leadership ? "true" : (d.leadership === 0 ? "false" : null))}</div>
      <div class="field"><label>מוכן לשחק כשוער?</label>${App.seg("gk_willing", [{ v: "true", l: "כן" }, { v: "false", l: "לא" }], d.gk_willing ? "true" : (d.gk_willing === 0 ? "false" : null))}</div>
      <div class="field full"><label>עמדה מועדפת (לא חובה)</label>
        <select onchange="App.draft.preferred_position=this.value||null">
          <option value="">ללא העדפה</option>
          ${Object.entries(POS_NAMES).map(([k, v]) => `<option value="${k}" ${d.preferred_position === k ? "selected" : ""}>${v}</option>`).join("")}
        </select>
      </div>
    </div>`;
}

window.submitPlayer = async function () {
  const d = App.draft;
  if (!(d.name || "").trim()) { UI.toast("חובה להזין שם שחקן", "err"); goStep(1); return; }
  // ברירות מחדל ליכולות שלא נגעו בהן
  [...PHYSICAL_DEFS, ...ABILITY_DEFS].forEach(def => { if (d[def.key] == null) d[def.key] = 5; });
  try {
    if (App._editId != null) {
      await API.updatePlayer(App._editId, d);
      UI.toast("הפרופיל עודכן", "ok");
      Router.go("/player/" + App._editId);
    } else {
      const p = await API.createPlayer(d);
      UI.toast("השחקן נוצר בהצלחה!", "ok");
      Router.go("/player/" + p.id);
    }
  } catch (e) { UI.toast(e.message, "err"); }
};

// ===================== VIEW: בניית קבוצות =====================
Router.on("/build", async () => {
  App.el().innerHTML = UI.loader("טוען שחקנים...");
  try {
    const players = await API.getPlayers();
    App._players = players;
    App.build.result = null;
    renderBuild();
  } catch (e) { showError(e); }
});

function renderBuild() {
  const b = App.build;
  const players = App._players;
  if (!players.length) {
    App.el().innerHTML = `<div class="view">${UI.empty("⚽", "אין שחקנים במאגר", "הוסיפו שחקנים כדי לבנות משחק.", `<button class="btn btn-primary" onclick="Router.go('/add')">הוספת שחקן</button>`)}</div>`;
    return;
  }
  const formats = [1,2,3,4,5,6,7,8,9,10,11];
  const allowsThree = (b.teamSize === 4 || b.teamSize === 5);
  if (!allowsThree) b.numTeams = 2;
  const need = b.teamSize * b.numTeams;
  const sel = b.selected.size;
  const ok = sel === need;

  const picks = players.map(p => `
    <div class="pick ${b.selected.has(p.id) ? "on" : ""}" onclick="App.togglePick(${p.id})">
      ${UI.avatar(p, "sm")}
      <span class="nm">${UI.esc(p.name)}</span>
      <span class="ov" style="color:${UI.ovrColor(p.analysis.overall)}">${p.analysis.overall}</span>
    </div>`).join("");

  const threeToggle = allowsThree ? `
      <div class="card card-pad">
        <div class="section-title">2️⃣ מספר קבוצות</div>
        <div class="format-pills">
          <button class="${b.numTeams === 2 ? "on" : ""}" style="width:auto;padding:0 18px" onclick="App.setNumTeams(2)">2 קבוצות</button>
          <button class="${b.numTeams === 3 ? "on" : ""}" style="width:auto;padding:0 18px" onclick="App.setNumTeams(3)">3 קבוצות</button>
        </div>
        ${b.numTeams === 3 ? `<p style="color:var(--text-2);font-size:.82rem;margin-top:10px">🔄 שלוש קבוצות מאוזנות — המנצחת נשארת והמפסידה מתחלפת עם הקבוצה הממתינה.</p>` : ""}
      </div>` : "";

  App.el().innerHTML = `
    <div class="view">
      <div class="page-head"><div><h1>בניית משחק מאוזן</h1><p>בחרו פורמט, שחקנים ואילוצים</p></div></div>
      <div class="build-layout">
        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="card card-pad">
            <div class="section-title">1️⃣ פורמט המשחק</div>
            <div class="format-pills">
              ${formats.map(f => `<button class="${b.teamSize === f ? "on" : ""}" onclick="App.setFormat(${f})">${f}v${f}</button>`).join("")}
            </div>
          </div>
          ${threeToggle}
          <div class="card card-pad">
            <div class="section-title" style="justify-content:space-between">
              <span>${allowsThree ? "3️⃣" : "2️⃣"} בחירת שחקנים</span>
              <span class="count-pill ${ok ? "ok" : ""}">${sel} / ${need}</span>
            </div>
            <div class="select-grid">${picks}</div>
          </div>
          <div class="card card-pad">
            <div class="section-title">${allowsThree ? "4️⃣" : "3️⃣"} אילוצים (לא חובה)</div>
            ${constraintsUI()}
          </div>
        </div>

        <div class="build-side">
          <div class="card card-pad">
            <div class="section-title">סיכום</div>
            <p style="color:var(--text-2);font-size:.9rem;margin-bottom:14px">
              פורמט: <b>${b.teamSize} על ${b.teamSize}</b><br>
              קבוצות: <b>${b.numTeams}</b><br>
              נבחרו: <b>${sel}</b> מתוך <b>${need}</b> שחקנים
            </p>
            <button class="btn btn-primary btn-lg" style="width:100%" ${ok ? "" : "disabled"} onclick="App.doBuild(false, event)">⚔️ בנה קבוצות מאוזנות</button>
            ${!ok ? `<p style="color:var(--orange);font-size:.82rem;margin-top:10px;text-align:center">יש לבחור בדיוק ${need} שחקנים</p>` : ""}
          </div>
        </div>
      </div>
      <div id="buildResult"></div>
    </div>`;
}

function constraintsUI() {
  const b = App.build;
  const selList = App._players.filter(p => b.selected.has(p.id));
  if (selList.length < 2) return `<p style="color:var(--text-2);font-size:.88rem">בחרו שחקנים כדי להגדיר אילוצי "יחד" / "נפרד".</p>`;
  const opts = selList.map(p => `<option value="${p.id}">${UI.esc(p.name)}</option>`).join("");
  const pairList = (arr, type) => arr.map((pr, i) => {
    const n1 = (App._players.find(p => p.id === pr[0]) || {}).name || "?";
    const n2 = (App._players.find(p => p.id === pr[1]) || {}).name || "?";
    return `<div style="display:flex;align-items:center;gap:8px;font-size:.86rem;background:var(--surface-2);padding:6px 10px;border-radius:8px;margin-top:6px">
      <span>${UI.esc(n1)} ${type === "together" ? "🤝" : "⛔"} ${UI.esc(n2)}</span>
      <button class="btn btn-sm btn-ghost" style="margin-right:auto;padding:2px 8px" onclick="App.removePair('${type}',${i})">✕</button>
    </div>`;
  }).join("");
  return `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div>
        <label style="font-weight:700;font-size:.9rem">🤝 חייבים באותה קבוצה</label>
        <div style="display:flex;gap:6px;margin-top:6px">
          <select class="filter" id="tog1" style="flex:1">${opts}</select>
          <select class="filter" id="tog2" style="flex:1">${opts}</select>
          <button class="btn btn-sm btn-ghost" onclick="App.addPair('together')">הוסף</button>
        </div>
        ${pairList(b.together, "together")}
      </div>
      <div>
        <label style="font-weight:700;font-size:.9rem">⛔ חייבים בקבוצות נפרדות</label>
        <div style="display:flex;gap:6px;margin-top:6px">
          <select class="filter" id="apt1" style="flex:1">${opts}</select>
          <select class="filter" id="apt2" style="flex:1">${opts}</select>
          <button class="btn btn-sm btn-ghost" onclick="App.addPair('apart')">הוסף</button>
        </div>
        ${pairList(b.apart, "apart")}
      </div>
    </div>`;
}

App.setFormat = function (f) {
  App.build.teamSize = f;
  if (f !== 4 && f !== 5) App.build.numTeams = 2;
  App.build.result = null; App.build.locks = {};
  renderBuild();
};
App.setNumTeams = function (n) { App.build.numTeams = n; App.build.result = null; App.build.locks = {}; renderBuild(); };
App.togglePick = function (id) {
  const s = App.build.selected;
  if (s.has(id)) s.delete(id); else s.add(id);
  // ניקוי אילוצים של שחקנים שהוסרו
  App.build.together = App.build.together.filter(pr => s.has(pr[0]) && s.has(pr[1]));
  App.build.apart = App.build.apart.filter(pr => s.has(pr[0]) && s.has(pr[1]));
  renderBuild();
};
App.addPair = function (type) {
  const a = Number(document.getElementById(type === "together" ? "tog1" : "apt1").value);
  const c = Number(document.getElementById(type === "together" ? "tog2" : "apt2").value);
  if (a === c) { UI.toast("בחרו שני שחקנים שונים", "err"); return; }
  App.build[type].push([a, c]);
  renderBuild();
};
App.removePair = function (type, i) { App.build[type].splice(i, 1); renderBuild(); };

App.doBuild = async function (reshuffle, ev) {
  const b = App.build;
  if (reshuffle) b.seed = Math.floor(Math.random() * 1e9);
  else b.seed = b.seed || Math.floor(Math.random() * 1e9);
  const btn = (ev && ev.target) || (typeof event !== "undefined" && event ? event.target : null);
  if (btn) btn.disabled = true;
  try {
    const res = await API.buildTeams({
      team_size: b.teamSize,
      num_teams: b.numTeams,
      player_ids: [...b.selected],
      together: b.together,
      apart: b.apart,
      locks: b.locks,
      seed: b.seed,
    });
    b.result = res;
    renderTeamsResult();
    setTimeout(() => document.getElementById("buildResult").scrollIntoView({ behavior: "smooth" }), 80);
  } catch (e) { UI.toast(e.message, "err"); if (btn) btn.disabled = false; }
};

function renderTeamsResult() {
  const r = App.build.result;
  if (!r) return;
  const byId = {}; App._players.forEach(p => byId[p.id] = p);
  const teams = r.teams;

  // באנר איזון
  let scores = "";
  teams.forEach((t, i) => {
    if (i > 0) scores += `<div class="vs">VS</div>`;
    scores += `<div class="bscore bscore-${i}"><b>${t.avg_overall}</b>${Charts.TEAM_LABELS[i]}</div>`;
  });

  const panels = teams.map((t, i) => teamPanel(i, t, byId)).join("");
  const pitches = teams.map((t, i) => `
    <div class="pitch-card">
      <div class="pitch-title" style="color:${Charts.TEAM_COLORS[i]}">${Charts.TEAM_LABELS[i]} · ${t.avg_overall}</div>
      ${UI.pitch(t, byId, i)}
    </div>`).join("");

  const rotationNote = teams.length === 3 ? `
    <div class="explain-box" style="margin-top:20px">🔄 מצב שלוש קבוצות: הקבוצה המנצחת נשארת במגרש, המפסידה יוצאת והקבוצה הממתינה נכנסת במקומה. שלוש הקבוצות אוזנו לרמה דומה.</div>` : "";

  document.getElementById("buildResult").innerHTML = `
    <div class="balance-banner" style="margin-top:28px">
      <div class="balance-ring" style="--p:${r.balance}"><div class="inner">${r.balance}%</div></div>
      <div class="balance-scores">${scores}</div>
      <div style="text-align:center">
        <div style="font-weight:800">רמת איזון</div>
        <div style="color:var(--text-2);font-size:.85rem">מבוסס על פערי רמה והרכב</div>
      </div>
    </div>
    ${rotationNote}

    <div class="card card-pad" style="margin-top:20px">
      <div class="section-title">🥅 מערך על המגרש</div>
      <div class="pitches-grid">${pitches}</div>
    </div>

    <div class="teams-result" style="margin-top:20px">${panels}</div>

    <div class="card card-pad" style="margin-top:20px">
      <div class="section-title">📊 השוואת קבוצות</div>
      ${Charts.compare(teams)}
    </div>

    <div class="dash-actions" style="margin-top:20px;justify-content:center">
      <button class="btn btn-blue" onclick="App.doBuild(true, event)">🔀 ערבב מחדש</button>
      <button class="btn btn-primary" onclick="App.saveGame()">💾 שמור משחק</button>
    </div>`;
}

function teamPanel(idx, t, byId) {
  const lockObj = App.build.locks;
  const rows = t.player_ids.map(pid => {
    const p = byId[pid];
    const locked = lockObj[pid] != null;
    return `
      <div class="tp-player">
        <button class="lock-btn ${locked ? "on" : ""}" title="נעילה לקבוצה" onclick="App.toggleLock(${pid},${idx})">${locked ? "🔒" : "🔓"}</button>
        ${UI.avatar(p, "sm")}
        <span class="nm" onclick="Router.go('/player/${pid}')">${UI.esc(p.name)}</span>
        <span class="pos-tag">${p.analysis.best_position}</span>
        <span class="ov" style="color:${UI.ovrColor(p.analysis.overall)}">${p.analysis.overall}</span>
        <button class="swap-btn" title="החלפה עם שחקן מקבוצה אחרת" onclick="App.swapPlayer(${pid})">⇄</button>
      </div>`;
  }).join("");
  const posStr = Object.entries(t.positions).map(([k, v]) => `${v}×${k}`).join("  ");
  return `
    <div class="team-panel team-${idx}">
      <div class="tp-head">
        <div><div style="font-weight:800;font-size:1.1rem">${Charts.TEAM_LABELS[idx]}</div>
        <div style="font-size:.78rem;opacity:.85">${t.player_ids.length} שחקנים</div></div>
        <div class="tp-avg"><b>${t.avg_overall}</b><span>ממוצע רמה</span></div>
      </div>
      <div class="tp-stats">
        <div>סה"כ רמה: <b>${t.total_overall}</b></div>
        <div>⚔️ התקפה: <b>${t.attack}</b></div>
        <div>🛡️ הגנה: <b>${t.defense}</b></div>
        <div>⚡ מהירות: <b>${t.pace}</b></div>
      </div>
      <div style="padding:6px 16px;font-size:.78rem;color:var(--text-2)">עמדות: ${posStr || "—"}</div>
      <div class="tp-players">${rows}</div>
    </div>`;
}

App.toggleLock = function (pid, teamIdx) {
  if (App.build.locks[pid] != null) delete App.build.locks[pid];
  else App.build.locks[pid] = teamIdx;
  renderTeamsResult();
};

App.swapPlayer = async function (pid) {
  const r = App.build.result;
  const myTeam = r.teams.findIndex(t => t.player_ids.includes(pid));
  const byId = {}; App._players.forEach(p => byId[p.id] = p);
  // מועמדים: כל השחקנים שאינם בקבוצה של השחקן הנבחר
  const opts = r.teams.flatMap((t, ti) => ti === myTeam ? [] :
    t.player_ids.map(id => `<option value="${id}">${UI.esc(byId[id].name)} (${byId[id].analysis.overall}) · ${Charts.TEAM_LABELS[ti]}</option>`)).join("");
  UI.modal(`
    <div class="modal">
      <h3>החלפת שחקן</h3>
      <p>בחרו עם מי להחליף את <b>${UI.esc(byId[pid].name)}</b>:</p>
      <select class="filter" id="swapWith" style="width:100%;margin-bottom:18px">${opts}</select>
      <div class="modal-actions">
        <button class="btn btn-primary" id="swapok">החלף</button>
        <button class="btn btn-ghost" onclick="UI.closeModal()">ביטול</button>
      </div>
    </div>`);
  document.getElementById("swapok").onclick = async () => {
    const withId = Number(document.getElementById("swapWith").value);
    const otherTeam = r.teams.findIndex(t => t.player_ids.includes(withId));
    const teamsIds = r.teams.map(t => [...t.player_ids]);
    teamsIds[myTeam] = teamsIds[myTeam].map(x => x === pid ? withId : x);
    teamsIds[otherTeam] = teamsIds[otherTeam].map(x => x === withId ? pid : x);
    UI.closeModal();
    try {
      const res = await API.recomputeTeams({ teams: teamsIds });
      App.build.result = res;
      renderTeamsResult();
      UI.toast("השחקנים הוחלפו", "ok");
    } catch (e) { UI.toast(e.message, "err"); }
  };
};

App.saveGame = async function () {
  const r = App.build.result;
  try {
    await API.createGame({
      format: App.build.teamSize,
      teams: r.teams,
      balance: r.balance,
    });
    UI.toast("המשחק נשמר בהיסטוריה!", "ok");
    Router.go("/games");
  } catch (e) { UI.toast(e.message, "err"); }
};

// ===================== VIEW: היסטוריית משחקים =====================
Router.on("/games", async () => {
  App.el().innerHTML = UI.loader("טוען היסטוריה...");
  try {
    const games = await API.getGames();
    const players = await API.getPlayers();
    const byId = {}; players.forEach(p => byId[p.id] = p);
    if (!games.length) {
      App.el().innerHTML = `<div class="view"><div class="page-head"><div><h1>היסטוריית משחקים</h1></div></div>${UI.empty("📅", "אין עדיין משחקים שמורים", "בנו משחק ושמרו אותו כדי שיופיע כאן.", `<button class="btn btn-primary" onclick="Router.go('/build')">בניית משחק</button>`)}</div>`;
      return;
    }
    const cards = games.map(g => gameCard(g, byId)).join("");
    App.el().innerHTML = `
      <div class="view">
        <div class="page-head"><div><h1>היסטוריית משחקים</h1><p>${games.length} משחקים שמורים</p></div>
        <button class="btn btn-primary" onclick="Router.go('/build')">➕ משחק חדש</button></div>
        <div style="display:flex;flex-direction:column;gap:16px">${cards}</div>
      </div>`;
  } catch (e) { showError(e); }
});

function gameCard(g, byId) {
  const names = (ids) => (ids || []).map(id => byId[id] ? byId[id].name : "?").join(", ");
  const teams = g.teams && g.teams.length ? g.teams : [g.team_a, g.team_b].filter(t => t && t.player_ids);
  const results = g.results || null;
  const hasResult = results && results.some(x => x != null);
  const scoreLine = hasResult ? results.map(x => x != null ? x : "–").join(" : ") : "– : –";

  const teamsHtml = teams.map((t, i) => `
    <div style="flex:1;min-width:180px">
      <div style="color:${Charts.TEAM_COLORS[i]};font-weight:800;margin-bottom:4px">${Charts.TEAM_LABELS[i]} · ${t.avg_overall}${hasResult && results[i] != null ? " · " + results[i] + " גולים" : ""}</div>
      <div style="font-size:.88rem;color:var(--text-2)">${UI.esc(names(t.player_ids))}</div>
    </div>`).join("");

  return `
    <div class="card card-pad game-card">
      <div class="game-row">
        <span class="game-date">📅 ${UI.esc(g.date)}</span>
        <span class="game-format">${g.format} על ${g.format}${teams.length === 3 ? " · 3 קבוצות" : ""}</span>
        <span style="color:var(--text-2);font-size:.85rem">איזון: <b style="color:var(--green-d)">${g.balance}%</b></span>
        <span class="game-score" style="font-size:1.1rem">${scoreLine}</span>
        <button class="btn btn-sm btn-danger" style="margin-right:auto" onclick="App.deleteGame(${g.id})">🗑️ מחק</button>
      </div>
      <div class="game-row" style="align-items:stretch;gap:18px">${teamsHtml}</div>
      ${g.notes ? `<div style="font-size:.88rem;color:var(--text-2);background:var(--surface-2);padding:8px 12px;border-radius:8px">📝 ${UI.esc(g.notes)}</div>` : ""}
      <div class="game-row">
        <button class="btn btn-sm btn-ghost" onclick="App.editGameResult(${g.id})">✏️ ${hasResult ? "עדכן תוצאה" : "הזן תוצאה"} והערות</button>
      </div>
    </div>`;
}

App.editGameResult = async function (id) {
  const g = await API.getGame(id);
  const teams = g.teams && g.teams.length ? g.teams : [g.team_a, g.team_b].filter(t => t && t.player_ids);
  const results = g.results || [];
  const inputs = teams.map((t, i) => {
    const v = results[i] != null ? results[i] : "";
    return `<div style="text-align:center">
      <label style="color:${Charts.TEAM_COLORS[i]};font-weight:800">${Charts.TEAM_LABELS[i]}</label><br>
      <input type="number" id="res_${i}" min="0" value="${v}" style="width:66px;text-align:center;padding:10px;border-radius:10px;border:1px solid var(--line);font-size:1.3rem;font-weight:800"></div>`;
  }).join(`<span style="font-size:1.5rem;font-weight:900">:</span>`);
  UI.modal(`
    <div class="modal">
      <h3>תוצאת המשחק (גולים)</h3>
      <div style="display:flex;gap:10px;align-items:center;justify-content:center;margin:16px 0;flex-wrap:wrap">${inputs}</div>
      <div class="field full" style="margin-bottom:18px"><label style="font-weight:700">הערות</label>
        <textarea id="gnotes" rows="2" style="padding:10px;border-radius:10px;border:1px solid var(--line)">${UI.esc(g.notes || "")}</textarea></div>
      <div class="modal-actions">
        <button class="btn btn-primary" id="gok">שמור</button>
        <button class="btn btn-ghost" onclick="UI.closeModal()">ביטול</button>
      </div>
    </div>`);
  document.getElementById("gok").onclick = async () => {
    const res = teams.map((t, i) => {
      const v = document.getElementById("res_" + i).value;
      return v === "" ? null : Number(v);
    });
    const allEmpty = res.every(x => x == null);
    try {
      await API.updateGame(id, {
        results: allEmpty ? null : res,
        notes: document.getElementById("gnotes").value,
      });
      UI.closeModal(); UI.toast("התוצאה נשמרה", "ok"); Router.resolve();
    } catch (e) { UI.toast(e.message, "err"); }
  };
};

App.deleteGame = async function (id) {
  const ok = await UI.confirm({ title: "מחיקת משחק", text: "למחוק את המשחק מההיסטוריה?", okText: "מחק", danger: true });
  if (!ok) return;
  try { await API.deleteGame(id); UI.toast("המשחק נמחק", "ok"); Router.resolve(); }
  catch (e) { UI.toast(e.message, "err"); }
};

// ===================== עזר כללי =====================
function showError(e) {
  App.el().innerHTML = UI.empty("⚠️", "אירעה שגיאה", e.message || "לא ניתן לטעון את הנתונים.",
    `<button class="btn btn-primary" onclick="Router.resolve()">נסה שוב</button>`);
}

// ניווט ראשי
document.querySelectorAll("#mainnav a").forEach(a =>
  a.addEventListener("click", () => Router.go(a.dataset.route)));
document.getElementById("navToggle").addEventListener("click", () =>
  document.getElementById("mainnav").classList.toggle("open"));

window.addEventListener("hashchange", () => Router.resolve());
let _booted = false;
function boot() { if (_booted) return; _booted = true; Router.resolve(); }
window.addEventListener("DOMContentLoaded", boot);
if (document.readyState !== "loading") boot();
