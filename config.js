// הגדרות האתר - יום הולדת לסבתא
// לאחר שתפרסו את ה-Apps Script מתוך קובץ apps-script/Code.gs,
// הדביקו כאן את כתובת ה-Web App שקיבלתם כדי שכולם יוכלו להוסיף ולערוך מהאתר:

window.GRANDMA_BIRTHDAY_CONFIG = {
  // מזהה טבלת הגוגל שיטס שלכם (מתוך הקישור של הטבלה)
  SHEET_ID: '1nMImSzWeJK-GzGILCixNgzXM1QF8CtSQIBTX5h9pcrY',
  SHEET_GID: '0',

  // הדביקו כאן את הכתובת של Google Apps Script Web App (למשל: https://script.google.com/macros/s/.../exec)
  // כל עוד זה ריק, האתר יקרא מהטבלה אוטומטית (קריאה בלבד), או ישתמש בכתובת שהוגדרה דרך מסך ההגדרות בדפדפן.
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxpZH7ZwVTfp4mL8tZ3OOHoeWC9ip1EJetl7xtU0t5-KiqwHqk5ldtwKs3hmwfn2Bezkg/exec',

  // קובע שפרטי האירוע (תאריך, שעה, מיקום וכותרות) יוצגו מכאן בדף הראשי
  USE_CONFIG_EVENT: true,

  // פרטי האירוע בדף הראשי
  DEFAULT_EVENT: {
    title: 'יום הולדת לסבתא',
    subtitle: 'חוגגים יום הולדת - מי מביא מה וכמה?',
    date: '06/12/2026',
    time: '15:30',
    location: 'קיבוץ אורים',
    note: 'בחרו פריט פנוי מהרשימה וסמנו שאתם מביאים אותו, או הוסיפו מנה משלכם!'
  }
};
