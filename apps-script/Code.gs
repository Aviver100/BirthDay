/**
 * Google Apps Script עבור אתר "יום הולדת לסבתא"
 *
 * הוראות התקנה (כ-2 דקות):
 * 1. פתחו את טבלת הגוגל שיטס של יום ההולדת.
 * 2. בתפריט העליון לחצו על: הרחבות (Extensions) -> Apps Script.
 * 3. מחקו את הקוד הקיים והדביקו את כל הקוד שבקובץ הזה, ולחצו שמור (Ctrl+S).
 * 4. הריצו פעם אחת את הפונקציה setupSheet מתוך הסרגל העליון כדי ליצור את הכותרות (ואת לשונית פרטי האירוע).
 * 5. לחצו על הכפתור הכחול "Deploy" (פריסה) -> "New deployment" (פריסה חדשה).
 * 6. בחרו Type: "Web app".
 * 7. תחת "Execute as": בחרו "Me".
 * 8. תחת "Who has access": בחרו "Anyone" (כל אחד).
 * 9. לחצו Deploy, אשרו הרשאות, והעתיקו את ה-Web App URL אל תוך config.js (או דרך כפתור ההגדרות באתר).
 */

const ITEMS_SHEET_INDEX = 0; // הגיליון הראשון (gid=0)
const EVENT_SHEET_NAME = 'פרטי_אירוע';

const ITEM_HEADERS = [
  'מזהה',
  'קטגוריה',
  'פריט',
  'כמות',
  'מי מביא',
  'סטטוס',
  'הערות',
  'עודכן'
];

const DEFAULT_EVENT_ROWS = [
  ['כותרת', 'יום הולדת לסבתא'],
  ['תת_כותרת', 'חוגגים ביחד באהבה, באוכל טוב ובמשפחה חמה'],
  ['תאריך', 'יום שבת, כ"ה בכסלו'],
  ['שעה', '12:30'],
  ['מיקום', 'אצל סבתא בבית'],
  ['הודעה', 'בחרו פריט פנוי וסמנו שאתם מביאים אותו, או הוסיפו מנה חדשה לרשימה!']
];

const SAMPLE_ITEMS = [
  ['סלטים', 'סלט ירקות קצוץ גדול', '2 קערות', '', 'פנוי', 'ללא בצל'],
  ['סלטים', 'טחינה ביתית + חומוס', '1 קופסה גדולה', '', 'פנוי', ''],
  ['מנות עיקריות', 'קיש ירקות / פשטידת גבינות', 'תבנית אחת', '', 'פנוי', ''],
  ['מאפים ולחמים', 'חלות / לחמים טריים', '3 כיכרות', '', 'פנוי', ''],
  ['קינוחים', 'עוגת יום הולדת חגיגית לסבתא', 'עוגה גדולה', '', 'פנוי', 'עם נרות כמובן!'],
  ['שתייה', 'שתייה קלה ומים מינרלים', '4 בקבוקים', '', 'פנוי', ''],
  ['כלים ולוגיסטיקה', 'צלחות, כוסות, סכו"ם ומפיות', 'ל-25 איש', '', 'פנוי', 'עדיף מתכלים / יפים']
];

function getOrInitItemsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheets()[ITEMS_SHEET_INDEX];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ITEM_HEADERS);
    sheet.getRange(1, 1, 1, ITEM_HEADERS.length).setFontWeight('bold').setBackground('#f5e6cc');
    sheet.setFrozenRows(1);
    sheet.setRightToLeft(true);
  }
  return sheet;
}

function getOrInitEventSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(EVENT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EVENT_SHEET_NAME);
    sheet.appendRow(['מפתח', 'ערך']);
    sheet.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#f5e6cc');
    for (let i = 0; i < DEFAULT_EVENT_ROWS.length; i++) {
      sheet.appendRow(DEFAULT_EVENT_ROWS[i]);
    }
    sheet.setRightToLeft(true);
  }
  return sheet;
}

/**
 * הריצו פונקציה זו ידנית פעם אחת כדי להכין את הטבלה עם כותרות ודוגמאות התחלתיות
 */
function setupSheet() {
  const itemsSheet = getOrInitItemsSheet();
  if (itemsSheet.getLastRow() <= 1) {
    const now = formatNow();
    for (let i = 0; i < SAMPLE_ITEMS.length; i++) {
      const row = SAMPLE_ITEMS[i];
      itemsSheet.appendRow([
        Utilities.getUuid().slice(0, 8),
        row[0],
        row[1],
        row[2],
        row[3],
        row[4],
        row[5],
        now
      ]);
    }
  }
  getOrInitEventSheet();
}

