# 🌐 העלאת האתר לאינטרנט (קישור קבוע לשליחה)

המדריך הזה מעלה את האתר ל-**PythonAnywhere** — אירוח חינמי שבו הנתונים נשמרים לצמיתות
(השחקנים לא נמחקים), והאתר זמין תמיד בכתובת קבועה כמו:

```
https://<שם-המשתמש-שלך>.pythonanywhere.com
```

> הקוד כבר מוכן לאירוח (קובץ `wsgi.py`). צריך רק לחבר אותו.

---

## שלב 1 — העלאת הקוד ל-GitHub
(נעשה יחד איתך — ראו ההוראות בצ'אט.) בסיום יהיה לך מאגר בכתובת:
`https://github.com/<GITHUB_USER>/football-matchmaker`

---

## שלב 2 — פתיחת חשבון PythonAnywhere (חינם)
1. היכנסו ל-<https://www.pythonanywhere.com> ולחצו **Pricing & signup → Create a Beginner account** (חינמי).
2. אמתו את המייל והתחברו.

---

## שלב 3 — הורדת הקוד לשרת
1. בתפריט העליון לחצו **Consoles** → **Bash** (פתיחת מסוף).
2. הריצו (החליפו `<GITHUB_USER>` בשם המשתמש שלכם ב-GitHub):
   ```bash
   git clone https://github.com/<GITHUB_USER>/football-matchmaker.git
   ```

---

## שלב 4 — יצירת אפליקציית Web
1. בתפריט העליון לחצו **Web** → **Add a new web app** → **Next**.
2. בחרו **Manual configuration** (לא Flask!) → בחרו **Python 3.10** → **Next**.

---

## שלב 5 — חיבור הקוד (קובץ ה-WSGI)
1. במסך ה-Web, בקטע **Code**, ליד **WSGI configuration file**, לחצו על הקישור (קובץ שמסתיים ב-`_wsgi.py`).
2. **מחקו את כל התוכן** והדביקו במקומו (החליפו `<USERNAME>` בשם המשתמש שלכם ב-PythonAnywhere):
   ```python
   import sys
   path = '/home/<USERNAME>/football-matchmaker'
   if path not in sys.path:
       sys.path.insert(0, path)
   from wsgi import application
   ```
3. לחצו **Save** (ירוק, למעלה).
4. (לא חובה) בקטע **Code** → **Source code**, הזינו:
   `/home/<USERNAME>/football-matchmaker`

---

## שלב 6 — הפעלה
1. חזרו למעלה ולחצו על הכפתור הירוק הגדול **Reload**.
2. פתחו את הכתובת: `https://<USERNAME>.pythonanywhere.com`

🎉 האתר באוויר! שלחו את הקישור הזה לכל מי שתרצו.

---

## עדכון האתר בעתיד (אחרי שינויים בקוד)
1. **Consoles → Bash**, והריצו:
   ```bash
   cd football-matchmaker && git pull
   ```
2. **Web** → **Reload**.

## היכן נשמרים הנתונים בענן?
בתוך תיקיית הפרויקט בשרת (`football.db` ותיקיית `uploads/`). הם נשמרים לצמיתות
ולא נמחקים בעדכונים (רק אם תמחקו אותם ידנית).

## הערת אבטחה
לאתר אין מסך התחברות — כל מי שיש לו את הקישור יכול להוסיף ולערוך שחקנים.
זה מתאים לקבוצת חברים. אם תרצו הגנה בסיסית בעתיד, אפשר להוסיף סיסמה — תגידו ואבנה.
