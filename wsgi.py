# -*- coding: utf-8 -*-
"""
נקודת כניסה WSGI לאירוח בענן (PythonAnywhere, Gunicorn וכד').

ב-PythonAnywhere: בקובץ ה-WSGI של האפליקציה, הוסיפו את תיקיית הפרויקט ל-sys.path
וייבאו מכאן את 'application':

    import sys
    path = '/home/USERNAME/football-matchmaker'
    if path not in sys.path:
        sys.path.insert(0, path)
    from wsgi import application
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import db, seed, http_core

# אתחול מסד הנתונים ושחקני דוגמה בטעינה הראשונה
db.init_db()
seed.seed_if_empty()


def application(environ, start_response):
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    query = environ.get("QUERY_STRING", "")

    try:
        length = int(environ.get("CONTENT_LENGTH", 0) or 0)
    except (ValueError, TypeError):
        length = 0
    body = environ["wsgi.input"].read(length) if length > 0 else b""

    status_code, ctype, data, cache = http_core.route(method, path, query, body)

    status_text = {
        200: "200 OK", 201: "201 Created", 400: "400 Bad Request",
        403: "403 Forbidden", 404: "404 Not Found", 405: "405 Method Not Allowed",
        500: "500 Internal Server Error",
    }.get(status_code, "%d Status" % status_code)

    headers = [("Content-Type", ctype), ("Content-Length", str(len(data)))]
    if cache:
        headers.append(("Cache-Control", cache))

    start_response(status_text, headers)
    return [data]
