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
      width: min(360px, calc(100vw - 32px));
      height: 440px;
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
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 700;
      font-size: 13px;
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
    }
    .sk-msg.mine {
      background: #fef3c7;
      border-color: #fcd34d;
      align-self: flex-end;
      max-width: 88%;
    }
    .sk-msg-meta {
      font-size: 10px;
      color: #64748b;
      margin-bottom: 3px;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    #skChatForm {
      display: flex;
      gap: 6px;
      padding: 10px;
      border-top: 1px solid #e2e8f0;
      background: #ffffff;
    }
    #skChatInput {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
    }
    #skChatSend {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      padding: 0 12px;
      font-size: 12px;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);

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
      <div id="skChatMessages"></div>
      <form id="skChatForm">
        <input id="skChatInput" type="text" maxlength="1000" placeholder="Escreva uma mensagem..." required autocomplete="off" />
        <button id="skChatSend" type="submit">Enviar</button>
      </form>
    </section>
  `;
  document.body.appendChild(wrapper);

  const fab = document.getElementById('skChatFab');
  const drawer = document.getElementById('skChatDrawer');
  const closeBtn = document.getElementById('skChatClose');
  const listEl = document.getElementById('skChatMessages');
  const formEl = document.getElementById('skChatForm');
  const inputEl = document.getElementById('skChatInput');

  let channel = null;
  let pollTimer = null;

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function renderMessages(rows) {
    listEl.replaceChildren();
    if (!rows || !rows.length) {
      const empty = document.createElement('p');
      empty.style.cssText = 'color:#64748b;font-size:12px;text-align:center;margin-top:20px;';
      empty.textContent = 'Nenhuma mensagem ainda. Inicie a conversa com a equipe.';
      listEl.appendChild(empty);
      return;
    }
    const myId = window.currentAccount?.id || sbUser?.id || '';
    for (const m of rows) {
      const card = document.createElement('div');
      card.className = 'sk-msg' + (m.sender_id && m.sender_id === myId ? ' mine' : '');
      const meta = document.createElement('div');
      meta.className = 'sk-msg-meta';
      const author = document.createElement('strong');
      author.textContent = m.sender_name || 'Equipe';
      const time = document.createElement('span');
      time.textContent = formatTime(m.created_at);
      meta.append(author, time);

      const text = document.createElement('div');
      text.textContent = m.body || '';
      card.append(meta, text);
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
      .limit(100);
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

  fab.onclick = async () => {
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) {
      await loadMessages();
      startRealtime();
      if (!pollTimer) pollTimer = setInterval(() => { if (drawer.classList.contains('open')) loadMessages(); }, 8000);
      inputEl.focus();
    }
  };

  closeBtn.onclick = () => drawer.classList.remove('open');

  formEl.onsubmit = async (e) => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text || !window.sbClient || !window.role) return;
    inputEl.disabled = true;
    try {
      const payload = {
        sender_id: window.currentAccount?.id || sbUser?.id || null,
        sender_name: window.currentAccount?.name || sbUser?.email || 'Usuário',
        body: text
      };
      const { error } = await window.sbClient.from('messages').insert(payload);
      if (error) throw error;
      inputEl.value = '';
      await loadMessages();
    } catch (err) {
      console.error(err);
    } finally {
      inputEl.disabled = false;
      inputEl.focus();
    }
  };

  window.addEventListener('account-role-change', () => {
    const logged = Boolean(window.role);
    wrapper.hidden = !logged;
    if (!logged) {
      drawer.classList.remove('open');
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    }
  });
})();
