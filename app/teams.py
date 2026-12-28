# -*- coding: utf-8 -*-
"""
אלגוריתם חכם להרכבת קבוצות מאוזנות (2 או 3 קבוצות).

העיקרון: לא מספיק שממוצע הרמה יהיה זהה - גם ההרכב (התקפה/הגנה/מהירות)
צריך להיות מאוזן בין כל הקבוצות. האלגוריתם משתמש בריבוי התחלות אקראיות +
אופטימיזציה מקומית (החלפות) כדי למזער פונקציית עלות שקופה, תוך כיבוד
אילוצי המשתמש (יחד / נפרד / נעילה).
"""
import random


def _player_vec(p):
    """וקטור המאפיינים הרלוונטיים לאיזון עבור שחקן."""
    a = p["analysis"]
    m = a["metrics"]
    return {
        "overall": a["overall"],
        "attack": a["attack_index"],
        "defense": a["defense_index"],
        "pace": m["pace"],
        "stamina": m["stamina"],
    }


def _team_totals(team, vecs):
    t = {"overall": 0.0, "attack": 0.0, "defense": 0.0, "pace": 0.0, "stamina": 0.0}
    for pid in team:
        v = vecs[pid]
        for k in t:
            t[k] += v[k]
    return t


_WEIGHTS = {"overall": 5.0, "attack": 2.0, "defense": 2.0, "pace": 1.0, "stamina": 1.0}


def _cost(teams_list, vecs):
    """
    עלות החלוקה - ככל שנמוכה יותר, כל הקבוצות מאוזנות יותר זו לזו.
    מודדת את הפער בין הקבוצה הגבוהה לנמוכה בכל מדד (max-min).
    """
    avgs = []
    for team in teams_list:
        n = max(1, len(team))
        tot = _team_totals(team, vecs)
        avgs.append({k: tot[k] / n for k in tot})
    c = 0.0
    for k, w in _WEIGHTS.items():
        vals = [a[k] for a in avgs]
        c += (max(vals) - min(vals)) * w
    return c


def _build_units(player_ids, together, apart):
    """איחוד שחקנים שחייבים לשחק יחד ל'יחידות'."""
    parent = {pid: pid for pid in player_ids}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(x, y):
        parent[find(x)] = find(y)

    for a, b in together:
        if a in parent and b in parent:
            union(a, b)

    groups = {}
    for pid in player_ids:
        groups.setdefault(find(pid), []).append(pid)
    units = list(groups.values())

    unit_of = {}
    for i, u in enumerate(units):
        for pid in u:
            unit_of[pid] = i

    unit_apart = set()
    for a, b in apart:
        if a in unit_of and b in unit_of:
            ua, ub = unit_of[a], unit_of[b]
            if ua != ub:
                unit_apart.add((min(ua, ub), max(ua, ub)))
    return units, unit_apart, unit_of


def _valid_split(assign, units, unit_apart, team_size, num_teams, locks_unit):
    fill = [0] * num_teams
    for i in range(len(units)):
        if assign[i] < 0:
            return False
        fill[assign[i]] += len(units[i])
    if any(f != team_size for f in fill):
        return False
    for ua, ub in unit_apart:
        if assign[ua] == assign[ub]:
            return False
    for ui, team in locks_unit.items():
        if assign[ui] != team:
            return False
    return True


def _random_valid_assignment(units, unit_apart, team_size, num_teams, locks_unit, rng, tries=600):
    n = len(units)
    sizes = [len(u) for u in units]
    for _ in range(tries):
        assign = [-1] * n
        fill = [0] * num_teams
        for ui, team in locks_unit.items():
            assign[ui] = team
            fill[team] += sizes[ui]
        order = [i for i in range(n) if assign[i] == -1]
        rng.shuffle(order)
        ok = True
        for i in order:
            forbidden = set()
            for ua, ub in unit_apart:
                if ua == i and assign[ub] != -1:
                    forbidden.add(assign[ub])
                if ub == i and assign[ua] != -1:
                    forbidden.add(assign[ua])
            choices = [t for t in range(num_teams)
                       if t not in forbidden and fill[t] + sizes[i] <= team_size]
            if not choices:
                ok = False
                break
            c = rng.choice(choices)
            assign[i] = c
            fill[c] += sizes[i]
        if ok and _valid_split(assign, units, unit_apart, team_size, num_teams, locks_unit):
            return assign
    return None


def _assignment_cost(assign, units, num_teams, vecs):
    teams_list = [[] for _ in range(num_teams)]
    for i, u in enumerate(units):
        teams_list[assign[i]].extend(u)
    return _cost(teams_list, vecs), teams_list


