# -*- coding: utf-8 -*-
"""
מנוע הדירוג: המרת תשובות השאלון (1-10) לשמונה מדדי FIFA (0-100),
חישוב ציון כללי, והמלצת עמדה מתאימה.

כל החישובים כאן שקופים וניתנים להסבר - אין ערכים קבועים מזויפים.
"""

# מאפיינים פיזיים (ערכים 1-10)
PHYSICAL_KEYS = ["fitness", "speed", "stamina", "strength", "agility", "intensity"]

# יכולות כדורגל (ערכים 1-10)
FOOTBALL_KEYS = [
    "ball_control", "dribbling", "passing", "vision", "shooting", "shot_power",
    "finishing", "heading", "defending", "positioning", "decisions", "teamwork",
]

# שמונת מדדי ה-FIFA
METRIC_KEYS = ["pace", "shooting", "passing", "dribbling", "defending",
               "physical", "stamina", "game_iq"]

METRIC_LABELS = {
    "pace": "מהירות",
    "shooting": "בעיטות",
    "passing": "מסירות",
    "dribbling": "כדרור",
    "defending": "הגנה",
    "physical": "פיזיות",
    "stamina": "סיבולת",
    "game_iq": "הבנת משחק",
}

# עמדות המשחק
POSITIONS = {
    "GK":  {"name": "שוער",          "group": "defense"},
    "CB":  {"name": "בלם",           "group": "defense"},
    "RB":  {"name": "מגן ימני",      "group": "defense"},
    "LB":  {"name": "מגן שמאלי",     "group": "defense"},
    "CDM": {"name": "קשר אחורי",     "group": "midfield"},
    "CM":  {"name": "קשר מרכזי",     "group": "midfield"},
    "CAM": {"name": "קשר התקפי",     "group": "midfield"},
    "RW":  {"name": "כנף ימין",      "group": "attack"},
    "LW":  {"name": "כנף שמאל",      "group": "attack"},
    "ST":  {"name": "חלוץ",          "group": "attack"},
}

# משקולות העמדות מעל שמונת המדדים: [pace, shooting, passing, dribbling, defending, physical, stamina, game_iq]
POSITION_WEIGHTS = {
    "CB":  [0.45, 0.10, 0.40, 0.20, 1.00, 0.90, 0.50, 0.75],
    "RB":  [0.90, 0.30, 0.60, 0.65, 0.80, 0.55, 0.95, 0.60],
    "LB":  [0.90, 0.30, 0.60, 0.65, 0.80, 0.55, 0.95, 0.60],
    "CDM": [0.50, 0.30, 0.80, 0.50, 0.90, 0.75, 0.85, 0.95],
    "CM":  [0.60, 0.55, 0.95, 0.75, 0.60, 0.50, 0.95, 0.95],
    "CAM": [0.70, 0.80, 0.95, 0.95, 0.30, 0.45, 0.75, 0.95],
    "RW":  [1.00, 0.75, 0.60, 0.95, 0.30, 0.45, 0.85, 0.65],
    "LW":  [1.00, 0.75, 0.60, 0.95, 0.30, 0.45, 0.85, 0.65],
    "ST":  [0.90, 1.00, 0.50, 0.80, 0.20, 0.80, 0.70, 0.70],
}


def _g(attrs, key, default=5):
    """קריאה בטוחה של ערך מאפיין בתחום 1-10."""
    try:
        v = float(attrs.get(key, default))
    except (TypeError, ValueError):
        v = default
    return max(1.0, min(10.0, v))


def _scale(v10):
    """המרת ערך 1-10 (ממוצע משוקלל) לסולם בסגנון FIFA.
    שחקן ממוצע (5) ~ 60, טוב (8) ~ 82, יוצא דופן (10) ~ 95."""
    v10 = max(1.0, min(10.0, v10))
    return int(round(35 + (v10 - 1) / 9.0 * 60))


def compute_metrics(attrs):
    """חישוב שמונת מדדי ה-FIFA (0-100) מתוך מאפייני השחקן."""
    g = lambda k: _g(attrs, k)

    pace      = 0.60 * g("speed") + 0.40 * g("agility")
    shooting  = 0.40 * g("shooting") + 0.30 * g("finishing") + 0.30 * g("shot_power")
    passing   = 0.50 * g("passing") + 0.30 * g("vision") + 0.20 * g("ball_control")
    dribbling = 0.50 * g("dribbling") + 0.30 * g("ball_control") + 0.20 * g("agility")
    defending = 0.50 * g("defending") + 0.30 * g("positioning") + 0.20 * g("strength")
    physical  = 0.45 * g("strength") + 0.30 * g("intensity") + 0.25 * g("fitness")
    stamina   = 0.50 * g("stamina") + 0.30 * g("fitness") + 0.20 * g("intensity")
    game_iq   = 0.30 * g("vision") + 0.30 * g("decisions") + 0.20 * g("positioning") + 0.20 * g("teamwork")

    raw = {
        "pace": pace, "shooting": shooting, "passing": passing, "dribbling": dribbling,
        "defending": defending, "physical": physical, "stamina": stamina, "game_iq": game_iq,
    }
    return {k: _scale(v) for k, v in raw.items()}


