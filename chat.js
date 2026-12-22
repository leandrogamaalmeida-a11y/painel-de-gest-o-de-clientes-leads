(() => {
  const MSG_STORE_KEY = 'sk_chat_messages_v1';
  const READ_STORE_KEY = 'sk_chat_read_ids_v1';
  const DELIVERED_STORE_KEY = 'sk_chat_delivered_ids_v1';
  const BROADCAST_BUS_NAME = 'sk_chat_tab_bus_v1';
  const SESSION_ID = 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);

  const BUTTERFLY_SVG = `<svg class="sk-butterfly" viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 10.6C10.5 7.4 6.8 5.2 4.1 6.3c-2.1.8-2.6 3.5-1.1 5.3.9 1.1 2.3 1.4 3.6 1.2-1.8.8-2.9 2.6-2.3 4.5.6 1.8 2.6 2.5 4.4 1.6 1.6-.8 2.8-2.8 3.2-5.4.4 2.6 1.6 4.6 3.2 5.4 1.8.9 3.8.2 4.4-1.6.6-1.9-.5-3.7-2.3-4.5 1.3.2 2.7-.1 3.6-1.2 1.5-1.8 1-4.5-1.1-5.3-2.7-1.1-6.4 1.1-7.9 4.3z"/></svg>`;

  const CHAT_BUBBLE_SVG = `<svg class="sk-chat-ref-icon" viewBox="0 0 64 64" width="22" height="22" aria-hidden="true"><rect x="14" y="14" width="30" height="24" rx="6" fill="#f59e0b" opacity="0.55"/><path d="M10 16a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H22l-8 7v-7h-4a8 8 0 0 1-8-8V16z" fill="none" stroke="#0f172a" stroke-width="5.5" stroke-linejoin="round"/><path d="M26 28h18a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8h-3v6l-7-6H26a8 8 0 0 1-8-8V36a8 8 0 0 1 8-8z" fill="#f59e0b" fill-opacity="0.35" stroke="#0f172a" stroke-width="5.5" stroke-linejoin="round"/></svg>`;

  const EMOJIS = ['😀', '😂', '😍', '👍', '👏', '🙏', '🔥', '✅', '🎉', '❤️', '🚀', '🤝'];

  let cachedMessages = [];
  let readIds = new Set();
  let deliveredIds = new Set();
  let notifiedIds = new Set();
  let activeChannel = 'general';
  let isUpdatingDom = false;
  let lastBannerText = '';
  let broadcastChannel = null;
  let postgresChannel = null;
  let boundSupabaseRef = null;
  let isBroadcastReady = false;
  let pendingBroadcastQueue = [];
  let tabBus = null;

  const $ = id => document.getElementById(id);

  function getSupabase() {
    if (window.sbClient && typeof window.sbClient.from === 'function') return window.sbClient;
    for (const key of ['supabaseClient', 'sb', 'client', 'db', '_supabase']) {
      const candidate = window[key];
      if (candidate && typeof candidate.from === 'function') return candidate;
    }
    return null;
  }

  function currentUserObj() {
    return (typeof currentAccount !== 'undefined' && currentAccount) || window.currentAccount || null;
  }

  function isAppUnlocked() {
    const home = $('homeScreen');
    if (home && !home.classList.contains('hidden')) return false;
    const login = $('loginOverlay');
    if (login && !login.classList.contains('hidden')) return false;
    return Boolean(currentUserObj());
  }

  function currentUserId() {
    const u = currentUserObj();
    return String(u?.id || u?.user_id || u?.email || u?.name || 'eu').trim();
  }

  function currentUserAliases() {
    const u = currentUserObj();
    if (!u) return ['eu'];
    return [u.id, u.user_id, u.email, u.name]
      .filter(Boolean)
      .map(v => String(v).trim().toLowerCase());
  }

  function currentUserName() {
    const u = currentUserObj();
    return String(u?.name || u?.email || 'Você').trim();
  }

  function getAvailableUsers() {
    const list = Array.isArray(window._cachedProfiles) && window._cachedProfiles.length
      ? window._cachedProfiles
      : (typeof window.getLoadedUsers === 'function' ? window.getLoadedUsers() : []);
    const meAliases = new Set(currentUserAliases());
    return (Array.isArray(list) ? list : []).filter(u => {
      if (!u || u.active === false) return false;
      const aliases = [u.id, u.user_id, u.email, u.name].filter(Boolean).map(v => String(v).trim().toLowerCase());
      return !aliases.some(a => meAliases.has(a));
    });
  }

  function getUserAliases(u) {
    return [u.id, u.user_id, u.email, u.name].filter(Boolean).map(v => String(v).trim().toLowerCase());
  }

  function countUnreadForChannel(channelKey, userObj = null) {
    let count = 0;
    const isGen = channelKey === 'general';
    const userAliases = userObj ? new Set(getUserAliases(userObj)) : null;
    for (const m of cachedMessages) {
      if (!m || !isIncomingMessage(m) || getMessageStatus(m) === 'read') continue;
      const mChan = String(m.channel || (m.recipient_id ? m.recipient_id : 'general')).trim();
      const mSender = String(m.sender_id || '').trim().toLowerCase();
      const mSenderName = String(m.sender_name || '').trim().toLowerCase();
      if (isGen) {
        if (mChan === 'general' || !m.recipient_id) count++;
      } else if (userAliases) {
        if ((userAliases.has(mSender) || (mSenderName && userAliases.has(mSenderName))) && m.recipient_id) count++;
      }
    }
    return count;
  }

  function formatUserOptionLabel(u) {
    const uid = String(u.id || u.email || u.name || '');
    const uname = String(u.name || u.email || uid);
    const role = String(u.role || u.funcao || u.cargo || u.setor || u.department || u.perfil || '').trim();
    const base = role ? `${uname} — ${role}` : uname;
    const unread = countUnreadForChannel(uid, u);
    return unread > 0 ? `${base} 🔴 (${unread})` : base;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) ?? fallback) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  const IDB_DB_NAME = 'sk_chat_idb_v1';
  const IDB_STORE_NAME = 'kv';
  let idbPromise = null;

  function openChatIdb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(IDB_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
            db.createObjectStore(IDB_STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  function idbGet(key) {
    return openChatIdb().then(db => new Promise(resolve => {
      if (!db) return resolve(undefined);
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      } catch (_) {
        resolve(undefined);
      }
    }));
  }

  function idbSet(key, val) {
    return openChatIdb().then(db => new Promise(resolve => {
      if (!db) return resolve(false);
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.put(val, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    }));
  }

  function initSets() {
    const rList = loadJson(READ_STORE_KEY, []);
    const dList = loadJson(DELIVERED_STORE_KEY, []);
    readIds = new Set(Array.isArray(rList) ? rList.map(String) : []);
    deliveredIds = new Set(Array.isArray(dList) ? dList.map(String) : []);
    const mList = loadJson(MSG_STORE_KEY, []);
    if (Array.isArray(mList) && mList.length) cachedMessages = mList;
    for (const m of cachedMessages) {
      if (m && m.id) notifiedIds.add(String(m.id));
    }
  }

  function persistSets() {
    const rArr = [...readIds];
    const dArr = [...deliveredIds];
    saveJson(READ_STORE_KEY, rArr);
    saveJson(DELIVERED_STORE_KEY, dArr);
    saveJson(MSG_STORE_KEY, cachedMessages);
    idbSet(READ_STORE_KEY, rArr);
    idbSet(DELIVERED_STORE_KEY, dArr);
    idbSet(MSG_STORE_KEY, cachedMessages);
  }

  async function hydrateFromIdb() {
    try {
      const [idbMsgs, idbRead, idbDel] = await Promise.all([
        idbGet(MSG_STORE_KEY),
        idbGet(READ_STORE_KEY),
        idbGet(DELIVERED_STORE_KEY)
      ]);
      let changed = false;
      if (Array.isArray(idbRead)) {
        for (const id of idbRead) readIds.add(String(id));
      }
      if (Array.isArray(idbDel)) {
        for (const id of idbDel) deliveredIds.add(String(id));
      }
      if (Array.isArray(idbMsgs) && idbMsgs.length) {
        const map = new Map(cachedMessages.map(m => [String(m?.id ?? ''), m]));
        for (const m of idbMsgs) {
          if (!m || typeof m !== 'object') continue;
          const id = String(m.id ?? '');
          if (!id) continue;
          if (!map.has(id)) {
            map.set(id, m);
            changed = true;
          }
        }
        if (changed) {
          cachedMessages = [...map.values()].sort((a, b) => {
            const ta = Date.parse(a?.created_at || '') || 0;
            const tb = Date.parse(b?.created_at || '') || 0;
            if (ta && tb && ta !== tb) return ta - tb;
            return String(a?.id || '').localeCompare(String(b?.id || ''));
          });
          saveJson(MSG_STORE_KEY, cachedMessages);
          renderAll();
        }
      }
    } catch (_) {}
  }

  function requestBrowserNotificationPermission() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

  function showInAppAlert(sender, text) {
    if (!isAppUnlocked()) return;
    const alertEl = $('skChatAlertBanner');
    if (!alertEl) return;
    const msg = `Nova mensagem de ${sender}: ${text}`;
    if (lastBannerText === msg && alertEl.style.display !== 'none') return;
    lastBannerText = msg;
    alertEl.textContent = msg;
    alertEl.style.display = 'block';
    clearTimeout(alertEl._hideTimer);
    alertEl._hideTimer = setTimeout(() => {
      alertEl.style.display = 'none';
      lastBannerText = '';
    }, 5000);
  }

  function triggerDesktopNotification(msg) {
    if (!msg) return;
    const id = String(msg.id ?? '');
    if (id && notifiedIds.has(id)) return;
    if (id) notifiedIds.add(id);

    const sender = msg.sender_name || msg.from_name || msg.user_name || 'Equipe';
    const text = String(msg.text || msg.body || msg.message || 'Você recebeu uma mensagem no chat.');
    showInAppAlert(sender, text);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        const n = new Notification(`Styllo Kaza • ${sender}`, { body: text });
        n.onclick = () => {
          window.focus();
          if (!isChatOpen()) openChatSurface();
        };
      } catch (_) {}
    }
  }

  function collectExternalMessages() {
    const extra = [];
    const globals = [window.messages, window.chatMessages, window.state?.messages, window.state?.chatMessages];
    for (const g of globals) {
      if (Array.isArray(g)) extra.push(...g);
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k === MSG_STORE_KEY) continue;
        if (/chat.*msg|msg.*chat|messages|mensagens/i.test(k)) {
          const parsed = loadJson(k, null);
          if (Array.isArray(parsed)) extra.push(...parsed);
        }
      }
    } catch (_) {}
    return extra;
  }

  function isChatOpen() {
    const fallbackWin = $('skChatFallbackWindow');
    if (fallbackWin && fallbackWin.style.display !== 'none') return true;
    const dlg = $('chatDialog') || document.querySelector('[id*="chat"][role="dialog"], [class*="chat-drawer"].open, [class*="chat-panel"].open, .chat-open');
    if (dlg && (dlg.open || (dlg.offsetParent !== null && window.getComputedStyle(dlg).display !== 'none'))) return true;
    return Boolean(document.body.classList.contains('chat-open') || document.body.dataset.chatOpen === 'true');
  }

  function getMessageStatus(msg) {
    const id = String(msg?.id ?? '');
    if (msg?.read === true || msg?.lido === true || msg?.status === 'read' || (id && readIds.has(id))) return 'read';
    if (msg?.delivered === true || msg?.entregue === true || msg?.status === 'delivered' || (id && deliveredIds.has(id))) return 'delivered';
    return 'sent';
  }

  function butterflyCountForStatus(status) {
    if (status === 'read') return 3;
    if (status === 'delivered') return 2;
    return 1;
  }

  function renderButterfliesHtml(status) {
    const count = butterflyCountForStatus(status);
    const cls = status === 'read' ? 'is-read' : (status === 'delivered' ? 'is-delivered' : 'is-sent');
    const title = status === 'read' ? 'Lido (3)' : (status === 'delivered' ? 'Entregue (2)' : 'Enviado (1)');
    return `<span class="sk-butterfly-group ${cls}" title="${title}" aria-label="${title}">${BUTTERFLY_SVG.repeat(count)}</span>`;
  }

  function injectStyles() {
    if ($('skChatButterfliesStyle')) return;
    const style = document.createElement('style');
    style.id = 'skChatButterfliesStyle';
    style.textContent = `
      .sk-butterfly-group { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; vertical-align: middle; }
      .sk-butterfly { width: 13px; height: 13px; flex: 0 0 auto; }
      .sk-butterfly-group.is-sent .sk-butterfly { color: #94a3b8; }
      .sk-butterfly-group.is-delivered .sk-butterfly { color: #cbd5e1; }
      .sk-butterfly-group.is-read .sk-butterfly { color: #f59e0b; }
      .sk-chat-unread-badge {
        position: absolute; top: -7px; right: -8px; min-width: 18px; height: 18px; padding: 0 5px;
        border-radius: 999px; background: #ef4444; color: #ffffff; font-size: 11px; font-weight: 700;
        line-height: 18px; text-align: center; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35); pointer-events: none; z-index: 5;
      }
      .sk-channel-unread-dot {
        width: 10px; height: 10px; border-radius: 999px; background: #ef4444; flex: 0 0 auto;
        box-shadow: 0 0 6px rgba(239, 68, 68, 0.8); display: none;
      }
      .sk-chat-ref-icon { width: 22px; height: 22px; flex: 0 0 auto; vertical-align: middle; }
      .sk-chat-icon-slot { display: inline-flex; align-items: center; justify-content: center; }
      #skChatBubbleTrigger {
        position: fixed; right: 20px; bottom: 20px; z-index: 70; background: #f59e0b; color: #0f172a;
        border: none; border-radius: 999px; padding: 10px 16px; font-weight: 700; font-size: 14px;
        cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.35);
      }
      #skChatAlertBanner {
        position: fixed; right: 20px; bottom: 72px; z-index: 80; display: none;
        background: #1e293b; color: #f8fafc; border-left: 4px solid #ef4444; border-radius: 10px;
        padding: 10px 14px; font-size: 12px; font-weight: 600; max-width: 340px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
      }
      #skChatFallbackWindow {
        position: fixed; right: 20px; bottom: 74px; width: 360px; max-width: calc(100vw - 32px);
        background: #0f172a; color: #f8fafc; border: 1px solid #334155; border-radius: 14px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45); z-index: 75; display: none; flex-direction: column; overflow: hidden;
      }
      #skChatFallbackHeader {
        background: #1e293b; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between;
        border-bottom: 1px solid #334155; font-weight: 700; font-size: 14px; color: #f59e0b;
      }
      #skChatLiveStatus {
        font-size: 10px; font-weight: 600; color: #94a3b8; margin-left: 8px;
      }
      #skChatFallbackClose {
        background: transparent; border: none; color: #cbd5e1; font-size: 18px; cursor: pointer; line-height: 1;
      }
      #skChatChannelBar {
        background: #172033; padding: 8px 10px; border-bottom: 1px solid #334155; display: flex; gap: 8px; align-items: center;
      }
      #skChatChannelSelect {
        flex: 1; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 8px; padding: 6px 8px; font-size: 12px;
      }
      #skChatFallbackBody {
        padding: 12px; max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; font-size: 13px;
      }
      .sk-chat-msg-row {
        background: #1e293b; border-radius: 10px; padding: 8px 10px; border: 1px solid #334155;
      }
      .sk-chat-msg-row.is-out {
        background: #27272a; border-color: #f59e0b;
      }
      .sk-chat-msg-actions {
        display: inline-flex; gap: 6px; margin-left: 8px;
      }
      .sk-chat-msg-btn {
        background: transparent; border: 1px solid #475569; color: #cbd5e1; border-radius: 6px;
        padding: 1px 6px; font-size: 10px; cursor: pointer;
      }
      .sk-chat-msg-btn:hover {
        border-color: #f59e0b; color: #f59e0b;
      }
      .sk-chat-msg-meta {
        font-size: 11px; color: #94a3b8; margin-top: 4px; display: flex; align-items: center; justify-content: space-between;
      }
      #skChatEmojiBar {
        display: flex; flex-wrap: wrap; gap: 4px; padding: 6px 10px; background: #172033; border-top: 1px solid #334155;
      }
      .sk-chat-emoji-btn {
        background: transparent; border: none; font-size: 16px; cursor: pointer; padding: 2px 4px; border-radius: 6px; line-height: 1.2;
      }
      .sk-chat-emoji-btn:hover { background: #334155; }
      #skChatFallbackForm {
        display: flex; gap: 6px; padding: 10px; border-top: 1px solid #334155; background: #1e293b;
      }
      #skChatFallbackInput {
        flex: 1; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 8px; padding: 7px 10px; font-size: 13px;
      }
      #skChatFallbackSend {
        background: #f59e0b; color: #0f172a; border: none; border-radius: 8px; padding: 7px 12px; font-weight: 700; cursor: pointer; font-size: 13px;
      }
    `;
    document.head.appendChild(style);
  }

  function updateLiveStatusLabel() {
    const el = $('skChatLiveStatus');
    if (!el) return;
    const sb = getSupabase();
    if (isBroadcastReady) {
      el.textContent = '• Ao vivo';
      el.style.color = '#22c55e';
    } else if (sb) {
      el.textContent = '• Sincronizando';
      el.style.color = '#f59e0b';
    } else {
      el.textContent = '• Local';
      el.style.color = '#94a3b8';
    }
  }

  function populateChannelSelect() {
    const sel = $('skChatChannelSelect');
    if (!sel) return;
    const prev = activeChannel;
    const genUnread = countUnreadForChannel('general');
    sel.replaceChildren(new Option(genUnread > 0 ? `Chat Geral 🔴 (${genUnread})` : 'Chat Geral', 'general'));

    let anyOtherUnread = genUnread > 0 && activeChannel !== 'general';
    for (const u of getAvailableUsers()) {
      const uid = String(u.id || u.email || u.name);
      const uUnread = countUnreadForChannel(uid, u);
      if (uUnread > 0 && uid !== activeChannel) anyOtherUnread = true;
      sel.add(new Option(formatUserOptionLabel(u), uid));
    }

    if ([...sel.options].some(o => o.value === prev)) {
      sel.value = prev;
    } else {
      activeChannel = 'general';
      sel.value = 'general';
    }

    const dot = $('skChatChannelDot');
    if (dot) dot.style.display = anyOtherUnread ? 'inline-block' : 'none';
  }

  function messageMatchesChannel(msg) {
    const channel = String(msg.channel || (msg.recipient_id ? msg.recipient_id : 'general')).trim();
    if (activeChannel === 'general') {
      return channel === 'general' || !msg.recipient_id;
    }
    const meAliases = new Set(currentUserAliases());
    const sender = String(msg.sender_id || '').trim().toLowerCase();
    const recipient = String(msg.recipient_id || channel || '').trim().toLowerCase();
    const target = activeChannel.trim().toLowerCase();
    return (meAliases.has(sender) && recipient === target) || (sender === target && (!recipient || meAliases.has(recipient) || recipient === target));
  }

  function flushBroadcastQueue() {
    if (!broadcastChannel || !isBroadcastReady || !pendingBroadcastQueue.length) return;
    while (pendingBroadcastQueue.length) {
      const item = pendingBroadcastQueue.shift();
      try {
        broadcastChannel.send(item);
      } catch (_) {}
    }
  }

  function emitBroadcast(event, payload) {
    const enriched = payload && typeof payload === 'object' ? { ...payload, _sessionId: SESSION_ID } : payload;
    const packet = { type: 'broadcast', event, payload: enriched };
    if (tabBus) {
      try { tabBus.postMessage(packet); } catch (_) {}
    }
    if (broadcastChannel && isBroadcastReady) {
      try { broadcastChannel.send(packet); } catch (_) {}
    } else {
      pendingBroadcastQueue.push(packet);
    }
  }

  function sendMessageToCloud(newMsg) {
    emitBroadcast('chat_msg', newMsg);

    const sb = getSupabase();
    if (!sb) return;

    const fullPayload = {
      id: newMsg.id,
      body: newMsg.body,
      sender_id: newMsg.sender_id,
      sender_name: newMsg.sender_name,
      recipient_id: newMsg.recipient_id,
      channel: newMsg.channel,
      status: 'sent'
    };

    sb.from('messages').insert(fullPayload).select().then(({ data, error }) => {
      if (error) {
        console.warn('[skChat] insert messages falhou:', error.message || error);
      }
      if (!error) {
        const savedRow = Array.isArray(data) && data[0] ? data[0] : null;
        if (savedRow?.id && String(savedRow.id) !== String(newMsg.id)) {
          newMsg.server_id = savedRow.id;
        }
        newMsg.delivered = true;
        newMsg.status = 'delivered';
        persistSets();
        renderFallbackMessages();
        renderAll();
        return;
      }

      sb.from('messages').insert({
        body: newMsg.body,
        sender_id: newMsg.sender_id,
        sender_name: newMsg.sender_name,
        status: 'sent'
      }).select().then(({ data: d2, error: err2 }) => {
        if (!err2) {
          const savedRow = Array.isArray(d2) && d2[0] ? d2[0] : null;
          if (savedRow?.id) newMsg.server_id = savedRow.id;
          newMsg.delivered = true;
          newMsg.status = 'delivered';
          persistSets();
          renderFallbackMessages();
          renderAll();
        }
      }, () => {});
    }, () => {});
  }

  function ensureFallbackWindow() {
    if (document.body && !$('skChatAlertBanner')) {
      const banner = document.createElement('div');
      banner.id = 'skChatAlertBanner';
      document.body.appendChild(banner);
    }
    if ($('skChatFallbackWindow') || !document.body) return;
    const win = document.createElement('div');
    win.id = 'skChatFallbackWindow';
    win.innerHTML = `
      <div id="skChatFallbackHeader">
        <span>Chat da Equipe<span id="skChatLiveStatus"></span></span>
        <button type="button" id="skChatFallbackClose" aria-label="Fechar chat">×</button>
      </div>
      <div id="skChatChannelBar">
        <select id="skChatChannelSelect" aria-label="Selecionar conversa"></select>
        <span id="skChatChannelDot" class="sk-channel-unread-dot" title="Nova mensagem em outra conversa"></span>
      </div>
      <div id="skChatFallbackBody"></div>
      <div id="skChatEmojiBar" aria-label="Emojis">
        ${EMOJIS.map(em => `<button type="button" class="sk-chat-emoji-btn" data-emoji="${em}">${em}</button>`).join('')}
      </div>
      <form id="skChatFallbackForm">
        <input type="text" id="skChatFallbackInput" placeholder="Digite uma mensagem..." autocomplete="off" required>
        <button type="submit" id="skChatFallbackSend">Enviar</button>
      </form>
    `;
    document.body.appendChild(win);
    populateChannelSelect();
    updateLiveStatusLabel();

    $('skChatChannelSelect')?.addEventListener('change', e => {
      activeChannel = e.target.value || 'general';
      markVisibleIncomingAsRead();
      renderFallbackMessages();
      renderAll();
    });

    $('skChatEmojiBar')?.addEventListener('click', e => {
      const btn = e.target.closest('.sk-chat-emoji-btn');
      if (!btn) return;
      const emoji = btn.getAttribute('data-emoji') || '';
      const input = $('skChatFallbackInput');
      if (input && emoji) {
        input.value = (input.value || '') + emoji;
        input.focus();
      }
    });

    $('skChatFallbackClose')?.addEventListener('click', () => {
      win.style.display = 'none';
      document.body.classList.remove('chat-open');
    });

    $('skChatFallbackForm')?.addEventListener('submit', e => {
      e.preventDefault();
      requestBrowserNotificationPermission();
      const input = $('skChatFallbackInput');
      const text = (input?.value || '').trim();
      if (!text) return;
      const meId = currentUserId();
      const meName = currentUserName();
      const newMsg = {
        id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        text,
        body: text,
        sender_id: meId,
        sender_name: meName,
        recipient_id: activeChannel === 'general' ? null : activeChannel,
        channel: activeChannel,
        isSelf: true,
        status: 'sent',
        created_at: new Date().toISOString()
      };
      notifiedIds.add(newMsg.id);
      cachedMessages.push(newMsg);
      persistSets();
      if (input) input.value = '';
      renderFallbackMessages();
      renderAll();
      sendMessageToCloud(newMsg);
      window.dispatchEvent(new CustomEvent('chat-message-sent', { detail: newMsg }));
    });

    $('skChatFallbackBody')?.addEventListener('click', e => {
      const editBtn = e.target.closest('.sk-msg-edit-btn');
      if (editBtn) {
        const msgId = editBtn.getAttribute('data-id');
        const target = cachedMessages.find(m => String(m.id) === String(msgId) || String(m.server_id || '') === String(msgId));
        if (!target) return;
        const currentTxt = target.text || target.body || '';
        const updated = prompt('Editar mensagem:', currentTxt);
        if (updated !== null && updated.trim()) {
          target.text = updated.trim();
          target.body = updated.trim();
          target.edited = true;
          persistSets();
          renderFallbackMessages();
          renderAll();
          const sb = getSupabase();
          const dbId = target.server_id || target.id;
          if (sb) sb.from('messages').update({ body: target.body }).eq('id', dbId).then(() => {}, () => {});
          emitBroadcast('chat_edit', target);
        }
        return;
      }

      const delBtn = e.target.closest('.sk-msg-del-btn');
      if (delBtn) {
        const msgId = delBtn.getAttribute('data-id');
        if (!msgId || !confirm('Excluir esta mensagem?')) return;
        const target = cachedMessages.find(m => String(m.id) === String(msgId) || String(m.server_id || '') === String(msgId));
        const dbId = target?.server_id || msgId;
        cachedMessages = cachedMessages.filter(m => String(m.id) !== String(msgId) && String(m.server_id || '') !== String(msgId));
        persistSets();
        renderFallbackMessages();
        renderAll();
        const sb = getSupabase();
        if (sb) sb.from('messages').delete().eq('id', dbId).then(() => {}, () => {});
        emitBroadcast('chat_delete', { id: msgId, server_id: dbId });
      }
    });
  }

  function renderFallbackMessages() {
    const bodyEl = $('skChatFallbackBody');
    if (!bodyEl) return;
    populateChannelSelect();
    updateLiveStatusLabel();
    const list = cachedMessages.filter(messageMatchesChannel);
    if (!list.length) {
      bodyEl.innerHTML = `<div style="color:#94a3b8;text-align:center;padding:12px;">${activeChannel === 'general' ? 'Nenhuma mensagem no chat geral ainda.' : 'Nenhuma mensagem nesta conversa ainda.'}</div>`;
      return;
    }
    bodyEl.innerHTML = list.map(m => {
      const out = !isIncomingMessage(m);
      const st = getMessageStatus(m);
      const author = out ? (m.sender_name || 'Você') : (m.sender_name || 'Equipe');
      const txt = m.text || m.body || m.message || '';
      const editedTag = m.edited ? ' <span style="font-size:10px;color:#94a3b8;">(editada)</span>' : '';
      const controls = out
        ? `<span class="sk-chat-msg-actions"><button type="button" class="sk-chat-msg-btn sk-msg-edit-btn" data-id="${String(m.id || '')}">Editar</button><button type="button" class="sk-chat-msg-btn sk-msg-del-btn" data-id="${String(m.id || '')}">Excluir</button></span>`
        : '';
      return `
        <div class="sk-chat-msg-row ${out ? 'is-out' : ''}" data-message-id="${String(m.id || '')}" data-outgoing="${out ? 'true' : 'false'}" data-status="${st}">
          <div><strong>${author}:</strong> ${txt}${editedTag}${controls}</div>
          <div class="sk-chat-msg-meta">
            <span>${st === 'read' ? 'Lido' : (st === 'delivered' ? 'Entregue' : 'Enviado')}</span>
            ${out ? renderButterfliesHtml(st) : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function openChatSurface() {
    requestBrowserNotificationPermission();
    const dlg = $('chatDialog') || document.querySelector('[id*="chat"][role="dialog"], [class*="chat-drawer"].open, [class*="chat-panel"].open, .chat-open');
    if (dlg) {
      if (typeof dlg.showModal === 'function' && !dlg.open) {
        try { dlg.showModal(); } catch (_) {}
      }
      dlg.classList.add('open');
      if (window.getComputedStyle(dlg).display === 'none') dlg.style.display = 'block';
      document.body.classList.add('chat-open');
      window.dispatchEvent(new CustomEvent('chat-opened'));
      return;
    }

    ensureFallbackWindow();
    const win = $('skChatFallbackWindow');
    if (win) {
      const willOpen = win.style.display === 'none' || !win.style.display;
      win.style.display = willOpen ? 'flex' : 'none';
      document.body.classList.toggle('chat-open', willOpen);
      if (willOpen) {
        markVisibleIncomingAsRead();
        renderFallbackMessages();
        window.dispatchEvent(new CustomEvent('chat-opened'));
      }
    }
  }

  function findExistingChatTrigger() {
    const direct = $('chatOpen') || $('openChat') || document.querySelector('[data-open="chatDialog"], [data-open="chat"], [data-open*="chat" i], [id*="chatOpen" i], [id*="openChat" i], .chat-trigger, .chat-btn, .chat-bubble, .chat-fab');
    if (direct) return direct;
    const candidates = document.querySelectorAll('button, [role="button"], a');
    for (const el of candidates) {
      if (el.id === 'agendaOpen' || el.id === 'skChatBubbleTrigger' || el.closest('#agendaDialog, #skChatFallbackWindow')) continue;
      const label = `${el.textContent || ''} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`.toLowerCase();
      if (label.includes('chat')) return el;
    }
    return null;
  }

  function ensureChatTrigger() {
    const unlocked = isAppUnlocked();
    const existing = findExistingChatTrigger();
    if (existing) {
      existing.style.display = unlocked ? '' : 'none';
      if (!existing.dataset.skChatBound) {
        existing.dataset.skChatBound = '1';
        existing.addEventListener('click', () => {
          setTimeout(() => {
            if (!isChatOpen()) openChatSurface();
            markVisibleIncomingAsRead();
            renderAll();
          }, 50);
        });
      }
      return existing;
    }
    let created = $('skChatBubbleTrigger');
    if (!created && document.body) {
      created = document.createElement('button');
      created.type = 'button';
      created.id = 'skChatBubbleTrigger';
      created.setAttribute('aria-label', 'Abrir chat');
      created.innerHTML = `<span class="sk-chat-icon-slot">${CHAT_BUBBLE_SVG}</span><span>Chat</span>`;
      created.addEventListener('click', () => {
        openChatSurface();
        setTimeout(() => {
          markVisibleIncomingAsRead();
          renderAll();
        }, 50);
      });
      document.body.appendChild(created);
    }
    return created;
  }

  function isIncomingMessage(msg) {
    if (msg?._sessionId && msg._sessionId !== SESSION_ID) return true;
    const meAliases = new Set(currentUserAliases());
    const senderId = String(msg?.sender_id ?? msg?.from_id ?? msg?.user_id ?? msg?.owner_id ?? '').trim().toLowerCase();
    const senderName = String(msg?.sender_name ?? msg?.from_name ?? msg?.user_name ?? msg?.author ?? '').trim().toLowerCase();
    if (msg?.isSelf === true || msg?.fromSelf === true) return false;
    if (senderId && meAliases.has(senderId)) return false;
    if (senderName && meAliases.has(senderName)) return false;
    return true;
  }

  function countUnreadIncoming() {
    const external = collectExternalMessages();
    const all = [...cachedMessages, ...external];
    const seen = new Set();
    let count = 0;
    for (const m of all) {
      if (!m || typeof m !== 'object') continue;
      const key = String(m.id ?? m.message_id ?? `${m.sender_id || ''}_${m.created_at || ''}_${m.body || m.text || ''}`);
      if (seen.has(key)) continue;
      seen.add(key);
      if (isIncomingMessage(m) && getMessageStatus(m) !== 'read') {
        count++;
      }
    }
    return count;
  }

  function markVisibleIncomingAsRead() {
    if (!isChatOpen()) return;
    let changed = false;
    const sb = getSupabase();
    for (const m of cachedMessages) {
      if (!isIncomingMessage(m) || !messageMatchesChannel(m)) continue;
      const id = String(m.id ?? '');
      if (!id) continue;
      if (!deliveredIds.has(id)) { deliveredIds.add(id); m.delivered = true; changed = true; }
      if (!readIds.has(id)) {
        readIds.add(id); m.read = true; m.status = 'read'; changed = true;
        if (sb) sb.from('messages').update({ read: true, status: 'read' }).eq('id', m.server_id || m.id).then(() => {}, () => {});
      }
    }
    if (changed) {
      persistSets();
      renderFallbackMessages();
    }
  }

  function markIncomingAsDelivered() {
    let changed = false;
    const sb = getSupabase();
    for (const m of cachedMessages) {
      if (!isIncomingMessage(m)) continue;
      const id = String(m.id ?? '');
      if (!id) continue;
      if (!deliveredIds.has(id)) {
        deliveredIds.add(id); m.delivered = true;
        if (getMessageStatus(m) === 'sent') m.status = 'delivered';
        changed = true;
        if (sb) sb.from('messages').update({ delivered: true }).eq('id', m.server_id || m.id).then(() => {}, () => {});
      }
    }
    if (changed) persistSets();
  }

  function renderMessageButterflies() {
    const byId = new Map(cachedMessages.map(m => [String(m.id ?? ''), m]));
    const msgEls = document.querySelectorAll('[data-message-id], [data-msg-id], .chat-message, .message-item, .message');
    msgEls.forEach(el => {
      if (el.closest('#skChatBubbleTrigger, #skChatFallbackWindow, [id*="chatOpen" i], .chat-trigger, .chat-btn')) return;
      const id = el.getAttribute('data-message-id') || el.getAttribute('data-msg-id') || '';
      const msg = id ? byId.get(String(id)) : null;
      const isOutgoing = el.classList.contains('outgoing') || el.classList.contains('sent') || el.classList.contains('self') || el.dataset.outgoing === 'true' || (msg && !isIncomingMessage(msg));
      if (!isOutgoing) return;
      const status = msg ? getMessageStatus(msg) : (el.dataset.status || 'sent');
      const nextHtml = renderButterfliesHtml(status);
      const target = el.querySelector('.message-meta, .msg-meta, .message-status, .msg-status, .timestamp, time') || el;
      const holder = target.querySelector('.sk-butterfly-group');
      if (!holder) {
        const wrap = document.createElement('span');
        wrap.innerHTML = nextHtml;
        if (wrap.firstElementChild) target.appendChild(wrap.firstElementChild);
      } else if (holder.outerHTML !== nextHtml) {
        const wrap = document.createElement('span');
        wrap.innerHTML = nextHtml;
        if (wrap.firstElementChild) holder.replaceWith(wrap.firstElementChild);
      }
    });
  }

  function renderChatNotificationBadge() {
    const btn = ensureChatTrigger();
    if (!btn) return;
    if (window.getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
    let slot = btn.querySelector('.sk-chat-icon-slot');
    if (!slot) {
      slot = document.createElement('span');
      slot.className = 'sk-chat-icon-slot';
      const existingIcon = btn.querySelector('svg, i');
      if (existingIcon) existingIcon.replaceWith(slot);
      else btn.prepend(slot);
    }
    if (slot.innerHTML !== CHAT_BUBBLE_SVG) slot.innerHTML = CHAT_BUBBLE_SVG;

    const unread = countUnreadIncoming();
    let badge = btn.querySelector('.sk-chat-unread-badge');
    const badgeText = unread > 99 ? '99+' : String(unread);
    if (unread > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'sk-chat-unread-badge';
        badge.textContent = badgeText;
        btn.appendChild(badge);
      } else if (badge.textContent !== badgeText) {
        badge.textContent = badgeText;
      }
    } else if (badge) {
      badge.remove();
    }
  }

  function renderAll() {
    if (isUpdatingDom) return;
    isUpdatingDom = true;
    try {
      const unlocked = isAppUnlocked();
      const trigger = $('skChatBubbleTrigger') || findExistingChatTrigger();
      const win = $('skChatFallbackWindow');
      const banner = $('skChatAlertBanner');
      if (!unlocked) {
        if (trigger) trigger.style.display = 'none';
        if (win) win.style.display = 'none';
        if (banner) banner.style.display = 'none';
        document.body.classList.remove('chat-open');
        return;
      }
      if (trigger) trigger.style.display = '';
      renderMessageButterflies();
      renderChatNotificationBadge();
      updateLiveStatusLabel();
      if (isChatOpen()) renderFallbackMessages();
    } finally {
      isUpdatingDom = false;
    }
  }

  function ingestMessages(list, fromRealtime = false) {
    if (!Array.isArray(list)) return;
    const map = new Map(cachedMessages.map(m => [String(m.id ?? ''), m]));
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const id = String(raw.id ?? raw.message_id ?? '');
      if (!id) continue;
      const prev = map.get(id) || {};
      const merged = {
        ...prev,
        ...raw,
        id,
        channel: raw.channel || prev.channel || (raw.recipient_id ? String(raw.recipient_id) : 'general')
      };
      if (merged.read === true || merged.lido === true || merged.status === 'read') {
        readIds.add(id); deliveredIds.add(id);
      } else if (merged.delivered === true || merged.entregue === true || merged.status === 'delivered') {
        deliveredIds.add(id);
      }
      const isNew = !map.has(id);
      map.set(id, merged);
      if ((isNew || fromRealtime) && isIncomingMessage(merged) && getMessageStatus(merged) !== 'read') {
        triggerDesktopNotification(merged);
      }
    }
    cachedMessages = [...map.values()].sort((a, b) => {
      const ta = Date.parse(a?.created_at || '') || 0;
      const tb = Date.parse(b?.created_at || '') || 0;
      if (ta && tb && ta !== tb) return ta - tb;
      return String(a?.id || '').localeCompare(String(b?.id || ''));
    });
    markIncomingAsDelivered();
    if (isChatOpen()) markVisibleIncomingAsRead();
    else persistSets();
    renderAll();
  }

  async function syncMessagesFromCloud() {
    const sb = getSupabase();
    if (!sb) return;
    for (const table of ['messages', 'chat_messages']) {
      try {
        let { data, error } = await sb.from(table).select('*').order('created_at', { ascending: true });
        if (error) {
          const fallback = await sb.from(table).select('*');
          data = fallback.data;
          error = fallback.error;
        }
        if (!error && Array.isArray(data)) {
          ingestMessages(data, false);
          return;
        }
      } catch (_) {}
    }
  }

  function handleIncomingBusPacket(event, payload) {
    if (payload && payload._sessionId && payload._sessionId === SESSION_ID) return;
    if (event === 'chat_msg' && payload) {
      const normalized = { ...payload, isSelf: false, fromSelf: false };
      ingestMessages([normalized], true);
      window.dispatchEvent(new CustomEvent('chat-message-received', { detail: normalized }));
    } else if (event === 'chat_edit' && payload?.id) {
      ingestMessages([payload], false);
    } else if (event === 'chat_delete' && (payload?.id || payload?.server_id)) {
      cachedMessages = cachedMessages.filter(m => String(m.id) !== String(payload.id) && String(m.server_id || '') !== String(payload.server_id || payload.id));
      persistSets();
      renderAll();
    }
  }

  function bindSupabaseChannelsIfReady() {
    const sb = getSupabase();
    if (!sb || typeof sb.channel !== 'function' || boundSupabaseRef === sb) return;
    boundSupabaseRef = sb;

    try {
      broadcastChannel = sb.channel('sk-chat-live-broadcast');
      broadcastChannel
        .on('broadcast', { event: 'chat_msg' }, ({ payload }) => handleIncomingBusPacket('chat_msg', payload))
        .on('broadcast', { event: 'chat_edit' }, ({ payload }) => handleIncomingBusPacket('chat_edit', payload))
        .on('broadcast', { event: 'chat_delete' }, ({ payload }) => handleIncomingBusPacket('chat_delete', payload))
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            isBroadcastReady = true;
            flushBroadcastQueue();
            updateLiveStatusLabel();
          }
        });
    } catch (_) {}

    try {
      postgresChannel = sb.channel('sk-chat-status-watcher')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => {
          if (payload?.eventType === 'DELETE' && payload?.old?.id) {
            cachedMessages = cachedMessages.filter(m => String(m.id) !== String(payload.old.id) && String(m.server_id || '') !== String(payload.old.id));
            persistSets();
            renderAll();
          } else if (payload?.new) {
            ingestMessages([payload.new], true);
          } else {
            syncMessagesFromCloud();
          }
        })
        .subscribe();
    } catch (_) {}
  }

  function hookChatEvents() {
    window.addEventListener('chat-messages-updated', e => {
      if (Array.isArray(e.detail)) ingestMessages(e.detail, true);
      else if (Array.isArray(e.detail?.messages)) ingestMessages(e.detail.messages, true);
      renderAll();
    });
    window.addEventListener('chat-message-received', e => {
      if (e.detail) ingestMessages([e.detail], true);
      renderAll();
    });
    window.addEventListener('chat-opened', () => {
      markVisibleIncomingAsRead();
      renderAll();
    });
    window.addEventListener('account-role-change', () => {
      renderAll();
    });
    window.addEventListener('chat-role-change', () => {
      renderAll();
    });

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        tabBus = new BroadcastChannel(BROADCAST_BUS_NAME);
        tabBus.onmessage = ({ data }) => {
          if (data?.event) handleIncomingBusPacket(data.event, data.payload);
        };
      } catch (_) {}
    }

    bindSupabaseChannelsIfReady();
  }

  function boot() {
    initSets();
    requestBrowserNotificationPermission();
    injectStyles();
    ensureFallbackWindow();
    hookChatEvents();
    renderAll();
    hydrateFromIdb().then(() => syncMessagesFromCloud());
    setInterval(() => {
      bindSupabaseChannelsIfReady();
      if (isChatOpen()) markVisibleIncomingAsRead();
      syncMessagesFromCloud();
      renderAll();
    }, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  window.skChatStatus = { ingest: ingestMessages, sync: syncMessagesFromCloud, markRead: markVisibleIncomingAsRead, refresh: renderAll };
})();
