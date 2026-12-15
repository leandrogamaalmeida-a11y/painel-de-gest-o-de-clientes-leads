(() => {
  if (document.getElementById('skChatRoot')) return;

  const style = document.createElement('style');
  style.textContent = `
    #skChatFab {
      position: fixed;
      right: 20px;
      bottom: 72px;
      z-index: 45;
      background: #1e293b;
      color: #fcd34d;
      border: 1px solid #f59e0b;
      border-radius: 999px;
      padding: 10px 16px;
      font-weight: 700;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.25);
      cursor: pointer;
    }
    #skChatFab:hover { background: #0f172a; }
    #skChatDrawer {
      position: fixed;
      right: 20px;
      bottom: 124px;
      width: min(390px, calc(100vw - 24px));
      height: 500px;
      z-index: 50;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 16px;
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.25);
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    #skChatDrawer.open { display: flex; }
    #skChatHeader {
      background: #1e293b;
      color: #ffffff;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 700;
      font-size: 13px;
    }
    #skChatChannelBar {
      background: #f1f5f9;
      padding: 8px 10px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .sk-chat-tabs {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .sk-chat-tab {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .sk-chat-tab.active {
      background: #f59e0b;
      color: #0f172a;
      border-color: #d97706;
    }
    #skChatUserSelect {
      flex: 1;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 600;
      min-width: 0;
    }
    #skChatActiveTitle {
      font-size: 11px;
      color: #475569;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    #skChatMessages {
      flex: 1;
      padding: 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: #f8fafc;
    }
    .sk-msg {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 12px;
      max-width: 88%;
      align-self: flex-start;
      word-break: break-word;
    }
    .sk-msg.mine {
      background: #fef3c7;
      border-color: #fcd34d;
      align-self: flex-end;
    }
    .sk-msg-meta {
      font-size: 10px;
      color: #64748b;
      margin-bottom: 3px;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .sk-msg-footer {
      margin-top: 4px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10px;
      color: #64748b;
    }
    .sk-msg-actions {
      display: inline-flex;
      gap: 6px;
    }
    .sk-msg-action-btn {
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      padding: 0 2px;
      text-decoration: underline;
    }
    .sk-msg-action-btn:hover {
      color: #0f172a;
    }
    .sk-msg-action-btn.delete:hover {
      color: #dc2626;
    }
    .sk-butterfly-status {
      display: inline-flex;
      align-items: center;
      gap: 1px;
      letter-spacing: -2px;
      font-size: 11px;
      line-height: 1;
      user-select: none;
    }
    .sk-butterfly-status.sent {
      opacity: 0.55;
      filter: grayscale(70%);
    }
    .sk-butterfly-status.delivered {
      opacity: 0.85;
      filter: grayscale(20%);
    }
    .sk-butterfly-status.read {
      opacity: 1;
      filter: drop-shadow(0 0 2px rgba(245, 158, 11, 0.85));
    }
    #skEmojiPicker {
      display: none;
      flex-wrap: wrap;
      gap: 4px;
      padding: 8px 10px;
      background: #ffffff;
      border-top: 1px solid #e2e8f0;
      max-height: 110px;
      overflow-y: auto;
    }
    #skEmojiPicker.open { display: flex; }
    .sk-emoji-btn {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      width: 30px;
      height: 30px;
      font-size: 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .sk-emoji-btn:hover {
      background: #fef3c7;
      border-color: #f59e0b;
    }
    #skChatForm {
      display: flex;
      gap: 6px;
      padding: 8px 10px;
      border-top: 1px solid #e2e8f0;
      background: #ffffff;
      align-items: center;
    }
    #skEmojiToggle {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      width: 34px;
      height: 34px;
      font-size: 16px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    #skEmojiToggle:hover { background: #fef3c7; }
    #skChatInput {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
      min-width: 0;
    }
    #skChatSend {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      padding: 0 12px;
      height: 34px;
      font-size: 12px;
      cursor: pointer;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(style);

  const EMOJIS = [
    '😀','😂','😊','😍','😉','😎','🤔','😢',
    '👍','👎','👏','🙏','🤝','💪','🎉','🔥',
    '❤️','💛','✅','⚠️','📌','📅','📐','🛋️',
    '🏠','✨','🚀','💼','📞','💬','⏰','💯'
  ];

  const wrapper = document.createElement('div');
  wrapper.id = 'skChatRoot';
  wrapper.className = 'no-print';
  wrapper.hidden = true;
  wrapper.innerHTML = `
    <button type="button" id="skChatFab" title="Abrir chat interno">
      <i class="fa-regular fa-comments"></i> Chat Equipe
    </button>
    <section id="skChatDrawer" aria-label="Chat interno da equipe">
      <div id="skChatHeader">
        <span><i class="fa-regular fa-comments mr-1 text-amber-400"></i> Chat Interno · Styllo Kaza</span>
        <button type="button" id="skChatClose" aria-label="Fechar chat" style="color:#cbd5e1;font-size:16px;cursor:pointer;">✕</button>
      </div>
      <div id="skChatChannelBar">
        <div class="sk-chat-tabs">
          <button type="button" id="skChatGeneralBtn" class="sk-chat-tab active">🌐 Chat Geral</button>
          <select id="skChatUserSelect" aria-label="Conversar com usuário">
            <option value="">💬 Conversar com usuário...</option>
          </select>
        </div>
        <div id="skChatActiveTitle">
          <span id="skChatChannelName">Canal: Chat Geral (toda a equipe)</span>
          <button type="button" id="skChatRefreshUsers" title="Atualizar lista de usuários" style="font-size:11px;color:#0f172a;cursor:pointer;">↻</button>
        </div>
      </div>
      <div id="skChatMessages"></div>
      <div id="skEmojiPicker" aria-label="Seletor de emojis"></div>
      <form id="skChatForm">
        <button type="button" id="skEmojiToggle" title="Inserir emoji">😊</button>
        <input id="skChatInput" type="text" maxlength="1000" placeholder="Escreva uma mensagem..." required autocomplete="off" />
        <button id="skChatSend" type="submit">Enviar</button>
      </form>
    </section>
  `;
  document.body.appendChild(wrapper);

  const fab = document.getElementById('skChatFab');
  const drawer = document.getElementById('skChatDrawer');
  const closeBtn = document.getElementById('skChatClose');
  const generalBtn = document.getElementById('skChatGeneralBtn');
  const userSelect = document.getElementById('skChatUserSelect');
  const refreshUsersBtn = document.getElementById('skChatRefreshUsers');
  const channelNameEl = document.getElementById('skChatChannelName');
  const listEl = document.getElementById('skChatMessages');
  const emojiPicker = document.getElementById('skEmojiPicker');
  const emojiToggle = document.getElementById('skEmojiToggle');
  const formEl = document.getElementById('skChatForm');
  const inputEl = document.getElementById('skChatInput');

  let channel = null;
  let pollTimer = null;
  let usersList = [];
  let selectedPeerId = ''; // '' = Chat Geral, '<user_id>' = Conversa privada com o usuário
  let supportsRecipientColumn = true;

  const ROLE_LABELS = {
    admin: 'Adm. Vendas',
    admin_pos_vendas: 'Adm. Pós-vendas',
    vendedor: 'Vendedor',
    projetista: 'Projetista',
    pos_vendas: 'Pós-vendas'
  };

  for (const emo of EMOJIS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sk-emoji-btn';
    b.textContent = emo;
    b.onclick = () => {
      const start = inputEl.selectionStart ?? inputEl.value.length;
      const end = inputEl.selectionEnd ?? inputEl.value.length;
      inputEl.value = inputEl.value.slice(0, start) + emo + inputEl.value.slice(end);
      inputEl.focus();
      const pos = start + emo.length;
      inputEl.setSelectionRange(pos, pos);
    };
    emojiPicker.appendChild(b);
  }

  emojiToggle.onclick = () => {
    emojiPicker.classList.toggle('open');
  };

  function getMyId() {
    return window.currentAccount?.id || (typeof sbUser !== 'undefined' && sbUser?.id) || '';
  }

  function getMyName() {
    return window.currentAccount?.name || (typeof sbUser !== 'undefined' && sbUser?.email) || 'Usuário';
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function updateChannelUI() {
    if (!selectedPeerId) {
      generalBtn.classList.add('active');
      userSelect.value = '';
      channelNameEl.textContent = 'Canal: Chat Geral (toda a equipe)';
      inputEl.placeholder = 'Mensagem para toda a equipe...';
    } else {
      generalBtn.classList.remove('active');
      const peer = usersList.find(u => u.id === selectedPeerId);
      const peerName = peer ? peer.name : 'Usuário';
      channelNameEl.textContent = `Conversa privada com: ${peerName}`;
      inputEl.placeholder = `Mensagem privada para ${peerName}...`;
    }
  }

  async function loadChatUsers() {
    if (!window.sbClient || !window.role) return;
    const myId = getMyId();
    let rows = [];
    const { data, error } = await window.sbClient.from('profiles').select('*');
    if (!error && Array.isArray(data)) {
      rows = rows.concat(data);
    }
    const { data: appData, error: appErr } = await window.sbClient.from('app_users').select('*');
    if (!appErr && Array.isArray(appData)) {
      rows = rows.concat(appData);
    }
    const seen = new Set();
    usersList = rows
      .filter(u => {
        if (!u || !u.id || u.id === myId) return false;
        if (u.active === false || u.ativo === false) return false;
        if (seen.has(String(u.id))) return false;
        seen.add(String(u.id));
        return true;
      })
      .map(u => ({
        id: String(u.id),
        name: String(u.name ?? u.nome ?? u.full_name ?? u.email?.split('@')[0] ?? 'Usuário').trim(),
        role: String(u.role ?? u['função'] ?? u.funcao ?? u.cargo ?? '').trim().toLowerCase()
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const prev = selectedPeerId;
    userSelect.replaceChildren();
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = usersList.length
      ? `💬 Conversar com usuário (${usersList.length})...`
      : '💬 Nenhum outro usuário cadastrado';
    userSelect.appendChild(defaultOpt);

    for (const u of usersList) {
      const opt = document.createElement('option');
      opt.value = u.id;
      const rLabel = ROLE_LABELS[u.role] ? ` · ${ROLE_LABELS[u.role]}` : '';
      opt.textContent = `${u.name}${rLabel}`;
      userSelect.appendChild(opt);
    }

    if (prev && usersList.some(u => u.id === prev)) {
      userSelect.value = prev;
    } else if (prev) {
      selectedPeerId = '';
    }
    updateChannelUI();
  }

  const READ_RECEIPTS_KEY = 'sk_chat_read_receipts_v1';
  const EDITED_MSGS_KEY = 'sk_chat_edited_msgs_v1';
  const DELETED_MSGS_KEY = 'sk_chat_deleted_msgs_v1';

  function loadJsonMap(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { return {}; }
  }

  function saveJsonMap(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function markVisibleMessagesRead(visibleRows) {
    const myId = getMyId();
    if (!myId) return false;
    const receipts = loadJsonMap(READ_RECEIPTS_KEY);
    let changed = false;
    for (const m of visibleRows) {
      if (!m.id) continue;
      if (m.sender_id && m.sender_id !== myId) {
        const readers = Array.isArray(receipts[m.id]) ? receipts[m.id] : [];
        if (!readers.includes(myId)) {
          receipts[m.id] = [...readers, myId];
          changed = true;
        }
      }
    }
    if (changed) saveJsonMap(READ_RECEIPTS_KEY, receipts);
    return changed;
  }

  function getButterflyStatus(msg, isMine) {
    if (!isMine) return null;
    const myId = getMyId();
    const receipts = loadJsonMap(READ_RECEIPTS_KEY);
    const readers = Array.isArray(receipts[msg.id]) ? receipts[msg.id].filter(id => id !== myId) : [];

    if (msg.recipient_id) {
      const peerRead = readers.includes(msg.recipient_id);
      if (peerRead) {
        return { cls: 'read', icons: '🦋🦋', label: 'Lida' };
      }
      if (drawer.classList.contains('open')) {
        return { cls: 'delivered', icons: '🦋🦋', label: 'Recebida' };
      }
      return { cls: 'sent', icons: '🦋', label: 'Enviada' };
    }

    if (readers.length > 0) {
      return { cls: 'read', icons: '🦋🦋', label: `Lida por ${readers.length}` };
    }
    if (drawer.classList.contains('open')) {
      return { cls: 'delivered', icons: '🦋🦋', label: 'Recebida' };
    }
    return { cls: 'sent', icons: '🦋', label: 'Enviada' };
  }

  function decodeMessage(row) {
    const rawBody = String(row.body || '');
    let senderId = row.sender_id || '';
    let recipientId = row.recipient_id || null;
    let cleanBody = rawBody;

    // Fallback compatibility when recipient_id column is not yet created in Supabase:
    // encodes direct messages as [[DM:<sender_id>:<recipient_id>]] <text>
    const dmMatch = cleanBody.match(/^\[\[DM:([^:\]]+):([^\]]+)\]\]\s*(.*)$/s);
    if (dmMatch) {
      senderId = senderId || dmMatch[1];
      recipientId = dmMatch[2];
      cleanBody = dmMatch[3];
    }

    const editedMap = loadJsonMap(EDITED_MSGS_KEY);
    const deletedMap = loadJsonMap(DELETED_MSGS_KEY);
    const isDeleted = Boolean(row.id && deletedMap[row.id]);
    const isEdited = Boolean(row.id && editedMap[row.id] && !isDeleted);

    if (isDeleted) {
      cleanBody = 'Mensagem apagada';
    } else if (isEdited) {
      cleanBody = editedMap[row.id];
    }

    return {
      ...row,
      sender_id: senderId,
      recipient_id: recipientId,
      cleanBody,
      isDeleted,
      isEdited
    };
  }

  async function editOwnMessage(msg) {
    if (!msg || !msg.id || msg.isDeleted) return;
    const updatedText = window.prompt('Editar mensagem:', msg.cleanBody || '');
    if (updatedText === null) return;
    const trimmed = updatedText.trim();
    if (!trimmed) return;

    const editedMap = loadJsonMap(EDITED_MSGS_KEY);
    editedMap[msg.id] = trimmed;
    saveJsonMap(EDITED_MSGS_KEY, editedMap);

    if (window.sbClient) {
      try {
        const bodyToStore = msg.recipient_id && !supportsRecipientColumn
          ? `[[DM:${msg.sender_id || getMyId()}:${msg.recipient_id}]] ${trimmed}`
          : trimmed;
        await window.sbClient.from('messages').update({ body: bodyToStore }).eq('id', msg.id);
      } catch (_) {}
    }
    await loadMessages();
  }

  async function deleteOwnMessage(msg) {
    if (!msg || !msg.id) return;
    if (!window.confirm('Excluir esta mensagem?')) return;

    const deletedMap = loadJsonMap(DELETED_MSGS_KEY);
    deletedMap[msg.id] = true;
    saveJsonMap(DELETED_MSGS_KEY, deletedMap);

    if (window.sbClient) {
      try {
        await window.sbClient.from('messages').delete().eq('id', msg.id);
      } catch (_) {}
    }
    await loadMessages();
  }

  function renderMessages(rawRows) {
    listEl.replaceChildren();
    const myId = getMyId();
    const decoded = (rawRows || []).map(decodeMessage);

    const visible = decoded.filter(m => {
      if (!selectedPeerId) {
        return !m.recipient_id;
      }
      return (
        (m.sender_id === myId && m.recipient_id === selectedPeerId) ||
        (m.sender_id === selectedPeerId && m.recipient_id === myId)
      );
    });

    if (drawer.classList.contains('open')) {
      markVisibleMessagesRead(visible);
    }

    if (!visible.length) {
      const empty = document.createElement('p');
      empty.style.cssText = 'color:#64748b;font-size:12px;text-align:center;margin-top:24px;padding:0 12px;';
      empty.textContent = selectedPeerId
        ? 'Nenhuma mensagem nesta conversa privada ainda. Envie um oi!'
        : 'Nenhuma mensagem no Chat Geral ainda. Inicie a conversa com a equipe.';
      listEl.appendChild(empty);
      return;
    }

    for (const m of visible) {
      const isMine = Boolean(m.sender_id && m.sender_id === myId);
      const card = document.createElement('div');
      card.className = 'sk-msg' + (isMine ? ' mine' : '');

      const meta = document.createElement('div');
      meta.className = 'sk-msg-meta';
      const author = document.createElement('strong');
      author.textContent = isMine ? 'Você' : (m.sender_name || 'Equipe');
      const time = document.createElement('span');
      time.textContent = formatTime(m.created_at) + (m.isEdited ? ' · editada' : '');
      meta.append(author, time);

      const text = document.createElement('div');
      text.style.whiteSpace = 'pre-wrap';
      if (m.isDeleted) {
        text.style.fontStyle = 'italic';
        text.style.color = '#64748b';
      }
      text.textContent = m.cleanBody;
      card.append(meta, text);

      if (isMine && !m.isDeleted) {
        const footer = document.createElement('div');
        footer.className = 'sk-msg-footer';

        const actions = document.createElement('div');
        actions.className = 'sk-msg-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'sk-msg-action-btn';
        editBtn.textContent = 'Editar';
        editBtn.onclick = () => editOwnMessage(m);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'sk-msg-action-btn delete';
        delBtn.textContent = 'Excluir';
        delBtn.onclick = () => deleteOwnMessage(m);

        actions.append(editBtn, delBtn);

        const st = getButterflyStatus(m, true);
        const statusSpan = document.createElement('span');
        statusSpan.className = `sk-butterfly-status ${st.cls}`;
        statusSpan.title = st.label;
        statusSpan.setAttribute('aria-label', st.label);
        statusSpan.textContent = st.icons;

        footer.append(actions, statusSpan);
        card.appendChild(footer);
      }

      listEl.appendChild(card);
    }
    listEl.scrollTop = listEl.scrollHeight;
  }

  async function loadMessages() {
    if (!window.sbClient || !window.role) return;
    const { data, error } = await window.sbClient
      .from('messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(200);
    if (!error) renderMessages(data || []);
  }

  function startRealtime() {
    if (!window.sbClient || channel) return;
    if (typeof window.sbClient.channel === 'function') {
      channel = window.sbClient
        .channel('sk-messages-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
          if (drawer.classList.contains('open')) loadMessages();
        })
        .subscribe();
    }
  }

  generalBtn.onclick = async () => {
    selectedPeerId = '';
    updateChannelUI();
    await loadMessages();
  };

  userSelect.onchange = async () => {
    selectedPeerId = userSelect.value || '';
    updateChannelUI();
    await loadMessages();
    inputEl.focus();
  };

  refreshUsersBtn.onclick = async () => {
    await loadChatUsers();
    await loadMessages();
  };

  fab.onclick = async () => {
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) {
      await loadChatUsers();
      await loadMessages();
      startRealtime();
      if (!pollTimer) pollTimer = setInterval(() => { if (drawer.classList.contains('open')) loadMessages(); }, 6000);
      inputEl.focus();
    } else {
      emojiPicker.classList.remove('open');
    }
  };

  closeBtn.onclick = () => {
    drawer.classList.remove('open');
    emojiPicker.classList.remove('open');
  };

  formEl.onsubmit = async (e) => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text || !window.sbClient || !window.role) return;
    inputEl.disabled = true;
    const myId = getMyId();
    const myName = getMyName();

    try {
      if (!selectedPeerId) {
        const { error } = await window.sbClient.from('messages').insert({
          sender_id: myId || null,
          sender_name: myName,
          body: text
        });
        if (error) throw error;
      } else if (supportsRecipientColumn) {
        const { error } = await window.sbClient.from('messages').insert({
          sender_id: myId || null,
          sender_name: myName,
          recipient_id: selectedPeerId,
          body: text
        });
        if (error) {
          // If recipient_id column doesn't exist in Supabase table yet, fallback seamlessly
          supportsRecipientColumn = false;
          const fallback = await window.sbClient.from('messages').insert({
            sender_id: myId || null,
            sender_name: myName,
            body: `[[DM:${myId}:${selectedPeerId}]] ${text}`
          });
          if (fallback.error) throw fallback.error;
        }
      } else {
        const { error } = await window.sbClient.from('messages').insert({
          sender_id: myId || null,
          sender_name: myName,
          body: `[[DM:${myId}:${selectedPeerId}]] ${text}`
        });
        if (error) throw error;
      }

      inputEl.value = '';
      emojiPicker.classList.remove('open');
      await loadMessages();
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
    } finally {
      inputEl.disabled = false;
      inputEl.focus();
    }
  };

  function syncChatVisibility() {
    const logged = Boolean(window.role);
    wrapper.hidden = !logged;
    if (!logged) {
      drawer.classList.remove('open');
      emojiPicker.classList.remove('open');
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    } else {
      loadChatUsers().catch(() => {});
    }
  }

  window.addEventListener('account-role-change', syncChatVisibility);
  window.addEventListener('chat-role-change', syncChatVisibility);
})();
