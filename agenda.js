(() => {
  const STORAGE_KEY = 'sk_agenda_appointments_v1';
  const labels = {
    admin: 'Administrador - Vendas',
    admin_pos_vendas: 'Administrador - Pós-vendas',
    vendedor: 'Vendedor',
    projetista: 'Projetista',
    pos_vendas: 'Pós-vendas'
  };
  const priorityLabels = {
    baixa: 'Baixa',
    normal: 'Normal',
    alta: 'Alta',
    urgente: 'Urgente'
  };
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  let appointments = [];
  let selected = localDay(new Date());
  let month = selected.slice(0, 7);
  let requestId = 0;
  let saving = false;
  let lastCloudError = '';

  const $ = id => document.getElementById(id);

  function generateUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }


  function localDay(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function normRole(r) {
    const cleaned = String(r || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    if (!cleaned) return '';
    if (cleaned.includes('pos') && cleaned.includes('admin')) return 'admin_pos_vendas';
    if (cleaned.includes('pos')) return 'pos_vendas';
    if (cleaned.includes('admin') || cleaned === 'administracao') return 'admin';
    if (cleaned.includes('projet') || cleaned.includes('design')) return 'projetista';
    if (cleaned.includes('vend') || cleaned === 'seller') return 'vendedor';
    return cleaned;
  }

  function currentRole() {
    return normRole((typeof role !== 'undefined' && role) || window.role || window.currentAccount?.role || '');
  }

  function currentUser() {
    return (typeof currentAccount !== 'undefined' && currentAccount) || window.currentAccount || null;
  }

  function currentSector() {
    const r = currentRole();
    return ['pos_vendas', 'admin_pos_vendas'].includes(r) ? 'pos_vendas' : 'vendas';
  }

  function inferAppointmentSector(a) {
    if (a && (a.sector === 'pos_vendas' || a.sector === 'vendas')) return a.sector;
    const r = normRole(a?.owner_role || a?.role || '');
    return ['pos_vendas', 'admin_pos_vendas'].includes(r) ? 'pos_vendas' : 'vendas';
  }

  function readLocalCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocalCache(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    } catch (_) {}
  }

  function normalizeAppointment(raw) {
    if (!raw) return null;
    const extra = (raw.data && typeof raw.data === 'object') ? raw.data : {};
    const a = { ...extra, ...raw };
    const id = String(a.id || '');
    const day = String(a.day || a.data_compromisso || a.date || '').slice(0, 10);
    const time = String(a.time || a.horario || '09:00').slice(0, 5);
    const priority = ['baixa', 'normal', 'alta', 'urgente'].includes(a.priority)
      ? a.priority
      : (['baixa', 'normal', 'alta', 'urgente'].includes(a.prioridade) ? a.prioridade : 'normal');
    const body = String(a.body || a.descricao || a.titulo || '').trim();
    if (!id || !day || !body) return null;
    const ownerRole = normRole(a.owner_role || '');
    const sector = inferAppointmentSector({ ...a, owner_role: ownerRole });
    return {
      id,
      day,
      time,
      priority,
      body,
      sector,
      owner_id: a.owner_id || '',
      owner_name: a.owner_name || 'Equipe',
      owner_role: ownerRole || (sector === 'pos_vendas' ? 'pos_vendas' : 'vendedor')
    };
  }

  function getSupabaseClient() {
    if (window.sbClient) return window.sbClient;
    if (window.supabase?.createClient && typeof SUPABASE_URL !== 'undefined' && typeof SUPABASE_ANON_KEY !== 'undefined') {
      window.sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      return window.sbClient;
    }
    return null;
  }

  async function waitForSupabaseSession(maxWaitMs = 2500) {
    const sb = getSupabaseClient();
    if (!sb?.auth) return null;
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      try {
        const { data } = await sb.auth.getSession();
        if (data?.session) return data.session;
      } catch (_) {}
      await new Promise(r => setTimeout(r, 200));
    }
    return null;
  }

  async function fetchCloudAppointments() {
    const sb = getSupabaseClient();
    if (!sb) throw new Error('Cliente Supabase não encontrado.');
    const { data, error } = await sb.from('appointments').select('*');
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  }

  function buildAppointmentsForCurrentSector(remoteRows, includeLocalFallback = false) {
    const sector = currentSector();
    const byId = new Map();

    if (includeLocalFallback) {
      for (const item of readLocalCache()) {
        const norm = normalizeAppointment(item);
        if (norm) byId.set(norm.id, norm);
      }
    }

    if (Array.isArray(remoteRows)) {
      for (const item of remoteRows) {
        const norm = normalizeAppointment(item);
        if (norm) byId.set(norm.id, norm);
      }
      writeLocalCache([...byId.values()]);
    }

    return [...byId.values()]
      .filter(a => a.sector === sector)
      .sort((a, b) => (a.day + ' ' + a.time).localeCompare(b.day + ' ' + b.time));
  }

  async function saveAppointmentToCloud(record, mode = 'insert') {
    const sb = getSupabaseClient();
    if (!sb) throw new Error('Supabase não inicializado.');

    const fullRow = {
      id: record.id,
      day: record.day,
      time: record.time,
      priority: record.priority,
      body: record.body,
      sector: record.sector,
      owner_id: record.owner_id || null,
      owner_name: record.owner_name || 'Equipe',
      owner_role: record.owner_role
    };

    if (mode === 'update') {
      const { error } = await sb.from('appointments').update({
        day: record.day,
        time: record.time,
        priority: record.priority,
        body: record.body
      }).eq('id', record.id);
      if (error) throw error;
      return;
    }

    if (mode === 'delete') {
      const { error } = await sb.from('appointments').delete().eq('id', record.id);
      if (error) throw error;
      return;
    }

    // Tenta inserir com o registro completo; se alguma coluna opcional não existir na tabela, tenta variações compatíveis
    const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(record.id || ''))
      ? String(record.id)
      : generateUuid();
    record.id = validId;
    fullRow.id = validId;

    let res = await sb.from('appointments').insert(fullRow).select().maybeSingle();
    if (res.error) {
      const freshUuid = generateUuid();
      record.id = freshUuid;
      const coreRow = {
        id: freshUuid,
        day: record.day,
        time: record.time,
        priority: record.priority,
        body: record.body,
        owner_id: record.owner_id || null,
        owner_name: record.owner_name || 'Equipe',
        owner_role: record.owner_role
      };
      const r1 = await sb.from('appointments').insert(coreRow).select().maybeSingle();
      if (!r1.error) {
        res = r1;
      } else {
        const minRow = {
          id: freshUuid,
          day: record.day,
          time: record.time,
          priority: record.priority,
          body: record.body
        };
        const r2 = await sb.from('appointments').insert(minRow).select().maybeSingle();
        if (!r2.error) {
          res = r2;
        } else {
          throw new Error(r2.error.message || res.error.message || 'Erro ao salvar no Supabase.');
        }
      }
    }

    if (res.data?.id && String(res.data.id) !== String(record.id)) {
      record.id = String(res.data.id);
    }
  }

  function ensureAgendaTrigger() {
    if ($('agendaOpen')) return;
    const nav = document.querySelector('.organization-nav') || document.body;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'agendaOpen';
    btn.innerHTML = '<i class="fa-solid fa-calendar-days"></i> Agenda';
    btn.style.cssText = 'position:fixed;top:12px;left:16px;z-index:66;background:#f59e0b;color:#0f172a;font-weight:700;border:none;border-radius:10px;padding:8px 15px;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);';
    nav.append(btn);
  }

  function ensureAgendaModal() {
    ensureAgendaTrigger();
    if ($('agendaDialog')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <dialog id="agendaDialog" class="organization-dialog no-print" aria-labelledby="agendaTitle">
        <header class="org-header">
          <div>
            <span class="org-eyebrow">ORGANIZAÇÃO DA EQUIPE</span>
            <h2 id="agendaTitle">Agenda de compromissos</h2>
          </div>
          <button type="button" data-close="agendaDialog" aria-label="Fechar agenda">Fechar ×</button>
        </header>
        <div class="org-content">
          <p id="agendaScope" class="org-muted"></p>
          <div class="calendar-toolbar">
            <button type="button" id="monthPrevious" aria-label="Mês anterior">‹</button>
            <label>Mês<select id="agendaMonth"></select></label>
            <label>Ano<input type="number" id="agendaYear" min="1900" max="9999"></label>
            <button type="button" id="monthNext" aria-label="Próximo mês">›</button>
            <button type="button" id="agendaToday">Hoje</button>
            <label id="agendaOwnerLabel">Membro<select id="agendaOwner"><option value="">Toda a equipe do setor</option></select></label>
          </div>
          <p id="agendaStatus" role="status" aria-live="polite"></p>
          <div class="agenda-layout">
            <section>
              <div class="agenda-calendar-box">
                <div class="calendar-week" aria-hidden="true"><span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span></div>
                <div id="calendarDays" class="calendar-grid" aria-label="Dias do mês"></div>
                <p class="priority-legend"><span class="priority-baixa">Baixa</span><span class="priority-normal">Normal</span><span class="priority-alta">Alta</span><span class="priority-urgente">Urgente</span></p>
              </div>
            </section>
            <section class="agenda-day">
              <h3 id="selectedDate"></h3>
              <div id="dayAppointments"></div>
              <form id="appointmentForm" class="org-form">
                <h3 id="appointmentFormTitle">Novo compromisso</h3>
                <input id="appointmentId" type="hidden">
                <div class="org-fields">
                  <label>Data<input type="date" id="appointmentDay" required></label>
                  <label>Horário<input type="time" id="appointmentTime" value="09:00" required></label>
                </div>
                <label>Importância
                  <select id="appointmentPriority">
                    <option value="baixa">Verde · Baixa</option>
                    <option value="normal" selected>Azul · Normal</option>
                    <option value="alta">Âmbar · Alta</option>
                    <option value="urgente">Vermelho · Urgente</option>
                  </select>
                </label>
                <label>Compromisso<textarea id="appointmentBody" rows="3" maxlength="4000" placeholder="Escreva o compromisso…" required></textarea></label>
                <p class="org-muted">Os compromissos ficam salvos na nuvem para todos do seu setor acompanharem em qualquer navegador.</p>
                <div class="org-fields">
                  <button class="org-primary" type="submit" id="appointmentSave">Adicionar compromisso</button>
                  <button type="button" id="appointmentCancel" hidden>Cancelar edição</button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </dialog>
    `;
    document.body.append(wrap);
    if ($('agendaMonth') && !$('agendaMonth').options.length) {
      months.forEach((name, idx) => $('agendaMonth').add(new Option(name, String(idx + 1).padStart(2, '0'))));
    }
    $('agendaDialog')?.querySelector('[data-close="agendaDialog"]')?.addEventListener('click', () => $('agendaDialog')?.close());
  }

  function populateSectorOwnerFilter() {
    const sel = $('agendaOwner');
    if (!sel) return;
    const prev = sel.value;
    const sec = currentSector();
    const list = Array.isArray(window._cachedProfiles) && window._cachedProfiles.length
      ? window._cachedProfiles
      : (typeof window.getLoadedUsers === 'function' ? window.getLoadedUsers() : []);
    const sectorMembers = (list || []).filter(u => {
      const r = normRole(u.role);
      const uSec = ['pos_vendas', 'admin_pos_vendas'].includes(r) ? 'pos_vendas' : 'vendas';
      return uSec === sec && u.active !== false;
    });
    sel.replaceChildren(new Option('Toda a equipe do setor', ''));
    for (const u of sectorMembers) {
      const r = normRole(u.role);
      sel.add(new Option(`${u.name} · ${labels[r] || r}`, u.id));
    }
    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
    else sel.value = '';
  }

  function updateScopeText() {
    const sec = currentSector();
    if ($('agendaScope')) {
      $('agendaScope').textContent = sec === 'pos_vendas'
        ? 'Agenda do Pós-Vendas: visível apenas para membros do Pós-Vendas (Administrador - Pós-vendas e Pós-vendas).'
        : 'Agenda de Vendas: visível apenas para membros de Vendas (Administrador - Vendas, Vendedor e Projetista).';
    }
    populateSectorOwnerFilter();
  }

  function setMonth(value) {
    month = value;
    if ($('agendaMonth')) $('agendaMonth').value = value.slice(5, 7);
    if ($('agendaYear')) $('agendaYear').value = value.slice(0, 4);
  }

  function resetEditor() {
    if ($('appointmentId')) $('appointmentId').value = '';
    if ($('appointmentFormTitle')) $('appointmentFormTitle').textContent = 'Novo compromisso';
    if ($('appointmentBody')) $('appointmentBody').value = '';
    if ($('appointmentDay')) $('appointmentDay').value = selected;
    if ($('appointmentPriority')) $('appointmentPriority').value = 'normal';
    if ($('appointmentSave')) $('appointmentSave').textContent = 'Adicionar compromisso';
    if ($('appointmentCancel')) $('appointmentCancel').hidden = true;
  }

  function visibleAppointments() {
    const sec = currentSector();
    const owner = $('agendaOwner')?.value || '';
    return appointments.filter(a => a.sector === sec && (!owner || String(a.owner_id) === String(owner)));
  }

  function renderCalendar() {
    const container = $('calendarDays');
    if (!container) return;
    container.replaceChildren();
    const [year, monthNumber] = month.split('-').map(Number);
    const offset = new Date(year, monthNumber - 1, 1).getDay();
    const count = new Date(year, monthNumber, 0).getDate();
    for (let i = 0; i < offset; i++) {
      const blank = document.createElement('span');
      blank.className = 'calendar-blank';
      container.append(blank);
    }
    const visible = visibleAppointments();
    for (let day = 1; day <= count; day++) {
      const date = month + '-' + String(day).padStart(2, '0');
      const entries = visible.filter(a => a.day === date);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'calendar-cell';
      button.classList.toggle('selected', date === selected);
      button.classList.toggle('today', date === localDay(new Date()));
      button.setAttribute('aria-pressed', String(date === selected));
      button.setAttribute('aria-label', `${day} de ${months[monthNumber - 1]} de ${year}, ${entries.length} compromisso(s)`);
      const number = document.createElement('strong');
      number.textContent = day;
      button.append(number);
      for (const entry of entries.slice(0, 2)) {
        const marker = document.createElement('span');
        marker.className = 'calendar-marker priority-' + entry.priority;
        marker.textContent = entry.time + ' ' + entry.body;
        button.append(marker);
      }
      if (entries.length > 2) {
        const more = document.createElement('small');
        more.textContent = `+${entries.length - 2} compromissos`;
        button.append(more);
      }
      button.onclick = () => {
        selected = date;
        resetEditor();
        renderCalendar();
        renderDay();
      };
      container.append(button);
    }
  }

  function renderDay() {
    if ($('selectedDate')) {
      $('selectedDate').textContent = new Date(selected + 'T12:00:00').toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
    const container = $('dayAppointments');
    if (!container) return;
    container.replaceChildren();
    const entries = visibleAppointments().filter(a => a.day === selected);
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'org-empty';
      empty.textContent = 'Nenhum compromisso nesta data. Adicione um compromisso abaixo.';
      container.append(empty);
      return;
    }
    for (const entry of entries) {
      const card = document.createElement('article');
      card.className = 'appointment-card priority-' + entry.priority;
      const heading = document.createElement('strong');
      heading.textContent = `${entry.time} · ${priorityLabels[entry.priority] || entry.priority}`;
      const content = document.createElement('p');
      content.className = 'appointment-text';
      content.textContent = entry.body;
      const author = document.createElement('small');
      author.textContent = `${entry.owner_name || 'Equipe'}${labels[entry.owner_role] ? ' · ' + labels[entry.owner_role] : ''}`;
      card.append(heading, content, author);

      if (currentRole()) {
        const actions = document.createElement('div');
        actions.className = 'appointment-actions';
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.textContent = 'Editar';
        edit.onclick = () => {
          $('appointmentId').value = entry.id;
          $('appointmentDay').value = entry.day;
          $('appointmentTime').value = entry.time;
          $('appointmentPriority').value = entry.priority;
          $('appointmentBody').value = entry.body;
          $('appointmentFormTitle').textContent = 'Editar compromisso';
          $('appointmentSave').textContent = 'Salvar alterações';
          $('appointmentCancel').hidden = false;
          $('appointmentBody').focus();
        };
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Excluir';
        remove.onclick = async () => {
          if (!confirm('Excluir este compromisso da agenda?')) return;
          remove.disabled = true;
          try {
            await saveAppointmentToCloud(entry, 'delete');
            const remaining = readLocalCache().filter(a => String(a.id) !== String(entry.id));
            writeLocalCache(remaining);
            appointments = appointments.filter(a => String(a.id) !== String(entry.id));
            if ($('appointmentId').value === entry.id) resetEditor();
            renderCalendar();
            renderDay();
            if ($('agendaStatus')) $('agendaStatus').textContent = 'Compromisso excluído.';
          } catch (e) {
            if ($('agendaStatus')) $('agendaStatus').textContent = 'Erro ao excluir na nuvem: ' + (e.message || 'verifique permissões');
            remove.disabled = false;
          }
        };
        actions.append(edit, remove);
        card.append(actions);
      }
      container.append(card);
    }
  }

  async function syncAgenda() {
    ensureAgendaModal();
    updateScopeText();
    const req = ++requestId;

    await waitForSupabaseSession(2000);
    if (req !== requestId) return;

    if ($('agendaStatus')) $('agendaStatus').textContent = 'Sincronizando compromissos da nuvem…';

    try {
      const remote = await fetchCloudAppointments();
      if (req !== requestId) return;
      lastCloudError = '';
      appointments = buildAppointmentsForCurrentSector(remote, false);
      renderCalendar();
      renderDay();
      if ($('agendaStatus')) $('agendaStatus').textContent = '';
    } catch (e) {
      if (req !== requestId) return;
      lastCloudError = e?.message || 'Erro ao ler tabela appointments';
      appointments = buildAppointmentsForCurrentSector(null, true);
      renderCalendar();
      renderDay();
      if ($('agendaStatus')) {
        $('agendaStatus').textContent = 'Aviso de nuvem: ' + lastCloudError + ' (exibindo cache local deste navegador).';
      }
    }
  }

  function bindEvents() {
    ensureAgendaModal();
    if ($('agendaStatus') && !$('agendaRefreshBtn')) {
      const nextSibling = $('agendaStatus').nextElementSibling;
      const alreadyHasRefresh = nextSibling && nextSibling.tagName === 'BUTTON' && /atualizar/i.test(nextSibling.textContent || '');
      if (!alreadyHasRefresh) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'agendaRefreshBtn';
        btn.textContent = 'Atualizar';
        btn.onclick = () => syncAgenda();
        $('agendaStatus').after(btn);
      }
    }

    if ($('agendaOpen')) {
      $('agendaOpen').onclick = () => {
        ensureAgendaModal();
        bindEvents();
        setMonth(month);
        if (!$('appointmentDay')?.value) resetEditor();
        updateScopeText();
        $('agendaDialog')?.showModal();
        syncAgenda();
      };
    }

    if ($('monthPrevious')) {
      $('monthPrevious').onclick = () => {
        const d = new Date(month + '-01T12:00:00');
        d.setMonth(d.getMonth() - 1);
        if (d.getFullYear() < 1900) return;
        setMonth(localDay(d).slice(0, 7));
        selected = month + '-01';
        resetEditor();
        syncAgenda();
      };
    }

    if ($('monthNext')) {
      $('monthNext').onclick = () => {
        const d = new Date(month + '-01T12:00:00');
        d.setMonth(d.getMonth() + 1);
        if (d.getFullYear() > 9999) return;
        setMonth(localDay(d).slice(0, 7));
        selected = month + '-01';
        resetEditor();
        syncAgenda();
      };
    }

    const onMonthYearChange = () => {
      const y = Number($('agendaYear')?.value);
      const m = $('agendaMonth')?.value;
      if (!Number.isInteger(y) || y < 1900 || y > 9999 || !m) {
        if ($('agendaStatus')) $('agendaStatus').textContent = 'Informe um ano de 1900 a 9999.';
        return;
      }
      setMonth(String(y).padStart(4, '0') + '-' + m);
      selected = month + '-01';
      resetEditor();
      syncAgenda();
    };
    if ($('agendaYear')) $('agendaYear').onchange = onMonthYearChange;
    if ($('agendaMonth')) $('agendaMonth').onchange = onMonthYearChange;

    if ($('agendaToday')) {
      $('agendaToday').onclick = () => {
        selected = localDay(new Date());
        setMonth(selected.slice(0, 7));
        resetEditor();
        syncAgenda();
      };
    }

    if ($('agendaOwner')) {
      $('agendaOwner').onchange = () => {
        renderCalendar();
        renderDay();
      };
    }

    if ($('appointmentCancel')) {
      $('appointmentCancel').onclick = resetEditor;
    }

    if ($('appointmentForm')) {
      $('appointmentForm').onsubmit = async event => {
        event.preventDefault();
        if (saving) return;
        saving = true;
        if ($('appointmentSave')) $('appointmentSave').disabled = true;
        if ($('agendaStatus')) $('agendaStatus').textContent = 'Salvando na nuvem…';

        const existingId = $('appointmentId')?.value || '';
        const day = $('appointmentDay')?.value || selected;
        const time = $('appointmentTime')?.value || '09:00';
        const priority = $('appointmentPriority')?.value || 'normal';
        const body = ($('appointmentBody')?.value || '').trim();

        if (!day || !time || !body) {
          if ($('agendaStatus')) $('agendaStatus').textContent = 'Preencha data, horário e descrição do compromisso.';
          saving = false;
          if ($('appointmentSave')) $('appointmentSave').disabled = false;
          return;
        }

        const acc = currentUser();
        const r = currentRole();
        const sec = currentSector();
        const record = {
          id: existingId || generateUuid(),
          day,
          time,
          priority,
          body,
          sector: sec,
          owner_id: acc?.id || '',
          owner_name: acc?.name || 'Equipe',
          owner_role: r || (sec === 'pos_vendas' ? 'pos_vendas' : 'vendedor')
        };

        try {
          await saveAppointmentToCloud(record, existingId ? 'update' : 'insert');
          const allStored = readLocalCache().filter(x => String(x.id) !== String(record.id));
          allStored.push(record);
          writeLocalCache(allStored);

          selected = day;
          setMonth(day.slice(0, 7));
          resetEditor();
          await syncAgenda();
          if ($('agendaStatus')) $('agendaStatus').textContent = 'Compromisso salvo na nuvem.';
        } catch (e) {
          if ($('agendaStatus')) {
            $('agendaStatus').textContent = 'Não foi possível salvar na nuvem: ' + (e.message || 'verifique a tabela appointments e as políticas RLS no Supabase') + '.';
          }
        } finally {
          saving = false;
          if ($('appointmentSave')) $('appointmentSave').disabled = false;
        }
      };
    }
  }

  function onRoleChange() {
    selected = localDay(new Date());
    month = selected.slice(0, 7);
    resetEditor();
    updateScopeText();
    syncAgenda().catch(() => {});
  }

  window.addEventListener('account-role-change', onRoleChange);
  window.addEventListener('chat-role-change', onRoleChange);
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    const sb = getSupabaseClient();
    if (sb?.auth?.onAuthStateChange) {
      sb.auth.onAuthStateChange((_event, session) => {
        if (session) syncAgenda().catch(() => {});
      });
    }
    syncAgenda().catch(() => {});
  });

  window.agendaModule = {
    sync: syncAgenda,
    getSector: currentSector,
    getAppointments: visibleAppointments
  };
})();
