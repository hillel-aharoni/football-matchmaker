// גרפים מבוססי SVG - ללא תלות חיצונית, עובדים גם ללא אינטרנט.
const Charts = {
  METRIC_ORDER: ["pace", "shooting", "passing", "dribbling", "defending", "physical", "stamina", "game_iq"],
  METRIC_LABELS: {
    pace: "מהירות", shooting: "בעיטות", passing: "מסירות", dribbling: "כדרור",
    defending: "הגנה", physical: "פיזיות", stamina: "סיבולת", game_iq: "הבנת משחק",
  },
  METRIC_SHORT: {
    pace: "מהי'", shooting: "בעי'", passing: "מסי'", dribbling: "כדר'",
    defending: "הגנ'", physical: "פיז'", stamina: "סיב'", game_iq: "הבנ'",
  },

  // גרף מכ"ם (Radar / Spider) לשחקן יחיד
  radar(metrics, opts = {}) {
    const size = opts.size || 320;
    const cx = size / 2, cy = size / 2;
    const r = size / 2 - 46;
    const keys = this.METRIC_ORDER;
    const n = keys.length;
    const levels = 4;
    const color = opts.color || "#10b981";

    const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;
    const point = (i, val) => {
      const rad = r * (val / 100);
      return [cx + rad * Math.cos(angle(i)), cy + rad * Math.sin(angle(i))];
    };

    let svg = `<svg viewBox="0 0 ${size} ${size}" class="radar" role="img" aria-label="גרף יכולות השחקן">`;

    // רשת רקע (מצולעים)
    for (let L = 1; L <= levels; L++) {
      const rr = (r * L) / levels;
      let pts = [];
      for (let i = 0; i < n; i++) {
        pts.push(`${cx + rr * Math.cos(angle(i))},${cy + rr * Math.sin(angle(i))}`);
      }
      svg += `<polygon points="${pts.join(" ")}" fill="none" stroke="#e7e7e7" stroke-width="1"/>`;
    }
    // צירים
    for (let i = 0; i < n; i++) {
      const [x, y] = point(i, 100);
      svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e7e7e7" stroke-width="1"/>`;
    }

    // מצולע הערכים
    let valPts = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = point(i, metrics[keys[i]]);
      valPts.push(`${x},${y}`);
    }
    svg += `<polygon points="${valPts.join(" ")}" fill="${color}33" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;

    // נקודות + ערכים
    for (let i = 0; i < n; i++) {
      const [x, y] = point(i, metrics[keys[i]]);
      svg += `<circle cx="${x}" cy="${y}" r="3.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
    }

    // תוויות הצירים
    for (let i = 0; i < n; i++) {
      const [lx, ly] = point(i, 118);
      const a = angle(i);
      let anchor = "middle";
      if (Math.cos(a) > 0.3) anchor = "start";
      else if (Math.cos(a) < -0.3) anchor = "end";
      const val = metrics[keys[i]];
      svg += `<text x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="middle" class="radar-label">${this.METRIC_SHORT[keys[i]]}</text>`;
      svg += `<text x="${lx}" y="${ly + 13}" text-anchor="${anchor}" dominant-baseline="middle" class="radar-val">${val}</text>`;
    }

    svg += `</svg>`;
    return svg;
  },

  // פסי התקדמות צבעוניים לשמונת המדדים
  bars(metrics) {
    let html = `<div class="metric-bars">`;
    for (const k of this.METRIC_ORDER) {
      const v = metrics[k];
      html += `
        <div class="mbar-row">
          <span class="mbar-label">${this.METRIC_LABELS[k]}</span>
          <div class="mbar-track"><div class="mbar-fill" style="width:${v}%;background:${this._valColor(v)}"></div></div>
          <span class="mbar-val">${v}</span>
        </div>`;
    }
    html += `</div>`;
    return html;
  },

  // צבעי הקבוצות (validated, CVD-safe: כחול / כתום / אקווה)
  TEAM_COLORS: ["#257de0", "#f47230", "#00b894"],
  TEAM_LABELS: ["קבוצה א'", "קבוצה ב'", "קבוצה ג'"],

  // גרף השוואה בין 2-3 קבוצות (עמודות קבוצתיות) עם מקרא
  compare(teams) {
    const rows = [
      { key: "avg_overall", label: "ממוצע רמה", max: 100 },
      { key: "attack", label: "התקפה", max: 100 },
      { key: "defense", label: "הגנה", max: 100 },
      { key: "pace", label: "מהירות", max: 100 },
      { key: "stamina", label: "סיבולת", max: 100 },
    ];
    let html = `<div class="cmp-legend">` +
      teams.map((t, i) => `<span><i style="background:${this.TEAM_COLORS[i]}"></i> ${this.TEAM_LABELS[i]}</span>`).join("") +
      `</div><div class="cmp-chart">`;
    for (const r of rows) {
      html += `<div class="cmp-row"><div class="cmp-rowlabel">${r.label}</div><div class="cmp-bars">`;
      teams.forEach((t, i) => {
        const v = t[r.key];
        html += `<div class="cmp-bar"><div class="cmp-fill" style="width:${(v / r.max) * 100}%;background:${this.TEAM_COLORS[i]}"></div><span class="cmp-num">${v}</span></div>`;
      });
      html += `</div></div>`;
    }
    html += `</div>`;
    return html;
  },

  _valColor(v) {
    if (v >= 85) return "#008a17";
    if (v >= 70) return "#10b981";
    if (v >= 55) return "#f2a600";
    if (v >= 40) return "#f47230";
    return "#ec4647";
  },
};
