# -*- coding: utf-8 -*-
"""
ליבת הניתוב - מופרדת משכבת ה-HTTP כדי שתוכל לשרת גם מקומית (http.server)
וגם בענן (WSGI, כמו PythonAnywhere). כל נקודת קצה מחזירה (status, content_type, body_bytes, cache).
"""
import os
import re
import json
import base64
import datetime
import mimetypes

from . import db, ratings, teams

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(BASE_DIR, "static")
UPLOAD_DIR = db.UPLOAD_DIR


def now_iso():
    return datetime.datetime.now().isoformat(timespec="seconds")


def enrich_player(p):
    if not p:
        return p
    p = dict(p)
    p["analysis"] = ratings.analyze(p)
    return p


def _json(obj, status=200):
    body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    return (status, "application/json; charset=utf-8", body, "no-store")


def _err(msg, status=400):
    return _json({"error": msg}, status)


def _parse_body(body_bytes):
    if not body_bytes:
        return {}
    try:
        return json.loads(body_bytes.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return {}


# ---------- קבצים סטטיים ----------
def _serve_static(path):
    if path in ("/", ""):
        path = "/index.html"
    if path.startswith("/uploads/"):
        full = os.path.join(UPLOAD_DIR, os.path.basename(path))
        cache = "no-cache"
    else:
        full = os.path.join(STATIC_DIR, path.lstrip("/"))
        cache = None
    full = os.path.normpath(full)
    if not (full.startswith(os.path.normpath(STATIC_DIR)) or full.startswith(os.path.normpath(UPLOAD_DIR))):
        return _err("Forbidden", 403)
    if not os.path.isfile(full):
        return _err("Not found", 404)
    ctype, _ = mimetypes.guess_type(full)
    ctype = ctype or "application/octet-stream"
    try:
        with open(full, "rb") as f:
            data = f.read()
    except OSError:
        return _err("Not found", 404)
    return (200, ctype, data, cache)


# ---------- תמונות ----------
def _save_image(pid, data_url):
    if not data_url or not isinstance(data_url, str):
        return None
    m = re.match(r"^data:image/(png|jpeg|jpg|webp|gif);base64,(.+)$", data_url, re.DOTALL)
    if not m:
        return None
    ext = m.group(1)
    ext = "jpg" if ext == "jpeg" else ext
    try:
        raw = base64.b64decode(m.group(2))
    except Exception:  # noqa
        return None
    if len(raw) > 6 * 1024 * 1024:
        return None
    ts = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    filename = "player_%d_%s.%s" % (pid, ts, ext)
    with open(os.path.join(UPLOAD_DIR, filename), "wb") as f:
        f.write(raw)
    return filename


def _remove_upload(filename):
    try:
        full = os.path.join(UPLOAD_DIR, os.path.basename(filename))
        if os.path.isfile(full):
            os.remove(full)
    except OSError:
        pass


# ---------- ניתוב ----------
def route(method, path, query, body_bytes):
    try:
        if not path.startswith("/api/"):
            if method != "GET":
                return _err("Not found", 404)
            return _serve_static(path)
        return _api(method, path, body_bytes)
    except Exception as e:  # noqa
        return _err("Server error: %s" % e, 500)


def _api(method, path, body_bytes):
    # ----- GET -----
    if method == "GET":
        if path == "/api/stats":
            players = [enrich_player(p) for p in db.list_players()]
            games = db.list_games()
            avg = round(sum(p["analysis"]["overall"] for p in players) / len(players), 1) if players else 0
            top = sorted(players, key=lambda p: p["analysis"]["overall"], reverse=True)[:5]
            return _json({"player_count": len(players), "avg_overall": avg,
                          "game_count": len(games), "top_players": top, "recent_players": players[:5]})
        if path == "/api/players":
            return _json([enrich_player(p) for p in db.list_players()])
        m = re.match(r"^/api/players/(\d+)$", path)
        if m:
            p = db.get_player(int(m.group(1)))
            return _json(enrich_player(p)) if p else _err("השחקן לא נמצא", 404)
        if path == "/api/games":
            return _json(db.list_games())
        m = re.match(r"^/api/games/(\d+)$", path)
        if m:
            g = db.get_game(int(m.group(1)))
            return _json(g) if g else _err("המשחק לא נמצא", 404)
        return _err("Not found", 404)

    # ----- POST -----
    if method == "POST":
        data = _parse_body(body_bytes)
        if path == "/api/players":
            if not (data.get("name") or "").strip():
                return _err("חובה להזין שם שחקן")
            pid = db.create_player(data, now_iso())
            return _json(enrich_player(db.get_player(pid)), 201)
        m = re.match(r"^/api/players/(\d+)/photo$", path)
        if m:
            pid = int(m.group(1))
            if not db.get_player(pid):
                return _err("השחקן לא נמצא", 404)
            filename = _save_image(pid, data.get("image", ""))
            if not filename:
                return _err("תמונה לא תקינה")
            old = db.get_player(pid).get("photo")
            db.set_photo(pid, filename, now_iso())
            if old:
                _remove_upload(old)
            return _json(enrich_player(db.get_player(pid)))
        if path == "/api/teams/build":
            return _build_teams(data)
        if path == "/api/teams/recompute":
            all_players = {p["id"]: enrich_player(p) for p in db.list_players()}
            teams_ids, flat = [], []
            for team in data.get("teams", []):
                ids = [i for i in team if i in all_players]
                teams_ids.append(ids)
                flat.extend(ids)
            players = [all_players[i] for i in flat]
            return _json(teams.recompute_from_teams(players, teams_ids))
        if path == "/api/games":
            gid = db.create_game(data, now_iso())
            return _json(db.get_game(gid), 201)
        return _err("Not found", 404)

    # ----- PUT -----
    if method == "PUT":
        data = _parse_body(body_bytes)
        m = re.match(r"^/api/players/(\d+)$", path)
        if m:
            pid = int(m.group(1))
            if not db.get_player(pid):
                return _err("השחקן לא נמצא", 404)
            db.update_player(pid, data, now_iso())
            return _json(enrich_player(db.get_player(pid)))
        m = re.match(r"^/api/games/(\d+)$", path)
        if m:
            gid = int(m.group(1))
            if not db.get_game(gid):
                return _err("המשחק לא נמצא", 404)
            db.update_game(gid, data, now_iso())
            return _json(db.get_game(gid))
        return _err("Not found", 404)

    # ----- DELETE -----
    if method == "DELETE":
        m = re.match(r"^/api/players/(\d+)/photo$", path)
        if m:
            pid = int(m.group(1))
            p = db.get_player(pid)
            if not p:
                return _err("השחקן לא נמצא", 404)
            if p.get("photo"):
                _remove_upload(p["photo"])
            db.set_photo(pid, None, now_iso())
            return _json(enrich_player(db.get_player(pid)))
        m = re.match(r"^/api/players/(\d+)$", path)
        if m:
            pid = int(m.group(1))
            p = db.get_player(pid)
            if p and p.get("photo"):
                _remove_upload(p["photo"])
            db.delete_player(pid)
            return _json({"ok": True})
        m = re.match(r"^/api/games/(\d+)$", path)
        if m:
            db.delete_game(int(m.group(1)))
            return _json({"ok": True})
        return _err("Not found", 404)

    return _err("Method not allowed", 405)


def _build_teams(data):
    team_size = int(data.get("team_size", 0) or 0)
    num_teams = int(data.get("num_teams", 2) or 2)
    if team_size < 1:
        return _err("יש לבחור פורמט משחק")
    if num_teams not in (2, 3):
        return _err("מספר הקבוצות חייב להיות 2 או 3")
    all_players = {p["id"]: enrich_player(p) for p in db.list_players()}
    selected = [all_players[i] for i in data.get("player_ids", []) if i in all_players]
    locks = {int(k): int(v) for k, v in (data.get("locks", {}) or {}).items()}
    res = teams.balance_teams(selected, team_size, num_teams=num_teams,
                              together=data.get("together", []), apart=data.get("apart", []),
                              locks=locks, seed=data.get("seed"))
    if "error" in res:
        return _err(res["error"])
    return _json(res)
