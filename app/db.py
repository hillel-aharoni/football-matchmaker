# -*- coding: utf-8 -*-
"""
שכבת מסד הנתונים - SQLite אמיתי עם שמירה קבועה לקובץ.
כל הנתונים נשמרים ב-football.db ונשארים זמינים לאחר סגירת האתר.
"""
import os
import sqlite3
import json
import threading

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# תיקיית הנתונים ניתנת להגדרה דרך משתנה סביבה (לאחסון קבוע בענן).
# ברירת המחדל: תיקיית הפרויקט (שומר על הנתונים הקיימים בהרצה מקומית).
DATA_DIR = os.environ.get("DATA_DIR", BASE_DIR)
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, "football.db")
UPLOAD_DIR = os.path.join(DATA_DIR, "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

_lock = threading.Lock()

# כל העמודות של טבלת השחקנים (מלבד id, created_at, updated_at)
PLAYER_FIELDS = [
    # פרטים אישיים
    "name", "nickname", "age", "height", "weight", "shirt_number",
    "plays_regularly", "times_per_week", "years_experience", "competitive",
    # העדפות
    "strong_foot", "preferred_position", "line_pref", "tempo_pref",
    "width_pref", "leadership", "gk_willing", "style_pref",
    # פיזי (1-10)
    "fitness", "speed", "stamina", "strength", "agility", "intensity",
    # יכולות כדורגל (1-10)
    "ball_control", "dribbling", "passing", "vision", "shooting", "shot_power",
    "finishing", "heading", "defending", "positioning", "decisions", "teamwork",
    # תמונה
    "photo",
]

INT_FIELDS = {
    "age", "height", "weight", "shirt_number", "times_per_week", "years_experience",
    "plays_regularly", "competitive", "leadership", "gk_willing",
    "fitness", "speed", "stamina", "strength", "agility", "intensity",
    "ball_control", "dribbling", "passing", "vision", "shooting", "shot_power",
    "finishing", "heading", "defending", "positioning", "decisions", "teamwork",
}


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_db():
    with _lock, get_conn() as conn:
        cols = ",\n".join(
            f"{f} INTEGER" if f in INT_FIELDS else f"{f} TEXT"
            for f in PLAYER_FIELDS
        )
        conn.execute(f"""
            CREATE TABLE IF NOT EXISTS players (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                {cols},
                created_at TEXT,
                updated_at TEXT
            );
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS games (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT,
                format INTEGER,
                team_a TEXT,
                team_b TEXT,
                score_a REAL,
                score_b REAL,
                balance INTEGER,
                result_a INTEGER,
                result_b INTEGER,
                notes TEXT,
                created_at TEXT
            );
        """)
        # מיגרציה: תמיכה במספר קבוצות (2 או 3)
        existing = {r[1] for r in conn.execute("PRAGMA table_info(games)")}
        if "teams" not in existing:
            conn.execute("ALTER TABLE games ADD COLUMN teams TEXT")
        if "num_teams" not in existing:
            conn.execute("ALTER TABLE games ADD COLUMN num_teams INTEGER")
        if "results" not in existing:
            conn.execute("ALTER TABLE games ADD COLUMN results TEXT")
        conn.commit()


def _row_to_dict(row):
    return {k: row[k] for k in row.keys()}


# ---------- שחקנים ----------

def list_players():
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM players ORDER BY created_at DESC").fetchall()
        return [_row_to_dict(r) for r in rows]


def get_player(pid):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM players WHERE id=?", (pid,)).fetchone()
        return _row_to_dict(row) if row else None


def _clean(data):
    out = {}
    for f in PLAYER_FIELDS:
        if f not in data:
            continue
        v = data[f]
        if f in INT_FIELDS:
            if isinstance(v, bool):
                v = 1 if v else 0
            elif v in ("", None):
                v = None
            else:
                try:
                    v = int(float(v))
                except (TypeError, ValueError):
                    v = None
        out[f] = v
    return out


def create_player(data, now):
    clean = _clean(data)
    for f in PLAYER_FIELDS:
        clean.setdefault(f, None)
    with _lock, get_conn() as conn:
        cols = ", ".join(PLAYER_FIELDS) + ", created_at, updated_at"
        placeholders = ", ".join("?" for _ in PLAYER_FIELDS) + ", ?, ?"
        vals = [clean[f] for f in PLAYER_FIELDS] + [now, now]
        cur = conn.execute(f"INSERT INTO players ({cols}) VALUES ({placeholders})", vals)
        conn.commit()
        return cur.lastrowid


def update_player(pid, data, now):
    clean = _clean(data)
    if not clean:
        return get_player(pid)
    with _lock, get_conn() as conn:
        sets = ", ".join(f"{f}=?" for f in clean) + ", updated_at=?"
        vals = list(clean.values()) + [now, pid]
        conn.execute(f"UPDATE players SET {sets} WHERE id=?", vals)
        conn.commit()
    return get_player(pid)


def set_photo(pid, filename, now):
    with _lock, get_conn() as conn:
        conn.execute("UPDATE players SET photo=?, updated_at=? WHERE id=?", (filename, now, pid))
        conn.commit()
    return get_player(pid)


def delete_player(pid):
    with _lock, get_conn() as conn:
        conn.execute("DELETE FROM players WHERE id=?", (pid,))
        conn.commit()


# ---------- משחקים ----------

def list_games():
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM games ORDER BY date DESC, id DESC").fetchall()
        return [_game_row(r) for r in rows]


def _game_row(r):
    """המרת שורת משחק ל-dict עם תמיכה לאחור (team_a/team_b) ובמספר קבוצות (teams)."""
    d = _row_to_dict(r)
    d["team_a"] = json.loads(d["team_a"]) if d.get("team_a") else {}
    d["team_b"] = json.loads(d["team_b"]) if d.get("team_b") else {}
    if d.get("teams"):
        d["teams"] = json.loads(d["teams"])
    else:
        # משחקים ישנים (שתי קבוצות) - בנייה מחדש מ-team_a/team_b
        d["teams"] = [t for t in (d["team_a"], d["team_b"]) if t]
    if d.get("results"):
        d["results"] = json.loads(d["results"])
    else:
        # תאימות לאחור: result_a / result_b
        if d.get("result_a") is not None or d.get("result_b") is not None:
            d["results"] = [d.get("result_a"), d.get("result_b")]
        else:
            d["results"] = None
    d["num_teams"] = d.get("num_teams") or len(d["teams"]) or 2
    return d


def get_game(gid):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM games WHERE id=?", (gid,)).fetchone()
        return _game_row(row) if row else None


def create_game(data, now):
    teams_list = data.get("teams") or []
    team_a = teams_list[0] if len(teams_list) > 0 else {}
    team_b = teams_list[1] if len(teams_list) > 1 else {}
    with _lock, get_conn() as conn:
        cur = conn.execute("""
            INSERT INTO games (date, format, team_a, team_b, score_a, score_b,
                               balance, result_a, result_b, notes, created_at, teams, num_teams, results)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        """, (
            data.get("date", now[:10]),
            data.get("format"),
            json.dumps(team_a, ensure_ascii=False),
            json.dumps(team_b, ensure_ascii=False),
            team_a.get("avg_overall"),
            team_b.get("avg_overall"),
            data.get("balance"),
            None, None,
            data.get("notes", ""),
            now,
            json.dumps(teams_list, ensure_ascii=False),
            len(teams_list),
            None,
        ))
        conn.commit()
        return cur.lastrowid


def update_game(gid, data, now):
    fields = {}
    for k in ("notes", "date"):
        if k in data:
            fields[k] = data[k]
    if "results" in data:
        results = data["results"]
        fields["results"] = json.dumps(results, ensure_ascii=False) if results is not None else None
        # תאימות לאחור
        fields["result_a"] = results[0] if results and len(results) > 0 else None
        fields["result_b"] = results[1] if results and len(results) > 1 else None
    if not fields:
        return get_game(gid)
    with _lock, get_conn() as conn:
        sets = ", ".join(f"{k}=?" for k in fields)
        vals = list(fields.values()) + [gid]
        conn.execute(f"UPDATE games SET {sets} WHERE id=?", vals)
        conn.commit()
    return get_game(gid)


def delete_game(gid):
    with _lock, get_conn() as conn:
        conn.execute("DELETE FROM games WHERE id=?", (gid,))
        conn.commit()
