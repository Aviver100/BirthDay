(() => {
  const CFG = window.GRANDMA_BIRTHDAY_CONFIG || {};
  const STORAGE_SCRIPT_KEY = 'grandma_bday_apps_script_url_v1';
  const STORAGE_NAME_KEY = 'grandma_bday_user_name_v1';

  const CATEGORY_ICONS = {
    'סלטים': '🥗',
    'מנות עיקריות': '🍲',
    'תוספות': '🥔',
    'מאפים ולחמים': '🥖',
    'קינוחים': '🎂',
    'שתייה': '🥤',
    'כלים ולוגיסטיקה': '🍽️',
    'מתנה והפתעה': '🎁',
    'כללי': '✨'
  };

  const DEMO_ITEMS = [
    { id: 'demo1', category: 'סלטים', item: 'סלט ירקות קצוץ גדול', quantity: '2 קערות', broughtBy: 'רוני', status: 'תפוס', notes: 'ללא בצל סגול בבקשה', updatedAt: 'דוגמה' },
    { id: 'demo2', category: 'סלטים', item: 'סלט קינואה וחמוציות', quantity: 'קערה גדולה', broughtBy: '', status: 'פנוי', notes: 'רוטב בצד', updatedAt: 'דוגמה' },
    { id: 'demo3', category: 'מנות עיקריות', item: 'פשטידת פטריות וגבינות', quantity: 'תבנית אחת', broughtBy: 'דודה שרה', status: 'מוכן', notes: 'חלבי, צריך חימום קל', updatedAt: 'דוגמה' },
    { id: 'demo4', category: 'מנות עיקריות', item: 'קציצות ברוטב / מנה חמה', quantity: 'סיר בינוני', broughtBy: '', status: 'פנוי', notes: '', updatedAt: 'דוגמה' },
    { id: 'demo5', category: 'מאפים ולחמים', item: 'פוקאצ׳ות ולחמים טריים', quantity: '3 יחידות', broughtBy: 'איתי ומיכל', status: 'תפוס', notes: 'נביא גם ממרח עגבניות', updatedAt: 'דוגמה' },
    { id: 'demo6', category: 'קינוחים', item: 'עוגת יום הולדת חגיגית לסבתא', quantity: 'עוגה גדולה', broughtBy: 'מאיה', status: 'תפוס', notes: 'כולל נרות וזיקוקים!', updatedAt: 'דוגמה' },
    { id: 'demo7', category: 'שתייה', item: 'שתייה קלה ומים מינרלים', quantity: '6 בקבוקים', broughtBy: '', status: 'פנוי', notes: 'עדיף קרים מהבית', updatedAt: 'דוגמה' },
    { id: 'demo8', category: 'כלים ולוגיסטיקה', item: 'צלחות, כוסות, מפיות וסכו״ם', quantity: 'ל-25 איש', broughtBy: '', status: 'פנוי', notes: 'צבעי שמנת/זהב אם יש', updatedAt: 'דוגמה' }
  ];

  const state = {
    items: [],
    event: { ...CFG.DEFAULT_EVENT },
    demoMode: false,
    writeEnabled: false,
    filterStatus: 'all',
    filterCategory: 'הכל',
    filterPerson: '',
    searchQuery: '',
    claimingItemId: null,
    editingItemId: null,
    busy: false
  };

  const $ = (id) => document.getElementById(id);

  function getScriptUrl() {
    const fromConfig = (CFG.APPS_SCRIPT_URL || '').trim();
    if (fromConfig) return fromConfig;
    return (localStorage.getItem(STORAGE_SCRIPT_KEY) || '').trim();
  }

  let toastTimer = null;
  function showToast(msg, isError = false) {
    const el = $('toast');
    el.textContent = msg;
    el.className = `toast${isError ? ' error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  function setSyncStatus(mode, text) {
    const pill = $('sync-status');
    pill.className = `sync-pill ${mode}`;
    $('sync-text').textContent = text;
  }

  // RFC 4180 CSV Parser
  function parseCsv(text) {
    if (!text || !text.trim()) return [];
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field.trim());
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field.trim());
      rows.push(row);
    }

    return rows.filter((r) => r.some((cell) => cell !== ''));
  }

  function mapCsvToItems(rows) {
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());

    const findCol = (candidates, fallbackIdx) => {
      const idx = headers.findIndex((h) => candidates.some((c) => h.includes(c)));
      return idx !== -1 ? idx : fallbackIdx;
    };

    const idxId = findCol(['מזהה', 'id', 'ID'], 0);
    const idxCat = findCol(['קטגוריה', 'סוג'], 1);
    const idxItem = findCol(['פריט', 'מנה', 'מה מביאים', 'מוצר'], 2);
    const idxQty = findCol(['כמות', 'גודל'], 3);
    const idxBy = findCol(['מי מביא', 'שם', 'אחראי'], 4);
    const idxStatus = findCol(['סטטוס', 'מצב'], 5);
    const idxNotes = findCol(['הערות', 'הערה'], 6);
    const idxUpdated = findCol(['עודכן', 'תאריך'], 7);

    const items = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const itemText = (r[idxItem] || '').trim();
      if (!itemText) continue;
      const broughtBy = (r[idxBy] || '').trim();
      const rawStatus = (r[idxStatus] || '').trim();
      items.push({
        id: (r[idxId] || `row_${i + 1}`).trim(),
        category: (r[idxCat] || 'כללי').trim(),
        item: itemText,
        quantity: (r[idxQty] || '').trim(),
        broughtBy,
        status: rawStatus || (broughtBy ? 'תפוס' : 'פנוי'),
        notes: (r[idxNotes] || '').trim(),
        updatedAt: (r[idxUpdated] || '').trim()
      });
    }
    return items;
  }

  function mapEventCsv(rows) {
    if (rows.length < 2) return {};
    const out = {};
    for (let i = 1; i < rows.length; i++) {
      const k = (rows[i][0] || '').trim();
      const v = (rows[i][1] || '').trim();
      if (!k) continue;
      if (k === 'כותרת') out.title = v;
      if (k === 'תת_כותרת') out.subtitle = v;
      if (k === 'תאריך') out.date = v;
      if (k === 'שעה') out.time = v;
      if (k === 'מיקום') out.location = v;
      if (k === 'הודעה') out.note = v;
    }
    return out;
  }

  function normalizeItem(it) {
    const broughtBy = (it.broughtBy || '').trim();
    const status = (it.status || '').trim() || (broughtBy ? 'תפוס' : 'פנוי');
    return {
      id: String(it.id || ''),
      category: (it.category || 'כללי').trim(),
      item: (it.item || '').trim(),
      quantity: (it.quantity || '').trim(),
      broughtBy,
      status,
      notes: (it.notes || '').trim(),
      updatedAt: (it.updatedAt || '').trim()
    };
  }

  function isItemFree(it) {
    return !it.broughtBy && it.status === 'פנוי';
  }

  function cleanSheetTime(val) {
    const str = String(val || '').trim();
    const match1899 = str.match(/1899\s+(\d{2}:\d{2})/);
    if (match1899) return match1899[1];
    return str;
  }

  function resolveEvent(remoteEvent) {
    const cleaned = { ...(remoteEvent || {}) };
    if (cleaned.time) cleaned.time = cleanSheetTime(cleaned.time);
    if (CFG.USE_CONFIG_EVENT) {
      return { ...cleaned, ...CFG.DEFAULT_EVENT };
    }
    return { ...CFG.DEFAULT_EVENT, ...cleaned };
  }

  async function fetchSheetData() {
    const scriptUrl = getScriptUrl();
    state.writeEnabled = Boolean(scriptUrl);

    if (scriptUrl) {
      setSyncStatus('', 'מסנכרן נתונים מול הגוגל שיטס...');
      try {
        const res = await fetch(`${scriptUrl}?action=list&_t=${Date.now()}`);
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || 'שגיאה בקריאה מ-Apps Script');
        state.items = (data.items || []).map(normalizeItem);
        state.event = resolveEvent(data.event);
        state.demoMode = false;
        setSyncStatus('connected', 'מחובר לגוגל שיטס (קריאה וכתיבה פעילים)');
        renderAll();
        return;
      } catch (err) {
        setSyncStatus('error', 'שגיאה בחיבור ל-Apps Script — מציג קריאה רגילה');
        showToast(err.message, true);
      }
    }

    // Fallback: direct read from public Google Sheet CSV
    setSyncStatus('', 'טוען נתונים מהגוגל שיטס...');
    try {
      const itemsUrl = `https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/export?format=csv&gid=${CFG.SHEET_GID || '0'}&_t=${Date.now()}`;
      const res = await fetch(itemsUrl);
      if (!res.ok) throw new Error('לא ניתן לקרוא מהטבלה — ודאו שהיא משותפת לצפייה');
      const csvText = await res.text();
      const rows = parseCsv(csvText);
      state.items = mapCsvToItems(rows).map(normalizeItem);

      // Try reading optional event details tab
      try {
        const eventUrl = `https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('פרטי_אירוע')}`;
        const evRes = await fetch(eventUrl);
        if (evRes.ok) {
          const evText = await evRes.text();
          if (!evText.includes('<!DOCTYPE')) {
            const evObj = mapEventCsv(parseCsv(evText));
            state.event = resolveEvent(evObj);
          }
        }
      } catch {
        // Optional tab may not exist yet
      }

      state.demoMode = false;
      setSyncStatus('connected', 'מסונכרן לקריאה מהגוגל שיטס');
      renderAll();
    } catch (err) {
      setSyncStatus('error', 'לא הצלחנו לקרוא מהטבלה');
      showToast(err.message, true);
      renderAll();
    }
  }

  async function postToScript(payload) {
    const scriptUrl = getScriptUrl();
    if (!scriptUrl) {
      throw new Error('כדי לשמור שינויים ישירות מהאתר לטבלה, חברו קודם את כתובת ה-Apps Script בהגדרות.');
    }
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'השמירה בטבלה נכשלה');
    }
    if (Array.isArray(data.items)) {
      state.items = data.items.map(normalizeItem);
    }
    if (data.event) {
      state.event = resolveEvent(data.event);
    }
    return data;
  }

  // --- Rendering ---
  function renderEventHeader() {
    const ev = state.event;
    $('event-title').textContent = ev.title || 'יום הולדת לסבתא';
    $('event-subtitle').textContent = ev.subtitle || '';
    $('event-subtitle').classList.toggle('hidden', !ev.subtitle);

    const metaWrap = $('event-meta-pills');
    metaWrap.innerHTML = '';

    if (ev.date) {
      const p = document.createElement('span');
      p.className = 'meta-pill';
      p.textContent = `📅 ${ev.date}`;
      metaWrap.appendChild(p);
    }
    if (ev.time) {
      const p = document.createElement('span');
      p.className = 'meta-pill';
      p.textContent = `🕒 ${ev.time}`;
      metaWrap.appendChild(p);
    }
    if (ev.location) {
      const link = document.createElement('a');
      link.className = 'meta-pill';
      link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.location)}`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = `📍 ${ev.location}`;
      metaWrap.appendChild(link);
    }

    $('event-note-box').classList.toggle('hidden', !ev.note);
    $('event-note-text').textContent = ev.note || '';
  }

  function renderNoticeBanner() {
    const banner = $('banner-notice');
    const demoToggleBtn = $('btn-demo-toggle');
    demoToggleBtn.classList.toggle('hidden', state.items.length > 0 && !state.demoMode);
    demoToggleBtn.textContent = state.demoMode ? '↩️ חזור לטבלה האמיתית' : '✨ צפה בדוגמה';

    if (state.demoMode) {
      banner.classList.remove('hidden');
      $('notice-title').textContent = 'אתם צופים בתצוגה לדוגמה';
      $('notice-desc').textContent = 'השינויים בדוגמה זו מקומיים זמנית בלבד. כדי לעבוד מול הטבלה האמיתית, חברו Apps Script או מלאו פריטים בגוגל שיטס.';
      $('btn-banner-demo').classList.remove('hidden');
      $('btn-banner-demo').textContent = 'חזור לטבלה האמיתית';
      $('btn-banner-setup').classList.remove('hidden');
      return;
    }

    if (!state.writeEnabled) {
      banner.classList.remove('hidden');
      $('notice-title').textContent = state.items.length === 0
        ? 'הטבלה כרגע ריקה — בואו נחבר אותה!'
        : 'מצב צפייה מהטבלה (עריכה דרך גוגל שיטס)';
      $('notice-desc').textContent = 'כדי שכל המשפחה תוכל להוסיף מנות וללחוץ "אני מביא/ה" ישירות מהאתר, הדביקו את קוד ה-Apps Script בטבלה והכניסו את הקישור בהגדרות.';
      $('btn-banner-demo').classList.toggle('hidden', state.items.length > 0);
      $('btn-banner-demo').textContent = '✨ הצג דוגמה';
      $('btn-banner-setup').classList.remove('hidden');
      return;
    }

    banner.classList.add('hidden');
  }

  function renderStats() {
    const total = state.items.length;
    const freeCount = state.items.filter(isItemFree).length;
    const takenCount = total - freeCount;
    const peopleSet = new Set(state.items.map((i) => i.broughtBy).filter(Boolean));
    const pct = total > 0 ? Math.round((takenCount / total) * 100) : 0;

    $('stat-total').textContent = String(total);
    $('stat-free').textContent = String(freeCount);
    $('stat-taken').textContent = String(takenCount);
    $('stat-people').textContent = String(peopleSet.size);
    $('progress-percent').textContent = `${pct}% מאורגן`;
    $('progress-fill').style.width = `${pct}%`;
  }

  function renderContributors() {
    const counts = new Map();
    for (const item of state.items) {
      if (!item.broughtBy) continue;
      counts.set(item.broughtBy, (counts.get(item.broughtBy) || 0) + 1);
    }

    const section = $('contributors-section');
    const list = $('contributors-list');
    list.innerHTML = '';

    if (counts.size === 0) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    $('btn-clear-person').classList.toggle('hidden', !state.filterPerson);

    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    for (const [name, count] of sorted) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `person-chip${state.filterPerson === name ? ' active' : ''}`;
      btn.textContent = `${name} (${count})`;
      btn.onclick = () => {
        state.filterPerson = state.filterPerson === name ? '' : name;
        renderAll();
      };
      list.appendChild(btn);
    }
  }

  function renderCategoryTabs() {
    const tabsWrap = $('category-tabs');
    tabsWrap.innerHTML = '';

    const counts = new Map();
    counts.set('הכל', state.items.length);
    for (const item of state.items) {
      const cat = item.category || 'כללי';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }

    const categories = ['הכל', ...Array.from(counts.keys()).filter((c) => c !== 'הכל')];
    for (const cat of categories) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-tab${state.filterCategory === cat ? ' active' : ''}`;
      const icon = cat === 'הכל' ? '📋' : (CATEGORY_ICONS[cat] || '✨');
      btn.textContent = `${icon} ${cat} (${counts.get(cat) || 0})`;
      btn.onclick = () => {
        state.filterCategory = cat;
        renderAll();
      };
      tabsWrap.appendChild(btn);
    }
  }

  function getFilteredItems() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.items.filter((it) => {
      if (state.filterStatus === 'free' && !isItemFree(it)) return false;
      if (state.filterStatus === 'taken' && isItemFree(it)) return false;
      if (state.filterCategory !== 'הכל' && it.category !== state.filterCategory) return false;
      if (state.filterPerson && it.broughtBy !== state.filterPerson) return false;
      if (q) {
        const hay = `${it.item} ${it.category} ${it.broughtBy} ${it.notes} ${it.quantity}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function createItemCard(it) {
    const free = isItemFree(it);
    const done = it.status === 'מוכן';

    const card = document.createElement('article');
    card.className = `item-card ${free ? 'is-free' : done ? 'is-done' : 'is-taken'}`;

    const body = document.createElement('div');

    // Top row: Status + Quantity
    const top = document.createElement('div');
    top.className = 'item-top';

    const badge = document.createElement('span');
    badge.className = `status-badge ${free ? 'status-free' : done ? 'status-done' : 'status-taken'}`;
    badge.textContent = free ? '🟢 פנוי לבחירה' : done ? '✅ מוכן' : '🎉 תפוס';
    top.appendChild(badge);

    if (it.quantity) {
      const qty = document.createElement('span');
      qty.className = 'qty-badge';
      qty.textContent = it.quantity;
      top.appendChild(qty);
    }

    const title = document.createElement('h3');
    title.className = 'item-title';
    title.textContent = it.item;

    body.append(top, title);

    if (it.broughtBy) {
      const byBox = document.createElement('div');
      byBox.className = 'brought-by-box';
      const label = document.createElement('span');
      label.textContent = `👤 מביא/ה: ${it.broughtBy}`;
      byBox.appendChild(label);
      body.appendChild(byBox);
    }

    if (it.notes) {
      const notes = document.createElement('div');
      notes.className = 'item-notes';
      notes.textContent = `📝 ${it.notes}`;
      body.appendChild(notes);
    }

    // Footer actions
    const footer = document.createElement('div');
    footer.className = 'item-footer';

    if (free) {
      const claimBtn = document.createElement('button');
      claimBtn.type = 'button';
      claimBtn.className = 'btn btn-sm btn-primary';
      claimBtn.textContent = '🙋 אני מביא/ה את זה!';
      claimBtn.onclick = () => openClaimModal(it);
      footer.appendChild(claimBtn);
    } else {
      const releaseBtn = document.createElement('button');
      releaseBtn.type = 'button';
      releaseBtn.className = 'btn btn-sm btn-outline';
      releaseBtn.textContent = '↩️ שחרר פריט';
      releaseBtn.onclick = () => handleUnclaim(it);
      footer.appendChild(releaseBtn);
    }

    const icons = document.createElement('div');
    icons.className = 'icon-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'mini-icon-btn';
    editBtn.title = 'ערוך פריט';
    editBtn.textContent = '✏️';
    editBtn.onclick = () => openEditItemModal(it);

    icons.appendChild(editBtn);
    footer.appendChild(icons);

    card.append(body, footer);
    return card;
  }

  function renderItems() {
    const container = $('items-container');
    const emptyState = $('empty-state');
    container.innerHTML = '';

    const filtered = getFilteredItems();

    if (state.items.length === 0) {
      emptyState.classList.remove('hidden');
      $('empty-title').textContent = 'הרשימה עדיין ריקה';
      $('empty-desc').textContent = 'התחילו להוסיף מנות, שתייה או כלים — והכול יישמר ישירות בטבלת הגוגל שיטס של המשפחה.';
      $('btn-empty-demo').classList.remove('hidden');
      return;
    }

    if (filtered.length === 0) {
      emptyState.classList.remove('hidden');
      $('empty-title').textContent = 'לא נמצאו פריטים תואמים';
      $('empty-desc').textContent = 'נסו לנקות את החיפוש או לבחור קטגוריה אחרת.';
      $('btn-empty-demo').classList.add('hidden');
      return;
    }

    emptyState.classList.add('hidden');

    // Group by category
    const groups = new Map();
    for (const it of filtered) {
      const cat = it.category || 'כללי';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(it);
    }

    for (const [cat, items] of groups.entries()) {
      const section = document.createElement('div');
      section.className = 'category-group';

      const heading = document.createElement('div');
      heading.className = 'category-heading';

      const h2 = document.createElement('h2');
      const icon = CATEGORY_ICONS[cat] || '✨';
      h2.textContent = `${icon} ${cat}`;

      const countSpan = document.createElement('span');
      countSpan.className = 'category-count';
      const freeInCat = items.filter(isItemFree).length;
      countSpan.textContent = freeInCat > 0
        ? `${items.length} פריטים (${freeInCat} פנויים)`
        : `${items.length} פריטים (הכול תפוס ✓)`;

      heading.append(h2, countSpan);

      const grid = document.createElement('div');
      grid.className = 'cards-grid';
      for (const it of items) {
        grid.appendChild(createItemCard(it));
      }

      section.append(heading, grid);
      container.appendChild(section);
    }
  }

  function renderAll() {
    renderEventHeader();
    renderNoticeBanner();
    renderStats();
    renderContributors();
    renderCategoryTabs();
    renderItems();
  }

  // --- Modals & Actions ---
  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function ensureWritableOrExplain() {
    if (state.demoMode || state.writeEnabled) return true;
    showToast('חברו את ה-Apps Script בהגדרות כדי לשמור ישירות מהאתר לטבלה', true);
    openSettingsModal();
    return false;
  }

  function openClaimModal(it) {
    if (!ensureWritableOrExplain()) return;
    state.claimingItemId = it.id;
    $('claim-item-title').textContent = it.item + (it.quantity ? ` (${it.quantity})` : '');
    $('claim-name').value = localStorage.getItem(STORAGE_NAME_KEY) || '';
    $('claim-notes').value = it.notes || '';
    openModal('modal-claim');
    setTimeout(() => $('claim-name').focus(), 40);
  }

  function openAddItemModal() {
    if (!ensureWritableOrExplain()) return;
    state.editingItemId = null;
    $('modal-item-title').textContent = '➕ הוספת פריט חדש';
    $('item-category').value = state.filterCategory !== 'הכל' ? state.filterCategory : 'סלטים';
    $('item-name').value = '';
    $('item-quantity').value = '';
    $('item-brought-by').value = '';
    $('item-status').value = 'פנוי';
    $('item-notes').value = '';
    $('btn-delete-item').classList.add('hidden');
    openModal('modal-item');
    setTimeout(() => $('item-name').focus(), 40);
  }

  function openEditItemModal(it) {
    if (!ensureWritableOrExplain()) return;
    state.editingItemId = it.id;
    $('modal-item-title').textContent = '✏️ עריכת פריט';
    const catSelect = $('item-category');
    if (!Array.from(catSelect.options).some((o) => o.value === it.category)) {
      const opt = document.createElement('option');
      opt.value = it.category;
      opt.textContent = it.category;
      catSelect.appendChild(opt);
    }
    catSelect.value = it.category;
    $('item-name').value = it.item;
    $('item-quantity').value = it.quantity;
    $('item-brought-by').value = it.broughtBy;
    $('item-status').value = it.status || (it.broughtBy ? 'תפוס' : 'פנוי');
    $('item-notes').value = it.notes;
    $('btn-delete-item').classList.remove('hidden');
    openModal('modal-item');
  }

  function openSettingsModal() {
    $('input-script-url').value = getScriptUrl();
    $('edit-event-title').value = state.event.title || '';
    $('edit-event-subtitle').value = state.event.subtitle || '';
    $('edit-event-date').value = state.event.date || '';
    $('edit-event-time').value = state.event.time || '';
    $('edit-event-location').value = state.event.location || '';
    $('edit-event-note').value = state.event.note || '';
    openModal('modal-settings');
  }

  async function handleUnclaim(it) {
    if (!ensureWritableOrExplain()) return;
    if (state.demoMode) {
      it.broughtBy = '';
      it.status = 'פנוי';
      renderAll();
      showToast('הפריט שוחרר וחזר להיות פנוי');
      return;
    }
    try {
      setSyncStatus('', 'מעדכן בטבלה...');
      await postToScript({ action: 'unclaim', id: it.id });
      setSyncStatus('connected', 'מחובר לגוגל שיטס (קריאה וכתיבה פעילים)');
      renderAll();
      showToast('הפריט שוחרר וחזר להיות פנוי');
    } catch (err) {
      showToast(err.message, true);
      setSyncStatus('error', 'שגיאה בעדכון');
    }
  }

  function toggleDemoMode() {
    if (state.demoMode) {
      state.demoMode = false;
      fetchSheetData();
    } else {
      state.demoMode = true;
      state.items = DEMO_ITEMS.map((x) => ({ ...x }));
      state.event = {
        title: 'יום הולדת 80 לסבתא רחל!',
        subtitle: 'נפגשים כולם לחגוג באהבה, זיכרונות טובים וארוחה משפחתית',
        date: 'יום שבת, 12.12',
        time: '12:30',
        location: 'בית סבתא, תל אביב',
        note: 'בחרו פריט פנוי מהרשימה וסמנו שאתם מביאים אותו, או הוסיפו מנה משלכם!'
      };
      renderAll();
    }
  }

  // --- Event Listeners ---
  function bindEvents() {
    if (new URLSearchParams(window.location.search).get('admin') === '1') {
      $('top-strip').classList.remove('hidden');
    }
    $('btn-refresh').onclick = () => fetchSheetData();
    $('btn-add-item').onclick = openAddItemModal;
    $('btn-empty-add').onclick = openAddItemModal;
    $('btn-open-settings').onclick = openSettingsModal;
    $('btn-banner-setup').onclick = openSettingsModal;
    $('btn-demo-toggle').onclick = toggleDemoMode;
    $('btn-banner-demo').onclick = toggleDemoMode;
    $('btn-empty-demo').onclick = toggleDemoMode;

    $('btn-clear-person').onclick = () => {
      state.filterPerson = '';
      renderAll();
    };

    $('search-input').oninput = (ev) => {
      state.searchQuery = ev.target.value;
      renderItems();
    };

    document.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.filterStatus = btn.dataset.status;
        renderItems();
      };
    });

    // Close buttons & backdrop click
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.onclick = () => closeModal(btn.dataset.close);
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.onclick = (ev) => {
        if (ev.target === backdrop) closeModal(backdrop.id);
      };
    });

    // Auto-sync status dropdown when typing "מי מביא"
    $('item-brought-by').oninput = (ev) => {
      const hasName = ev.target.value.trim().length > 0;
      if (hasName && $('item-status').value === 'פנוי') {
        $('item-status').value = 'תפוס';
      } else if (!hasName && $('item-status').value === 'תפוס') {
        $('item-status').value = 'פנוי';
      }
    };

    // Claim form submit
    $('form-claim').onsubmit = async (ev) => {
      ev.preventDefault();
      const name = $('claim-name').value.trim();
      const notes = $('claim-notes').value.trim();
      if (!name) return;

      localStorage.setItem(STORAGE_NAME_KEY, name);
      const id = state.claimingItemId;

      if (state.demoMode) {
        const target = state.items.find((x) => x.id === id);
        if (target) {
          target.broughtBy = name;
          target.status = 'תפוס';
          target.notes = notes;
        }
        closeModal('modal-claim');
        renderAll();
        showToast(`מעולה ${name}! הפריט נרשם על שמך (דוגמה) 🎉`);
        return;
      }

      try {
        setSyncStatus('', 'שומר בטבלה...');
        await postToScript({ action: 'claim', id, broughtBy: name, notes });
        closeModal('modal-claim');
        setSyncStatus('connected', 'מחובר לגוגל שיטס (קריאה וכתיבה פעילים)');
        renderAll();
        showToast(`תודה ${name}! נשמר בגוגל שיטס 🎉`);
      } catch (err) {
        showToast(err.message, true);
      }
    };

    // Add / Edit Item submit
    $('form-item').onsubmit = async (ev) => {
      ev.preventDefault();
      const payload = {
        category: $('item-category').value,
        item: $('item-name').value.trim(),
        quantity: $('item-quantity').value.trim(),
        broughtBy: $('item-brought-by').value.trim(),
        status: $('item-status').value,
        notes: $('item-notes').value.trim()
      };
      if (!payload.item) return;

      if (state.demoMode) {
        if (state.editingItemId) {
          const idx = state.items.findIndex((x) => x.id === state.editingItemId);
          if (idx !== -1) state.items[idx] = { ...state.items[idx], ...payload };
        } else {
          state.items.push({ id: `demo_${Date.now()}`, ...payload, updatedAt: 'דוגמה' });
        }
        closeModal('modal-item');
        renderAll();
        showToast('נשמר בתצוגת הדוגמה ✓');
        return;
      }

      try {
        setSyncStatus('', 'שומר בטבלה...');
        if (state.editingItemId) {
          await postToScript({ action: 'update', id: state.editingItemId, ...payload });
          showToast('הפריט עודכן בטבלה ✓');
        } else {
          await postToScript({ action: 'add', ...payload });
          showToast('הפריט נוסף לגוגל שיטס 🎉');
        }
        closeModal('modal-item');
        setSyncStatus('connected', 'מחובר לגוגל שיטס (קריאה וכתיבה פעילים)');
        renderAll();
      } catch (err) {
        showToast(err.message, true);
      }
    };

    // Delete item
    $('btn-delete-item').onclick = async () => {
      const id = state.editingItemId;
      if (!id) return;
      if (!confirm('למחוק את הפריט הזה מהרשימה?')) return;

      if (state.demoMode) {
        state.items = state.items.filter((x) => x.id !== id);
        closeModal('modal-item');
        renderAll();
        showToast('הפריט נמחק');
        return;
      }

      try {
        setSyncStatus('', 'מוחק מהטבלה...');
        await postToScript({ action: 'delete', id });
        closeModal('modal-item');
        setSyncStatus('connected', 'מחובר לגוגל שיטס (קריאה וכתיבה פעילים)');
        renderAll();
        showToast('הפריט נמחק מהטבלה');
      } catch (err) {
        showToast(err.message, true);
      }
    };

    // Save Apps Script URL
    $('form-script-url').onsubmit = async (ev) => {
      ev.preventDefault();
      const url = $('input-script-url').value.trim();
      if (url) {
        localStorage.setItem(STORAGE_SCRIPT_KEY, url);
      } else {
        localStorage.removeItem(STORAGE_SCRIPT_KEY);
      }
      await fetchSheetData();
      if (url && state.writeEnabled) {
        showToast('החיבור נשמר! עכשיו כולם יכולים לעדכן ישירות מהאתר 🎉');
      }
    };

    // Save Event Details
    $('form-event-details').onsubmit = async (ev) => {
      ev.preventDefault();
      const details = {
        title: $('edit-event-title').value.trim(),
        subtitle: $('edit-event-subtitle').value.trim(),
        date: $('edit-event-date').value.trim(),
        time: $('edit-event-time').value.trim(),
        location: $('edit-event-location').value.trim(),
        note: $('edit-event-note').value.trim()
      };

      if (!getScriptUrl()) {
        state.event = { ...CFG.DEFAULT_EVENT, ...details };
        renderEventHeader();
        showToast('עודכן זמנית במסך (כדי לשמור בטבלה יש לחבר Apps Script)', true);
        return;
      }

      try {
        await postToScript({ action: 'updateEvent', ...details });
        renderAll();
        closeModal('modal-settings');
        showToast('פרטי האירוע עודכנו בטבלה ✓');
      } catch (err) {
        showToast(err.message, true);
      }
    };
  }

  // Export CSV parser for automated testing in Node if loaded there
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseCsv, mapCsvToItems };
  }

  if (typeof document !== 'undefined') {
    bindEvents();
    fetchSheetData();
  }
})();