def _experience_bonus(attrs):
    """בונוס קטן לפי ניסיון וקביעות המשחק (עד +3)."""
    bonus = 0.0
    try:
        years = float(attrs.get("years_experience", 0) or 0)
    except (TypeError, ValueError):
        years = 0
    bonus += min(1.5, years * 0.15)
    if attrs.get("plays_regularly"):
        bonus += 0.8
    try:
        tpw = float(attrs.get("times_per_week", 0) or 0)
    except (TypeError, ValueError):
        tpw = 0
    bonus += min(0.7, tpw * 0.2)
    if attrs.get("competitive"):
        bonus += 0.5
    return min(3.0, bonus)


def _preference_bonus(attrs, pos):
    """בונוס התאמה לפי העדפות השחקן שהוזנו."""
    bonus = 0.0
    group = POSITIONS[pos]["group"]

    if attrs.get("preferred_position") == pos:
        bonus += 4.0

    line = attrs.get("line_pref")
    if line == "attack" and group == "attack":
        bonus += 2.5
    elif line == "defense" and group == "defense":
        bonus += 2.5
    elif line == "midfield" and group == "midfield":
        bonus += 2.5

    width = attrs.get("width_pref")
    if width == "wings" and pos in ("RW", "LW", "RB", "LB"):
        bonus += 1.5
    elif width == "center" and pos in ("CB", "CM", "CDM", "CAM", "ST"):
        bonus += 1.5

    if attrs.get("leadership") and pos in ("CB", "CDM", "CM"):
        bonus += 1.0

    # התאמת צד לרגל החזקה
    foot = attrs.get("strong_foot")
    if foot == "right" and pos in ("RB", "RW"):
        bonus += 1.0
    elif foot == "left" and pos in ("LB", "LW"):
        bonus += 1.0
    elif foot == "right" and pos in ("LB", "LW"):
        bonus -= 0.8
    elif foot == "left" and pos in ("RB", "RW"):
        bonus -= 0.8

    style = attrs.get("style_pref")
    if style == "physical" and pos in ("CB", "CDM", "ST"):
        bonus += 0.8
    elif style == "technical" and pos in ("CAM", "CM", "RW", "LW"):
        bonus += 0.8

    return bonus


def _position_raw(attrs, metrics):
    """ציון 'גולמי' לכל עמדה לפי היכולות בלבד (ללא העדפות). משמש לציון הכללי."""
    mvec = [metrics[k] for k in METRIC_KEYS]
    raw = {}
    for pos, weights in POSITION_WEIGHTS.items():
        wsum = sum(weights)
        raw[pos] = sum(w * m for w, m in zip(weights, mvec)) / wsum

    # שוער - טיפול מיוחד (תלוי בנכונות לשחק בשער)
    gk_base = 0.40 * metrics["game_iq"] + 0.30 * metrics["physical"] + 0.30 * metrics["defending"]
    if attrs.get("gk_willing"):
        raw["GK"] = gk_base + 6
    else:
        raw["GK"] = gk_base * 0.5
    return raw


def compute_position_fits(attrs, metrics=None):
    """חישוב אחוז התאמה לכל עמדה (יכולות + העדפות). ממוין מהגבוה לנמוך."""
    if metrics is None:
        metrics = compute_metrics(attrs)
    raw = _position_raw(attrs, metrics)

    result = []
    for pos, base in raw.items():
        score = base + _preference_bonus(attrs, pos)   # ההעדפות משפיעות על ההמלצה
        pct = int(round(max(0, min(99, score))))
        result.append({"pos": pos, "name": POSITIONS[pos]["name"],
                        "group": POSITIONS[pos]["group"], "fit": pct, "_raw": base})
    result.sort(key=lambda x: x["fit"], reverse=True)
    return result


def _explain(attrs, metrics, best_pos):
    """יצירת הסבר קצר בעברית להמלצת העמדה."""
    group = POSITIONS[best_pos]["group"]
    # שני המדדים החזקים ביותר
    top = sorted(METRIC_KEYS, key=lambda k: metrics[k], reverse=True)[:3]
    labels = [METRIC_LABELS[k] for k in top]
    strengths = "، ".join(labels).replace("،", ",")
    name = POSITIONS[best_pos]["name"]

    group_txt = {
        "attack": "חזית ההתקפה",
        "midfield": "אזור הקישור",
        "defense": "קו ההגנה",
    }[group]

    return (f"לפי הנתונים שלך אתה מתאים במיוחד לתפקיד {name} ב{group_txt}, "
            f"בזכות {strengths}.")


def analyze(attrs):
    """ניתוח מלא של שחקן: מדדים, ציון כללי, עמדות והסבר."""
    metrics = compute_metrics(attrs)
    fits = compute_position_fits(attrs, metrics)
    best = fits[0]
    # הציון הכללי מבוסס על היכולת הגולמית בעמדה המומלצת (ללא בונוס העדפה) + ניסיון
    overall = int(round(max(1, min(99, best["_raw"] + _experience_bonus(attrs)))))
    # ניקוי שדה פנימי מהפלט
    clean_fits = [{k: v for k, v in f.items() if k != "_raw"} for f in fits]

    return {
        "metrics": metrics,
        "overall": overall,
        "best_position": best["pos"],
        "best_position_name": best["name"],
        "positions": clean_fits,
        "explanation": _explain(attrs, metrics, best["pos"]),
        # אינדקסים לשימוש באיזון קבוצות
        "attack_index": round((metrics["shooting"] + metrics["dribbling"] + metrics["pace"]) / 3, 1),
        "defense_index": round((metrics["defending"] + metrics["physical"]) / 2, 1),
    }
