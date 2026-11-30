# יום הולדת לסבתא 💐 — אתר ארגון אירוע מבוסס Google Sheets + GitHub Pages

אתר משפחתי יפה בעברית שמחובר ישירות לטבלת Google Sheets ושומר את כל המידע (מנות, קטגוריות, כמויות, שמות והערות) בטבלה עצמה, ומתארח בחינם ב־**GitHub Pages**.

## שלב 1: חיבור הטבלה לעריכה ישירה מהאתר (Google Apps Script)

1. פתחו את [טבלת הגוגל שיטס](https://docs.google.com/spreadsheets/d/1nMImSzWeJK-GzGILCixNgzXM1QF8CtSQIBTX5h9pcrY/edit?gid=0#gid=0).
2. בתפריט העליון לחצו על **הרחבות (Extensions)** ← **Apps Script**.
3. הדביקו את הקוד מתוך הקובץ [`apps-script/Code.gs`](apps-script/Code.gs) ושמרו (`Ctrl+S`).
4. בחרו למעלה בפונקציה **`setupSheet`** ולחצו **Run** (פעם אחת בלבד) — זה ייצור אוטומטית את עמודות הטבלה, דוגמאות התחלתיות, ואת לשונית `פרטי_אירוע`.
5. לחצו על **Deploy** ← **New deployment**:
   - **Select type**: `Web app`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. לחצו **Deploy**, אשרו גישה, והעתיקו את כתובת ה־**Web app URL** (`https://script.google.com/macros/s/.../exec`).
7. פתחו את הקובץ [`config.js`](config.js) והדביקו את הכתובת בשדה `APPS_SCRIPT_URL`.

## שלב 2: העלאה ל-GitHub Pages (חינם)

1. צרו מאגר (Repository) חדש ב־GitHub והעלו אליו את כל הקבצים בתיקייה הזו (`index.html`, `styles.css`, `app.js`, `config.js`, והשאר).
2. היכנסו ל־**Settings** ← **Pages** במאגר.
3. תחת **Build and deployment** בחרו:
   - Source: `Deploy from a branch`
   - Branch: `main` ותיקייה `/ (root)`
4. לחצו **Save** — תוך כדקה תקבלו קישור מוכן לשליחה בקבוצת הוואטסאפ המשפחתית!
