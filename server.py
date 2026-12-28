# -*- coding: utf-8 -*-
"""
Football Matchmaker - שרת HTTP קל משקל (ספריית התקן בלבד) להרצה מקומית.

הרצה:   python server.py
ואז פתיחת הדפדפן בכתובת שתוצג (למשל http://localhost:8000).
לגישה מהטלפון: פתחו את כתובת ה-IP המקומי שתוצג, מאותה רשת Wi-Fi.

לאירוח בענן (PythonAnywhere וכד') משתמשים בקובץ wsgi.py.
"""
import os
import sys
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

# הבטחת פלט UTF-8 לקונסול (Windows לא תומך בברירת מחדל בעברית/אמוג'י)
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import db, seed, http_core

PORT = int(os.environ.get("PORT", "8000"))


class Handler(BaseHTTPRequestHandler):
    server_version = "FootballMatchmaker/2.0"

    def _handle(self, method):
        parsed = urlparse(self.path)
        length = int(self.headers.get("Content-Length", 0) or 0)
        body = self.rfile.read(length) if length > 0 else b""
        status, ctype, data, cache = http_core.route(method, parsed.path, parsed.query, body)
        try:
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            if cache:
                self.send_header("Cache-Control", cache)
            self.end_headers()
            self.wfile.write(data)
        except BrokenPipeError:
            pass

    def do_GET(self):    self._handle("GET")
    def do_POST(self):   self._handle("POST")
    def do_PUT(self):    self._handle("PUT")
    def do_DELETE(self): self._handle("DELETE")

    def log_message(self, fmt, *args):
        sys.stderr.write("· %s\n" % (fmt % args))


def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


def main():
    db.init_db()
    created = seed.seed_if_empty()
    ip = get_local_ip()
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print("=" * 60)
    print("  ⚽  Football Matchmaker פועל!")
    print("=" * 60)
    if created:
        print("  נוספו שחקני דוגמה למסד הנתונים.")
    print("  במחשב זה:   http://localhost:%d" % PORT)
    print("  מהטלפון:    http://%s:%d   (מאותה רשת Wi-Fi)" % (ip, PORT))
    print("  מסד נתונים: %s" % db.DB_PATH)
    print("  לעצירה:     Ctrl+C")
    print("=" * 60)
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nהשרת נעצר. הנתונים נשמרו.")
        server.shutdown()


if __name__ == "__main__":
    main()