function formatNow() {
  return Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd/MM/yyyy HH:mm');
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readEventObject() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(EVENT_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return {};
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  const map = {};
  for (let i = 0; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    const val = String(values[i][1] || '').trim();
    if (key) map[key] = val;
  }
  return {
    title: map['כותרת'] || '',
    subtitle: map['תת_כותרת'] || '',
    date: map['תאריך'] || '',
    time: map['שעה'] || '',
    location: map['מיקום'] || '',
    note: map['הודעה'] || ''
  };
}

function readAllItems() {
  const sheet = getOrInitItemsSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, ITEM_HEADERS.length).getValues();
  const items = [];
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const itemName = String(row[2] || '').trim();
    if (!itemName) continue;
    let id = String(row[0] || '').trim();
    if (!id) {
      id = 'row_' + (i + 2);
      sheet.getRange(i + 2, 1).setValue(id);
    }
    const broughtBy = String(row[4] || '').trim();
    const rawStatus = String(row[5] || '').trim();
    const status = rawStatus || (broughtBy ? 'תפוס' : 'פנוי');
    items.push({
      id: id,
      category: String(row[1] || 'כללי').trim(),
      item: itemName,
      quantity: String(row[3] || '').trim(),
      broughtBy: broughtBy,
      status: status,
      notes: String(row[6] || '').trim(),
      updatedAt: String(row[7] || '').trim()
    });
  }
  return items;
}

function findRowById(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === String(id)) {
      return i + 2;
    }
  }
  return -1;
}

function doGet(e) {
  try {
    const items = readAllItems();
    const eventInfo = readEventObject();
    return jsonOutput({
      ok: true,
      items: items,
      event: eventInfo,
      serverTime: formatNow()
    });
  } catch (err) {
    return jsonOutput({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || 'list';
    const sheet = getOrInitItemsSheet();

    if (action === 'add') {
      const itemName = String(body.item || '').trim();
      if (!itemName) return jsonOutput({ ok: false, error: 'חובה להזין שם פריט' });
      const broughtBy = String(body.broughtBy || '').trim();
      const status = String(body.status || (broughtBy ? 'תפוס' : 'פנוי')).trim();
      const id = Utilities.getUuid().slice(0, 8);
      sheet.appendRow([
        id,
        String(body.category || 'כללי').trim(),
        itemName,
        String(body.quantity || '').trim(),
        broughtBy,
        status,
        String(body.notes || '').trim(),
        formatNow()
      ]);
      return jsonOutput({ ok: true, id: id, items: readAllItems(), event: readEventObject() });
    }

    if (action === 'claim') {
      const rowIndex = findRowById(sheet, body.id);
      if (rowIndex === -1) return jsonOutput({ ok: false, error: 'הפריט לא נמצא בטבלה' });
      const broughtBy = String(body.broughtBy || '').trim();
      if (!broughtBy) return jsonOutput({ ok: false, error: 'חובה להזין שם' });
      sheet.getRange(rowIndex, 5).setValue(broughtBy);
      sheet.getRange(rowIndex, 6).setValue('תפוס');
      if (typeof body.notes === 'string') {
        sheet.getRange(rowIndex, 7).setValue(body.notes.trim());
      }
      sheet.getRange(rowIndex, 8).setValue(formatNow());
      return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
    }

    if (action === 'unclaim') {
      const rowIndex = findRowById(sheet, body.id);
      if (rowIndex === -1) return jsonOutput({ ok: false, error: 'הפריט לא נמצא בטבלה' });
      sheet.getRange(rowIndex, 5).setValue('');
      sheet.getRange(rowIndex, 6).setValue('פנוי');
      sheet.getRange(rowIndex, 8).setValue(formatNow());
      return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
    }

    if (action === 'update') {
      const rowIndex = findRowById(sheet, body.id);
      if (rowIndex === -1) return jsonOutput({ ok: false, error: 'הפריט לא נמצא בטבלה' });
      const broughtBy = String(body.broughtBy || '').trim();
      const status = String(body.status || (broughtBy ? 'תפוס' : 'פנוי')).trim();
      sheet.getRange(rowIndex, 2, 1, 7).setValues([[
        String(body.category || 'כללי').trim(),
        String(body.item || '').trim(),
        String(body.quantity || '').trim(),
        broughtBy,
        status,
        String(body.notes || '').trim(),
        formatNow()
      ]]);
      return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
    }

    if (action === 'delete') {
      const rowIndex = findRowById(sheet, body.id);
      if (rowIndex === -1) return jsonOutput({ ok: false, error: 'הפריט לא נמצא בטבלה' });
      sheet.deleteRow(rowIndex);
      return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
    }

    if (action === 'updateEvent') {
      const eventSheet = getOrInitEventSheet();
      const pairs = [
        ['כותרת', String(body.title || '').trim()],
        ['תת_כותרת', String(body.subtitle || '').trim()],
        ['תאריך', String(body.date || '').trim()],
        ['שעה', String(body.time || '').trim()],
        ['מיקום', String(body.location || '').trim()],
        ['הודעה', String(body.note || '').trim()]
      ];
      eventSheet.getRange(2, 1, pairs.length, 2).setValues(pairs);
      return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
    }

    return jsonOutput({ ok: true, items: readAllItems(), event: readEventObject() });
  } catch (err) {
    return jsonOutput({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
