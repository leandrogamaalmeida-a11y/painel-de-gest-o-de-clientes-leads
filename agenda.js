(() => {
  const STORAGE_KEY = 'sk_agenda_appointments_v1';
  const labels = {
    admin: 'Administrador - Vendas',
    admin_pos_vendas: 'Administrador - Pós-vendas',
    vendedor: 'Vendedor',
    projetista: 'Projetista',
    pos_vendas: 'Pós-vendas'
  };
  const priorityLabels = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  let appointments = [];
  let selected = localDay(new Date());
  let month = selected.slice(0, 7);
  let requestId = 0;
  let saving = false;

  const $ = id => document.getElementById(id);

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

  function readLocalAppointments() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocalAppointments(list) {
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
    const priority = ['baixa', 'normal', 'alta', 'urgente'].includes(a.priority) ? a.priority : (a.prioridade || 'normal');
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

  function mergeAndFilterBySector(rows, monthFilter) {
    const sector = currentSector();
    const byId = new Map();
    for (const item of readLocalAppointments()) {
      const norm = normalizeAppointment(item);
      if (norm) byId.set(norm.id, norm);
    }
    for (const item of (Array.isArray(rows) ? rows : [])) {
      const norm = normalizeAppointment(item);
      if (norm) byId.set(norm.id, norm);
    }
    const merged = [...byId.values()];
    writeLocalAppointments(merged);
    return merged
      .filter(a => a.sector === sector)
      .filter(a => !monthFilter || a.day.startsWith(monthFilter))
      .sort((a, b) => (a.day + ' ' + a.time).localeCompare(b.day + ' ' + b.time));
  }

  async function fetchMonthAppointments(monthFilter) {
    const sb = window.sbClient;
    if (sb) {
      const { data, error } = await sb.from('appointments').select('*');
      if (error) throw error;
      return mergeAndFilterBySector(data || [], monthFilter);
    }
    if (typeof window.api === 'function') {
      const data = await window.api('GET', '', undefined, '/api/appointments?month=' + encodeURIComponent(monthFilter));
      return mergeAndFilterBySector(Array.isArray(data) ? data : [], monthFilter);
    }
    return mergeAndFilterBySector([], monthFilter);
  }

  async function createAppointment(payload) {
    const acc = currentUser();
    const r = currentRole();
    const sec = currentSector();
    const fullRow = {
      id: 'appt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      day: payload.day,
      time: payload.time,
      priority: payload.priority || 'normal',
      body: payload.body,
      sector: sec,
      owner_id: acc?.id || null,
      owner_name: acc?.name || 'Equipe',
      owner_role: r || (sec === 'pos_vendas' ? 'pos_vendas' : 'vendedor'),
      data: {
        sector: sec,
        owner_id: acc?.id || null,
        owner_name: acc?.name || 'Equipe',
        owner_role: r || (sec === 'pos_vendas' ? 'pos_vendas' : 'vendedor')
      }
    };

    const sb = window.sbClient;
    if (sb) {
      let { data, error } = await sb.from('appointments').insert(fullRow).select().maybeSingle();
      if (error) {
        const coreRow = {
          id: fullRow.id,
          day: fullRow.day,
          time: fullRow.time,
          priority: fullRow.priority,
          body: fullRow.body,
          owner_id: fullRow.owner_id,
          owner_name: fullRow.owner_name,
          owner_role: fullRow.owner_role
        };
        const r1 = await sb.from('appointments').insert(coreRow).select().maybeSingle();
        if (!r1.error) {
          data = r1.data;
          error = null;
        } else {
          const minRow = { day: fullRow.day, time: fullRow.time, priority: fullRow.priority, body: fullRow.body };
          const r2 = await sb.from('appointments').insert(minRow).select().maybeSingle();
          if (!r2.error) {
            data = r2.data;
            error = null;
          } else {
            error = r2.error;
          }
        }
      }
      if (error) throw error;
      const saved = normalizeAppointment({ ...fullRow, ...(data || {}), sector: sec, owner_role: fullRow.owner_role }) || fullRow;
      const currentAll = readLocalAppointments().filter(x => x.id !== saved.id);
      writeLocalAppointments([...currentAll, saved]);
      return saved;
    }

    const currentAll = readLocalAppointments().filter(x => x.id !== fullRow.id);
    writeLocalAppointments([...currentAll, fullRow]);
    return fullRow;
  }

  async function updateAppointment(id, payload) {
    const sec = currentSector();
    const patch = {
      day: payload.day,
      time: payload.time,
      priority: payload.priority || 'normal',
      body: payload.body
    };
    const sb = window.sbClient;
    if (sb) {
      const { error } = await sb.from('appointments').update(patch).eq('id', id);
      if (error) throw error;
    }
    const existing = readLocalAppointments().find(x => x.id === id) || { id, sector: sec };
    const updated = normalizeAppointment({ ...existing, ...patch, sector: existing.sector || sec }) || { ...existing, ...patch };
    const nextList = readLocalAppointments().map(x => x.id === id ? updated : x);
    writeLocalAppointments(nextList);
    return updated;
  }

  async function removeAppointment(id) {
    const sb = window.sbClient;
    if (sb) {
      const { error } = await sb.from('appointments').delete().eq('id', id);
      if (error) throw error;
    }
    const nextList = readLocalAppointments().filter(x => String(x.id) !== String(id));
    writeLocalAppointments(nextList);
  }

  function ensureAgendaModal() {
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
                <label>Compromisso<textarea id="appointmentBody" rows="3" maxlength="4000" placeholder="Escreva o compromisso do seu setor…" required></textarea></label>
                <p class="org-muted">Você pode adicionar vários compromissos na mesma data e horário.</p>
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
      empty.textContent = 'Nenhum compromisso nesta data. Organize seu dia no campo abaixo.';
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
          if (!confirm('Excluir este compromisso da agenda do setor?')) return;
          remove.disabled = true;
          try {
            await removeAppointment(entry.id);
            appointments = appointments.filter(a => a.id !== entry.id);
            if ($('appointmentId').value === entry.id) resetEditor();
            renderCalendar();
            renderDay();
          } catch (e) {
            if ($('agendaStatus')) $('agendaStatus').textContent = e.message || 'Erro ao excluir compromisso.';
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
    if (!currentRole()) return;
    ensureAgendaModal();
    updateScopeText();
    const req = ++requestId;
    if ($('agendaStatus')) $('agendaStatus').textContent = 'Carregando compromissos…';
    try {
      const rows = await fetchMonthAppointments(month);
      if (req !== requestId) return;
      appointments = rows;
      if ($('agendaStatus')) $('agendaStatus').textContent = '';
      renderCalendar();
      renderDay();
    } catch (e) {
      if (req !== requestId) return;
      appointments = mergeAndFilterBySector([], month);
      renderCalendar();
      renderDay();
      if ($('agendaStatus')) {
        $('agendaStatus').textContent = 'Salvo localmente (Supabase: ' + (e.message || 'verifique a tabela appointments') + ').';
      }
    }
  }

  function bindEvents() {
    ensureAgendaModal();
    if ($('agendaStatus') && !$('agendaRefreshBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'agendaRefreshBtn';
      btn.textContent = 'Atualizar';
      btn.onclick = () => syncAgenda();
      $('agendaStatus').after(btn);
    }

    if ($('agendaOpen')) {
      $('agendaOpen').onclick = () => {
        if (!currentRole()) return;
        setMonth(month);
        resetEditor();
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
        if (saving || !currentRole()) return;
        saving = true;
        $('appointmentSave').disabled = true;
        if ($('agendaStatus')) $('agendaStatus').textContent = 'Salvando compromisso…';

        const id = $('appointmentId').value;
        const payload = {
          day: $('appointmentDay').value,
          time: $('appointmentTime').value,
          priority: $('appointmentPriority').value,
          body: $('appointmentBody').value.trim()
        };

        try {
          if (!payload.day || !payload.time || !payload.body) {
            throw new Error('Preencha data, horário e descrição do compromisso.');
          }
          const saved = id ? await updateAppointment(id, payload) : await createAppointment(payload);
          selected = payload.day;
          setMonth(selected.slice(0, 7));
          resetEditor();
          await syncAgenda();
          if (saved && $('agendaStatus')) $('agendaStatus').textContent = 'Compromisso salvo na agenda do setor.';
        } catch (e) {
          if ($('agendaStatus')) $('agendaStatus').textContent = e.message || 'Erro ao salvar compromisso.';
        } finally {
          saving = false;
          $('appointmentSave').disabled = false;
        }
      };
    }
  }

  function onRoleChange() {
    appointments = [];
    selected = localDay(new Date());
    month = selected.slice(0, 7);
    resetEditor();
    updateScopeText();
    if ($('agendaDialog')?.open) {
      if (!currentRole()) $('agendaDialog').close();
      else syncAgenda();
    } else if (currentRole()) {
      syncAgenda().catch(() => {});
    }
  }

  window.addEventListener('account-role-change', onRoleChange);
  window.addEventListener('chat-role-change', onRoleChange);
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    if (currentRole()) syncAgenda().catch(() => {});
  });
  setInterval(() => {
    if (currentRole() && $('agendaDialog')?.open && !document.hidden && !saving) {
      syncAgenda().catch(() => {});
    }
  }, 30000);

  window.agendaModule = {
    sync: syncAgenda,
    getSector: currentSector,
    getAppointments: visibleAppointments
  };
})();