def balance_teams(players, team_size, num_teams=2, together=None, apart=None, locks=None, seed=None):
    """
    חלוקת השחקנים ל-num_teams קבוצות מאוזנות.

    players: רשימת dicts עם 'id' ו-'analysis'.
    team_size: מספר שחקנים בכל קבוצה.
    num_teams: מספר הקבוצות (2 או 3).
    together/apart: רשימות זוגות [id, id].
    locks: dict {player_id: team_index}.
    seed: לשחזור/גיוון של "ערבב מחדש".

    מחזיר dict עם 'teams' (רשימת סיכומים) ו-'balance', או {'error': ...}.
    """
    together = together or []
    apart = apart or []
    locks = locks or {}
    rng = random.Random(seed)

    player_ids = [p["id"] for p in players]
    needed = team_size * num_teams
    if len(player_ids) != needed:
        return {"error": f"נדרשים {needed} שחקנים עבור {num_teams} קבוצות של {team_size}, "
                         f"נבחרו {len(player_ids)}."}

    vecs = {p["id"]: _player_vec(p) for p in players}
    units, unit_apart, unit_of = _build_units(player_ids, together, apart)

    locks_unit = {}
    for pid, team in locks.items():
        if pid in unit_of and 0 <= int(team) < num_teams:
            ui = unit_of[pid]
            if ui in locks_unit and locks_unit[ui] != int(team):
                return {"error": "אילוצי הנעילה סותרים זה את זה."}
            locks_unit[ui] = int(team)

    best = None
    best_cost = float("inf")
    restarts = 2500 if len(units) <= 16 else 1200

    for _ in range(restarts):
        assign = _random_valid_assignment(units, unit_apart, team_size, num_teams, locks_unit, rng)
        if assign is None:
            continue
        cost, _ = _assignment_cost(assign, units, num_teams, vecs)
        improved = True
        while improved:
            improved = False
            for i in range(len(units)):
                for j in range(len(units)):
                    if assign[i] == assign[j] or len(units[i]) != len(units[j]):
                        continue
                    if i in locks_unit or j in locks_unit:
                        continue
                    assign[i], assign[j] = assign[j], assign[i]
                    if _valid_split(assign, units, unit_apart, team_size, num_teams, locks_unit):
                        new_cost, _ = _assignment_cost(assign, units, num_teams, vecs)
                        if new_cost < cost - 1e-9:
                            cost = new_cost
                            improved = True
                            continue
                    assign[i], assign[j] = assign[j], assign[i]
        if cost < best_cost:
            best_cost = cost
            best = assign[:]

    if best is None:
        return {"error": "לא נמצאה חלוקה חוקית שמכבדת את כל האילוצים. בדוק את אילוצי 'יחד'/'נפרד'."}

    _, teams_list = _assignment_cost(best, units, num_teams, vecs)
    return _result(players, teams_list)


def _team_summary(players_by_id, ids):
    pls = [players_by_id[i] for i in ids]
    n = max(1, len(pls))
    return {
        "player_ids": ids,
        "total_overall": round(sum(p["analysis"]["overall"] for p in pls), 1),
        "avg_overall": round(sum(p["analysis"]["overall"] for p in pls) / n, 1),
        "attack": round(sum(p["analysis"]["attack_index"] for p in pls) / n, 1),
        "defense": round(sum(p["analysis"]["defense_index"] for p in pls) / n, 1),
        "pace": round(sum(p["analysis"]["metrics"]["pace"] for p in pls) / n, 1),
        "stamina": round(sum(p["analysis"]["metrics"]["stamina"] for p in pls) / n, 1),
        "positions": _pos_count(pls),
    }


def _pos_count(pls):
    pos_count = {}
    for p in pls:
        bp = p["analysis"]["best_position"]
        pos_count[bp] = pos_count.get(bp, 0) + 1
    return pos_count


def compute_balance(summaries):
    """מדד איזון שקוף (0-100) לכל מספר קבוצות, לפי פערי רמה והרכב."""
    overalls = [s["avg_overall"] for s in summaries]
    attacks = [s["attack"] for s in summaries]
    defenses = [s["defense"] for s in summaries]
    overall_spread = max(overalls) - min(overalls)
    role_spread = ((max(attacks) - min(attacks)) + (max(defenses) - min(defenses))) / 2.0
    overall_balance = max(0, 100 - overall_spread * 4)
    role_balance = max(0, 100 - role_spread * 3)
    return int(round(0.7 * overall_balance + 0.3 * role_balance))


def _result(players, teams_list):
    players_by_id = {p["id"]: p for p in players}
    summaries = [_team_summary(players_by_id, ids) for ids in teams_list]
    balance = compute_balance(summaries)
    return {"teams": summaries, "balance": balance}


def recompute_from_teams(players, teams_ids):
    """חישוב מחדש של מדדי הקבוצות לאחר החלפה ידנית. teams_ids = רשימת רשימות מזהים."""
    return _result(players, teams_ids)
