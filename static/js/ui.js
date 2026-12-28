// רכיבי עזר לממשק: הודעות, חלוניות, כרטיסים, חיתוך תמונה
const UI = {
  esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },

  toast(msg, type = "ok", ms = 3000) {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    document.getElementById("toasts").appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateY(10px)";
      el.style.transition = ".3s"; setTimeout(() => el.remove(), 300); }, ms);
  },

  closeModal() { document.getElementById("modal-root").innerHTML = ""; },

  modal(html) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `<div class="modal-overlay" id="mo">${html}</div>`;
    document.getElementById("mo").addEventListener("click", e => {
      if (e.target.id === "mo") UI.closeModal();
    });
  },

  confirm({ title, text, okText = "אישור", danger = false }) {
    return new Promise(resolve => {
      this.modal(`
        <div class="modal">
          <h3>${this.esc(title)}</h3>
          <p>${this.esc(text)}</p>
          <div class="modal-actions">
            <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="mok">${this.esc(okText)}</button>
            <button class="btn btn-ghost" id="mcancel">ביטול</button>
          </div>
        </div>`);
      document.getElementById("mok").onclick = () => { this.closeModal(); resolve(true); };
      document.getElementById("mcancel").onclick = () => { this.closeModal(); resolve(false); };
    });
  },

  // דירוג -> רמת כרטיס
  tier(ovr) {
    if (ovr >= 90) return "elite";
    if (ovr >= 80) return "gold";
    if (ovr >= 70) return "silver";
    if (ovr >= 60) return "bronze";
    return "base";
  },

  ovrColor(ovr) {
    if (ovr >= 85) return "#008a17";
    if (ovr >= 75) return "#10b981";
    if (ovr >= 65) return "#f2a600";
    if (ovr >= 55) return "#f47230";
    return "#ec4647";
  },

  initials(name) {
    const parts = String(name || "").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] || "") + (parts[1][0] || "");
    return (parts[0] || "?").slice(0, 2);
  },

  avatar(player, size = "sm") {
    const cls = `avatar avatar-${size}`;
    if (player.photo) {
      return `<div class="${cls}"><img src="/uploads/${this.esc(player.photo)}" alt=""></div>`;
    }
    return `<div class="${cls}">${this.esc(this.initials(player.name))}</div>`;
  },

  posName(code) { return (window.POS_NAMES && POS_NAMES[code]) || code; },

  // כרטיס FIFA לרשת השחקנים
  fifaCard(p) {
    const a = p.analysis;
    const tier = this.tier(a.overall);
    const photo = p.photo
      ? `<img src="/uploads/${this.esc(p.photo)}" alt="">`
      : this.esc(this.initials(p.name));
    const m = a.metrics;
    const mm = (k, lbl) => `<div><span>${lbl}</span><b>${m[k]}</b></div>`;
    return `
      <div class="fifa-card tier-${tier}" onclick="Router.go('/player/${p.id}')">
        <div class="fifa-top">
          <div>
            <div class="fifa-ovr"><b>${a.overall}</b><span>OVR</span></div>
            <div class="fifa-pos">${this.esc(a.best_position)} · ${this.esc(a.best_position_name)}</div>
          </div>
          <div class="fifa-photo">${photo}</div>
        </div>
        <div class="fifa-name">${this.esc(p.nickname || p.name)}</div>
        <div class="fifa-foot">${this.footLabel(p.strong_foot)} ${p.shirt_number ? "· #" + p.shirt_number : ""}</div>
        <div class="fifa-metrics">
          ${mm("pace","מהי'")}${mm("shooting","בעי'")}
          ${mm("passing","מסי'")}${mm("dribbling","כדר'")}
          ${mm("defending","הגנ'")}${mm("physical","פיז'")}
          ${mm("stamina","סיב'")}${mm("game_iq","הבנ'")}
        </div>
      </div>`;
  },

  footLabel(f) { return { right: "רגל ימין", left: "רגל שמאל", both: "שתי רגליים" }[f] || ""; },

  loader(msg = "טוען...") {
    return `<div class="loader"><div class="spinner"></div>${this.esc(msg)}</div>`;
  },

  empty(ico, title, text, action = "") {
    return `<div class="empty"><div class="em-ico">${ico}</div><h3>${this.esc(title)}</h3><p>${this.esc(text)}</p>${action}</div>`;
  },

  // ===== חיתוך תמונה עגול =====
  cropPhoto(dataUrl) {
    return new Promise(resolve => {
      this.modal(`
        <div class="modal">
          <h3>מיקום תמונת הפרופיל</h3>
          <p>גררו למיקום והשתמשו במחוון להגדלה.</p>
          <div class="cropper" id="cropper"><img id="cropimg" src="${dataUrl}"></div>
          <div class="crop-controls">
            <span>🔍</span>
            <input type="range" id="zoom" min="1" max="3" step="0.01" value="1">
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" id="cropok">שמור תמונה</button>
            <button class="btn btn-ghost" id="cropcancel">ביטול</button>
          </div>
        </div>`);

      const box = 260;
      const cont = document.getElementById("cropper");
      const img = document.getElementById("cropimg");
      const zoom = document.getElementById("zoom");
      let state = { x: 0, y: 0, scale: 1, baseW: 0, baseH: 0, dragging: false, sx: 0, sy: 0 };

      img.onload = () => {
        const ratio = Math.max(box / img.naturalWidth, box / img.naturalHeight);
        state.baseW = img.naturalWidth * ratio;
        state.baseH = img.naturalHeight * ratio;
        state.x = (box - state.baseW) / 2;
        state.y = (box - state.baseH) / 2;
        apply();
      };
      if (img.complete) img.onload();

      function clamp() {
        const w = state.baseW * state.scale, h = state.baseH * state.scale;
        state.x = Math.min(0, Math.max(box - w, state.x));
        state.y = Math.min(0, Math.max(box - h, state.y));
      }
      function apply() {
        clamp();
        img.style.transform = `translate(${state.x}px,${state.y}px) scale(${state.scale})`;
        img.style.width = state.baseW + "px";
        img.style.height = state.baseH + "px";
      }
      const start = (x, y) => { state.dragging = true; state.sx = x - state.x; state.sy = y - state.y; };
      const move = (x, y) => { if (!state.dragging) return; state.x = x - state.sx; state.y = y - state.sy; apply(); };
      const end = () => { state.dragging = false; };

      cont.addEventListener("mousedown", e => start(e.clientX, e.clientY));
      window.addEventListener("mousemove", e => move(e.clientX, e.clientY));
      window.addEventListener("mouseup", end);
      cont.addEventListener("touchstart", e => { const t = e.touches[0]; start(t.clientX, t.clientY); }, { passive: true });
      cont.addEventListener("touchmove", e => { const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: true });
      cont.addEventListener("touchend", end);
      zoom.addEventListener("input", () => {
        const cx = box / 2, cy = box / 2;
        const prev = state.scale, next = parseFloat(zoom.value);
        state.x = cx - (cx - state.x) * (next / prev);
        state.y = cy - (cy - state.y) * (next / prev);
        state.scale = next; apply();
      });

      document.getElementById("cropcancel").onclick = () => { UI.closeModal(); resolve(null); };
      document.getElementById("cropok").onclick = () => {
        const out = 400;
        const canvas = document.createElement("canvas");
        canvas.width = out; canvas.height = out;
        const ctx = canvas.getContext("2d");
        const scaleToNatural = img.naturalWidth / state.baseW;
        const sx = (-state.x) * scaleToNatural / state.scale;
        const sy = (-state.y) * scaleToNatural / state.scale;
        const sSize = box * scaleToNatural / state.scale;
        ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, out, out);
        UI.closeModal();
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
    });
  },

  // ===== מגרש כדורגל עם מערך השחקנים =====
  POS_GROUP: {
    GK: "gk", CB: "def", RB: "def", LB: "def",
    CDM: "mid", CM: "mid", CAM: "mid", RW: "att", LW: "att", ST: "att",
  },

  pitch(team, byId, colorIdx) {
    const rows = { att: [], mid: [], def: [], gk: [] };
    team.player_ids.forEach(id => {
      const p = byId[id];
      if (!p) return;
      const g = this.POS_GROUP[p.analysis.best_position] || "mid";
      rows[g].push(p);
    });
    const yMap = { att: 15, mid: 39, def: 63, gk: 85 };
    const accent = Charts.TEAM_COLORS[colorIdx] || "#10b981";
    let tokens = "";
    for (const g of ["att", "mid", "def", "gk"]) {
      const list = rows[g];
      const n = list.length;
      list.forEach((p, i) => {
        const x = ((i + 1) / (n + 1)) * 100;
        const y = yMap[g];
        const face = p.photo
          ? `<img src="/uploads/${this.esc(p.photo)}" alt="">`
          : this.esc(this.initials(p.name));
        tokens += `
          <div class="ptok" style="left:${x}%;top:${y}%" onclick="Router.go('/player/${p.id}')" title="${this.esc(p.name)}">
            <div class="ptok-shirt" style="border-color:${accent}">
              <span class="ptok-face">${face}</span>
              <span class="ptok-ovr" style="background:${this.ovrColor(p.analysis.overall)}">${p.analysis.overall}</span>
            </div>
            <div class="ptok-pos">${p.analysis.best_position}</div>
            <div class="ptok-nm">${this.esc(p.nickname || p.name)}</div>
          </div>`;
      });
    }
    return `<div class="pitch"><div class="pitch-lines"></div>${tokens}</div>`;
  },

  readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  },
};
