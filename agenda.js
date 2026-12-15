(() => {
  if (document.getElementById('skAgendaRoot')) return;

  const MONTHS = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const PRIORITY_CONFIG = {
    baixa:   { label: 'Baixa',   badge: '🟢 Baixa',   bg: '#dcfce7', border: '#22c55e', text: '#14532d', dot: '#16a34a' },
    normal:  { label: 'Normal',  badge: '🔵 Normal',  bg: '#dbeafe', border: '#3b82f6', text: '#1e3a8a', dot: '#2563eb' },
    alta:    { label: 'Alta',    badge: '🟡 Alta',    bg: '#fef3c7', border: '#f59e0b', text: '#78350f', dot: '#d97706' },
    urgente: { label: 'Urgente', badge: '🔴 Urgente', bg: '#fee2e2', border: '#ef4444', text: '#7f1d1d', dot: '#dc2626' }
  };

  const style = document.createElement('style');
  style.textContent = `
    #skAgendaBar {
      position: fixed;
      top: 12px;
      left: 12px;
      right: auto;
      z-index: 65;
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(15, 23, 42, 0.94);
      color: #f8fafc;
      border: 1px solid #475569;
      border-radius: 12px;
      padding: 6px 12px;
      font-size: 12px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
    }
    #skAgendaBar[hidden] { display: none !important; }
    #skAgendaOpenBtn {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 12px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    #skAgendaOpenBtn:hover { background: #fbbf24; }
    #skAgendaAccountInfo {
      font-size: 11px;
      color: #cbd5e1;
      max-width: 220px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    #skAgendaLogoutBtn {
      background: #334155;
      color: #f8fafc;
      border: none;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    #skAgendaLogoutBtn:hover { background: #475569; }

    #skAgendaBackdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(2px);
      z-index: 80;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      overflow-y: auto;
    }
    #skAgendaBackdrop.open { display: flex; }

    #skAgendaModal {
      background: #ffffff;
      color: #0f172a;
      width: min(1040px, 100%);
      max-height: 92vh;
      border-radius: 18px;
      border: 1px solid #cbd5e1;
      box-shadow: 0 25px 60px rgba(15, 23, 42, 0.4);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    #skAgendaHeader {
      background: #1e293b;
      color: #ffffff;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    #skAgendaHeader h2 {
      font-size: 16px;
      font-weight: 800;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    #skAgendaHeader small {
      display: block;
      font-size: 11px;
      color: #fcd34d;
      font-weight: 500;
      margin-top: 2px;
    }
    #skAgendaCloseBtn {
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
      border: none;
      border-radius: 8px;
      width: 32px;
      height: 32px;
      font-size: 16px;
      cursor: pointer;
    }
    #skAgendaCloseBtn:hover { background: rgba(255, 255, 255, 0.2); }

    #skAgendaToolbar {
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      padding: 10px 18px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .sk-month-controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .sk-month-controls select,
    .sk-month-controls input {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 5px 8px;
      font-size: 12px;
      font-weight: 600;
      background: #ffffff;
      color: #0f172a;
    }
    .sk-nav-btn {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      border-radius: 8px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .sk-nav-btn:hover { background: #f1f5f9; }
    .sk-today-btn {
      background: #fef3c7;
      border: 1px solid #f59e0b;
      color: #78350f;
      border-radius: 8px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    #skAgendaStatus {
      font-size: 12px;
      font-weight: 600;
      color: #475569;
    }

    #skAgendaBody {
      padding: 16px 18px;
      overflow-y: auto;
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 18px;
    }
    @media (max-width: 820px) {
      #skAgendaBody { grid-template-columns: 1fr; }
    }

    .sk-cal-weekdays {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
      text-align: center;
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      margin-bottom: 6px;
    }
    .sk-cal-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
    }
    .sk-cal-blank {
      min-height: 76px;
      border-radius: 10px;
      background: #f8fafc;
      border: 1px dashed #e2e8f0;
    }
    .sk-cal-day {
      min-height: 76px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      padding: 6px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 3px;
      cursor: pointer;
      transition: all 0.15s ease;
      text-align: left;
    }
    .sk-cal-day:hover {
      border-color: #f59e0b;
      background: #fffbeb;
    }
    .sk-cal-day.today {
      border-color: #2563eb;
      box-shadow: inset 0 0 0 1px #2563eb;
    }
    .sk-cal-day.selected {
      background: #fef3c7;
      border-color: #d97706;
      box-shadow: inset 0 0 0 2px #d97706;
    }
    .sk-cal-day-num {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
    }
    .sk-cal-pill {
      width: 100%;
      font-size: 10px;
      font-weight: 700;
      border-radius: 5px;
      padding: 1px 5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      border-left: 3px solid transparent;
    }
    .sk-cal-more {
      font-size: 10px;
      font-weight: 700;
      color: #475569;
    }

    .sk-legend {
      margin-top: 12px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
    }
    .sk-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 999px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
    }

    .sk-side-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .sk-day-heading {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    #skDayList {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 210px;
      overflow-y: auto;
    }
    .sk-appt-card {
      border-radius: 10px;
      padding: 10px;
      border: 1px solid #cbd5e1;
      border-left-width: 5px;
      background: #ffffff;
    }
    .sk-appt-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .sk-appt-time {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
    }
    .sk-appt-prio {
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 999px;
    }
    .sk-appt-body {
      font-size: 12px;
      color: #1e293b;
      white-space: pre-wrap;
      word-break: break-word;
      margin: 4px 0;
    }
    .sk-appt-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10px;
      color: #64748b;
      margin-top: 6px;
    }
    .sk-appt-actions {
      display: flex;
      gap: 6px;
    }
    .sk-mini-btn {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #0f172a;
      border-radius: 6px;
      padding: 2px 7px;
      font-size: 10px;
      font-weight: 700;
      cursor: pointer;
    }
    .sk-mini-btn:hover { background: #e2e8f0; }
    .sk-mini-btn.danger {
      border-color: #fca5a5;
      background: #fef2f2;
      color: #991b1b;
    }
    .sk-mini-btn.danger:hover { background: #fee2e2; }

    #skApptForm {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    #skApptForm h3 {
      margin: 0;
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
    }
    .sk-form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .sk-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sk-field label {
      font-size: 11px;
      font-weight: 700;
      color: #334155;
    }
    .sk-field input,
    .sk-field select,
    .sk-field textarea {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 7px 9px;
      font-size: 12px;
      color: #0f172a;
      background: #f8fafc;
      font-family: inherit;
    }
    .sk-field input:focus,
    .sk-field select:focus,
    .sk-field textarea:focus {
      outline: none;
      border-color: #f59e0b;
      background: #ffffff;
    }
    .sk-form-actions {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
    }
    #skApptSaveBtn {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 800;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 12px;
      cursor: pointer;
    }
    #skApptSaveBtn:hover { background: #fbbf24; }
    #skApptCancelBtn {
      background: #e2e8f0;
      color: #334155;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 12px;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'skAgendaRoot';
  root.className = 'no-print';

  const now = new Date();
  const todayStr = toLocalDay(now);

  root.innerHTML = `
    <div id="skAgendaBar" hidden>
      <button type="button" id="skAgendaOpenBtn" title="Abrir calendário e compromissos">
        <i class="fa-regular fa-calendar-days"></i> Agenda
      </button>
      <span id="skAgendaAccountInfo"></span>
      <button type="button" id="skAgendaLogoutBtn">Sair</button>
    </div>

    <div id="skAgendaBackdrop" role="dialog" aria-modal="true" aria-labelledby="skAgendaTitle">
      <div id="skAgendaModal">
        <header id="skAgendaHeader">
          <div>
            <h2 id="skAgendaTitle"><i class="fa-regular fa-calendar-days text-amber-400"></i> Agenda de Compromissos</h2>
            <small id="skAgendaSectorSubtitle">Sincronizado em tempo real com a equipe</small>
          </div>
          <button type="button" id="skAgendaCloseBtn" aria-label="Fechar agenda">✕</button>
        </header>

        <div id="skAgendaToolbar">
          <div class="sk-month-controls">
            <button type="button" class="sk-nav-btn" id="skPrevMonthBtn" title="Mês anterior">‹</button>
            <select id="skMonthSelect" aria-label="Mês"></select>
            <input type="number" id="skYearInput" min="1900" max="9999" style="width:76px" aria-label="Ano">
            <button type="button" class="sk-nav-btn" id="skNextMonthBtn" title="Próximo mês">›</button>
            <button type="button" class="sk-today-btn" id="skTodayBtn">Hoje</button>
          </div>
          <span id="skAgendaStatus" role="status" aria-live="polite"></span>
        </div>

        <div id="skAgendaBody">
          <div>
            <div class="sk-cal-weekdays" aria-hidden="true">
              <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
            </div>
            <div id="skCalendarGrid" class="sk-cal-grid"></div>
            <div class="sk-legend" aria-label="Legenda de importância">
              <span class="sk-legend-item" style="background:#dcfce7;border-color:#22c55e;color:#14532d">🟢 Baixa</span>
              <span class="sk-legend-item" style="background:#dbeafe;border-color:#3b82f6;color:#1e3a8a">🔵 Normal</span>
              <span class="sk-legend-item" style="background:#fef3c7;border-color:#f59e0b;color:#78350f">🟡 Alta</span>
              <span class="sk-legend-item" style="background:#fee2e2;border-color:#ef4444;color:#7f1d1d">🔴 Urgente</span>
            </div>
          </div>

          <aside class="sk-side-panel">
            <div>
              <div class="sk-day-heading">
                <span id="skSelectedDayLabel">Compromissos do dia</span>
                <span id="skDayCountBadge" style="font-size:11px;color:#64748b">0</span>
              </div>
              <div id="skDayList"></div>
            </div>

            <form id="skApptForm">
              <h3 id="skApptFormTitle">Novo compromisso</h3>
              <input type="hidden" id="skApptId">
              <div class="sk-form-row">
                <div class="sk-field">
                  <label for="skApptDay">Data</label>
                  <input type="date" id="skApptDay" required>
                </div>
                <div class="sk-field">
                  <label for="skApptTime">Horário</label>
                  <input type="time" id="skApptTime" value="09:00" required>
                </div>
              </div>
              <div class="sk-field">
                <label for="skApptPriority">Nível de importância</label>
                <select id="skApptPriority">
                  <option value="baixa">🟢 Baixa (Verde)</option>
                  <option value="normal" selected>🔵 Normal (Azul)</option>
                  <option value="alta">🟡 Alta (Amarelo / Âmbar)</option>
                  <option value="urgente">🔴 Urgente (Vermelho)</option>
                </select>
              </div>
              <div class="sk-field">
                <label for="skApptBody">Descrição do compromisso</label>
                <textarea id="skApptBody" rows="3" maxlength="4000" placeholder="Ex: Reunião de medição com cliente / entrega de projeto..." required></textarea>
              </div>
              <div class="sk-form-actions">
                <button type="button" id="skApptCancelBtn" hidden>Cancelar</button>
                <button type="submit" id="skApptSaveBtn">Salvar compromisso</button>
              </div>
            </form>
          </aside>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  function toLocalDay(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatPtBrDate(dayStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dayStr || '')) return dayStr || '';
    const [y, m, d] = dayStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    return dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });
  }

  const barEl = document.getElementById('skAgendaBar');
  const openBtn = document.getElementById('skAgendaOpenBtn');
  const accountInfoEl = document.getElementById('skAgendaAccountInfo');
  const logoutBtn = document.getElementById('skAgendaLogoutBtn');
  const backdropEl = document.getElementById('skAgendaBackdrop');
  const closeBtn = document.getElementById('skAgendaCloseBtn');
  const subtitleEl = document.getElementById('skAgendaSectorSubtitle');
  const monthSelectEl = document.getElementById('skMonthSelect');
  const yearInputEl = document.getElementById('skYearInput');
  const prevMonthBtn = document.getElementById('skPrevMonthBtn');
  const nextMonthBtn = document.getElementById('skNextMonthBtn');
  const todayBtn = document.getElementById('skTodayBtn');
  const statusEl = document.getElementById('skAgendaStatus');
  const gridEl = document.getElementById('skCalendarGrid');
  const selectedDayLabelEl = document.getElementById('skSelectedDayLabel');
  const dayCountBadgeEl = document.getElementById('skDayCountBadge');
  const dayListEl = document.getElementById('skDayList');
  const formEl = document.getElementById('skApptForm');
  const formTitleEl = document.getElementById('skApptFormTitle');
  const apptIdEl = document.getElementById('skApptId');
  const apptDayEl = document.getElementById('skApptDay');
  const apptTimeEl = document.getElementById('skApptTime');
  const apptPriorityEl = document.getElementById('skApptPriority');
  const apptBodyEl = document.getElementById('skApptBody');
  const apptSaveBtn = document.getElementById('skApptSaveBtn');
  const apptCancelBtn = document.getElementById('skApptCancelBtn');

  MONTHS.forEach((name, idx) => {
    monthSelectEl.add(new Option(name, String(idx + 1).padStart(2, '0')));
  });

  let selectedDay = todayStr;
  let activeMonth = todayStr.slice(0, 7); // YYYY-MM
  let appointments = [];
  let rtChannel = null;
  let pollTimer = null;
  let isSaving = false;

  const ROLE_TITLES = {
    admin: 'Administrador · Vendas',
    admin_pos_vendas: 'Administrador · Pós-vendas',
    vendedor: 'Vendedor · Vendas',
    projetista: 'Projetista · Vendas',
    pos_vendas: 'Pós-vendas'
  };

  function getRole() {
    return window.role || (typeof role !== 'undefined' ? role : null);
  }

  function getAccount() {
    return window.currentAccount || (typeof currentAccount !== 'undefined' ? currentAccount : null);
  }

  function isPostSalesRole(r) {
    return r === 'pos_vendas' || r === 'admin_pos_vendas';
  }

  function setMonthYear(ym) {
    activeMonth = ym;
    yearInputEl.value = ym.slice(0, 4);
    monthSelectEl.value = ym.slice(5, 7);
  }

  function resetForm(dayToSet) {
    apptIdEl.value = '';
    formTitleEl.textContent = 'Novo compromisso';
    apptDayEl.value = dayToSet || selectedDay;
    apptTimeEl.value = '09:00';
    apptPriorityEl.value = 'normal';
    apptBodyEl.value = '';
    apptSaveBtn.textContent = 'Salvar compromisso';
    apptCancelBtn.hidden = true;
  }

  function normalizeAppointment(row) {
    return {
      id: row.id,
      day: row.day,
      time: (row.time || '09:00').slice(0, 5),
      priority: PRIORITY_CONFIG[row.priority] ? row.priority : 'normal',
      body: row.body || '',
      owner_id: row.owner_id || '',
      owner_name: row.owner_name || 'Equipe',
      owner_role: row.owner_role || ''
    };
  }

  async function fetchAppointmentsForMonth(ym) {
    if (!window.sbClient || !getRole()) return [];
    const startDay = `${ym}-01`;
    const endDay = `${ym}-31`;
    const { data, error } = await window.sbClient
      .from('appointments')
      .select('*')
      .gte('day', startDay)
      .lte('day', endDay)
      .order('day', { ascending: true })
      .order('time', { ascending: true });
    if (error) throw error;
    return (data || []).map(normalizeAppointment);
  }

  async function loadAppointments() {
    if (!getRole()) return;
    statusEl.textContent = 'Sincronizando agenda...';
    try {
      const rows = await fetchAppointmentsForMonth(activeMonth);
      appointments = rows;
      statusEl.textContent = `Atualizado · ${rows.length} compromisso(s) no mês`;
      renderCalendar();
      renderSelectedDay();
    } catch (err) {
      console.error('Erro ao carregar agenda:', err);
      statusEl.textContent = 'Erro ao carregar compromissos. Verifique a conexão.';
    }
  }

  function renderCalendar() {
    gridEl.replaceChildren();
    const [year, monthNum] = activeMonth.split('-').map(Number);
    const firstWeekday = new Date(year, monthNum - 1, 1).getDay();
    const totalDays = new Date(year, monthNum, 0).getDate();
    const currentToday = toLocalDay(new Date());

    for (let i = 0; i < firstWeekday; i++) {
      const blank = document.createElement('div');
      blank.className = 'sk-cal-blank';
      gridEl.appendChild(blank);
    }

    for (let day = 1; day <= totalDays; day++) {
      const dayStr = `${activeMonth}-${String(day).padStart(2, '0')}`;
      const dayItems = appointments.filter(a => a.day === dayStr);

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'sk-cal-day';
      if (dayStr === currentToday) cell.classList.add('today');
      if (dayStr === selectedDay) cell.classList.add('selected');

      const numEl = document.createElement('span');
      numEl.className = 'sk-cal-day-num';
      numEl.textContent = String(day);
      cell.appendChild(numEl);

      for (const item of dayItems.slice(0, 2)) {
        const cfg = PRIORITY_CONFIG[item.priority] || PRIORITY_CONFIG.normal;
        const pill = document.createElement('span');
        pill.className = 'sk-cal-pill';
        pill.style.backgroundColor = cfg.bg;
        pill.style.borderLeftColor = cfg.border;
        pill.style.color = cfg.text;
        pill.textContent = `${item.time} ${item.body}`;
        cell.appendChild(pill);
      }

      if (dayItems.length > 2) {
        const more = document.createElement('span');
        more.className = 'sk-cal-more';
        more.textContent = `+${dayItems.length - 2} mais`;
        cell.appendChild(more);
      }

      cell.onclick = () => {
        selectedDay = dayStr;
        resetForm(dayStr);
        renderCalendar();
        renderSelectedDay();
        apptBodyEl.focus();
      };

      gridEl.appendChild(cell);
    }
  }

  function renderSelectedDay() {
    selectedDayLabelEl.textContent = `Dia ${formatPtBrDate(selectedDay)}`;
    const dayItems = appointments.filter(a => a.day === selectedDay);
    dayCountBadgeEl.textContent = `${dayItems.length} compromisso(s)`;
    dayListEl.replaceChildren();

    if (!dayItems.length) {
      const empty = document.createElement('p');
      empty.style.cssText = 'font-size:12px;color:#64748b;text-align:center;padding:16px 8px;margin:0;';
      empty.textContent = 'Nenhum compromisso neste dia. Preencha o formulário abaixo para adicionar.';
      dayListEl.appendChild(empty);
      return;
    }

    const r = getRole();
    const acc = getAccount();

    for (const item of dayItems) {
      const cfg = PRIORITY_CONFIG[item.priority] || PRIORITY_CONFIG.normal;
      const card = document.createElement('article');
      card.className = 'sk-appt-card';
      card.style.borderLeftColor = cfg.border;
      card.style.backgroundColor = cfg.bg;

      const top = document.createElement('div');
      top.className = 'sk-appt-top';

      const timeEl = document.createElement('span');
      timeEl.className = 'sk-appt-time';
      timeEl.textContent = `🕒 ${item.time}`;

      const prioEl = document.createElement('span');
      prioEl.className = 'sk-appt-prio';
      prioEl.style.backgroundColor = '#ffffff';
      prioEl.style.color = cfg.text;
      prioEl.style.border = `1px solid ${cfg.border}`;
      prioEl.textContent = cfg.badge;

      top.append(timeEl, prioEl);

      const bodyEl = document.createElement('p');
      bodyEl.className = 'sk-appt-body';
      bodyEl.textContent = item.body;

      const footer = document.createElement('div');
      footer.className = 'sk-appt-footer';

      const authorSpan = document.createElement('span');
      authorSpan.textContent = `Por: ${item.owner_name || 'Equipe'}`;
      footer.appendChild(authorSpan);

      const canManage = ['admin', 'admin_pos_vendas'].includes(r) || (acc?.id && item.owner_id === acc.id);
      if (canManage) {
        const actions = document.createElement('div');
        actions.className = 'sk-appt-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'sk-mini-btn';
        editBtn.textContent = 'Editar';
        editBtn.onclick = () => {
          apptIdEl.value = item.id;
          apptDayEl.value = item.day;
          apptTimeEl.value = item.time;
          apptPriorityEl.value = item.priority;
          apptBodyEl.value = item.body;
          formTitleEl.textContent = 'Editar compromisso';
          apptSaveBtn.textContent = 'Salvar alterações';
          apptCancelBtn.hidden = false;
          apptBodyEl.focus();
        };

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'sk-mini-btn danger';
        delBtn.textContent = 'Excluir';
        delBtn.onclick = async () => {
          if (!confirm('Deseja excluir este compromisso?')) return;
          delBtn.disabled = true;
          try {
            const { error } = await window.sbClient.from('appointments').delete().eq('id', item.id);
            if (error) throw error;
            if (apptIdEl.value === item.id) resetForm(selectedDay);
            await loadAppointments();
          } catch (err) {
            console.error(err);
            statusEl.textContent = 'Erro ao excluir compromisso.';
            delBtn.disabled = false;
          }
        };

        actions.append(editBtn, delBtn);
        footer.appendChild(actions);
      }

      card.append(top, bodyEl, footer);
      dayListEl.appendChild(card);
    }
  }

  formEl.onsubmit = async (e) => {
    e.preventDefault();
    if (isSaving || !window.sbClient || !getRole()) return;

    const dayVal = apptDayEl.value;
    const timeVal = apptTimeEl.value || '09:00';
    const prioVal = apptPriorityEl.value || 'normal';
    const bodyVal = apptBodyEl.value.trim();
    if (!dayVal || !bodyVal) return;

    isSaving = true;
    apptSaveBtn.disabled = true;
    statusEl.textContent = 'Salvando compromisso...';

    const acc = getAccount();
    const r = getRole();
    const idVal = apptIdEl.value;

    try {
      if (idVal) {
        const { error } = await window.sbClient
          .from('appointments')
          .update({
            day: dayVal,
            time: timeVal,
            priority: prioVal,
            body: bodyVal
          })
          .eq('id', idVal);
        if (error) throw error;
      } else {
        const newRow = {
          id: 'appt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          day: dayVal,
          time: timeVal,
          priority: prioVal,
          body: bodyVal,
          owner_id: acc?.id || null,
          owner_name: acc?.name || acc?.email || 'Equipe',
          owner_role: r || 'vendedor'
        };
        const { error } = await window.sbClient.from('appointments').insert(newRow);
        if (error) throw error;
      }

      selectedDay = dayVal;
      setMonthYear(dayVal.slice(0, 7));
      resetForm(selectedDay);
      await loadAppointments();
    } catch (err) {
      console.error('Erro ao salvar compromisso:', err);
      statusEl.textContent = 'Erro ao salvar compromisso. Tente novamente.';
    } finally {
      isSaving = false;
      apptSaveBtn.disabled = false;
    }
  };

  apptCancelBtn.onclick = () => resetForm(selectedDay);

  function shiftMonth(delta) {
    const [y, m] = activeMonth.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1, 12, 0, 0);
    if (dt.getFullYear() < 1900 || dt.getFullYear() > 9999) return;
    const nextYM = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    setMonthYear(nextYM);
    selectedDay = `${nextYM}-01`;
    resetForm(selectedDay);
    loadAppointments();
  }

  prevMonthBtn.onclick = () => shiftMonth(-1);
  nextMonthBtn.onclick = () => shiftMonth(1);

  function onManualMonthYearChange() {
    const y = Number(yearInputEl.value);
    const m = monthSelectEl.value;
    if (!Number.isInteger(y) || y < 1900 || y > 9999 || !m) return;
    const nextYM = `${String(y).padStart(4, '0')}-${m}`;
    setMonthYear(nextYM);
    selectedDay = `${nextYM}-01`;
    resetForm(selectedDay);
    loadAppointments();
  }

  monthSelectEl.onchange = onManualMonthYearChange;
  yearInputEl.onchange = onManualMonthYearChange;

  todayBtn.onclick = () => {
    const t = toLocalDay(new Date());
    selectedDay = t;
    setMonthYear(t.slice(0, 7));
    resetForm(selectedDay);
    loadAppointments();
  };

  function startRealtimeSync() {
    if (!window.sbClient || rtChannel) return;
    if (typeof window.sbClient.channel === 'function') {
      rtChannel = window.sbClient
        .channel('sk-appointments-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, () => {
          if (backdropEl.classList.contains('open') && !isSaving) {
            loadAppointments();
          }
        })
        .subscribe();
    }
    if (!pollTimer) {
      pollTimer = setInterval(() => {
        if (backdropEl.classList.contains('open') && !document.hidden && !isSaving) {
          loadAppointments();
        }
      }, 15000);
    }
  }

  function openAgendaModal() {
    const r = getRole();
    subtitleEl.textContent = isPostSalesRole(r)
      ? 'Agenda do setor de Pós-vendas · Sincronizada em tempo real'
      : 'Agenda de compromissos · Sincronizada em tempo real';

    const curYM = toLocalDay(new Date()).slice(0, 7);
    if (!activeMonth) activeMonth = curYM;
    setMonthYear(activeMonth);
    if (!selectedDay || !selectedDay.startsWith(activeMonth)) {
      selectedDay = `${activeMonth}-01`;
    }
    resetForm(selectedDay);
    backdropEl.classList.add('open');
    loadAppointments();
    startRealtimeSync();
  }

  function closeAgendaModal() {
    backdropEl.classList.remove('open');
  }

  openBtn.onclick = openAgendaModal;
  closeBtn.onclick = closeAgendaModal;
  backdropEl.onclick = (e) => {
    if (e.target === backdropEl) closeAgendaModal();
  };
  logoutBtn.onclick = () => {
    if (typeof window.logout === 'function') window.logout();
  };

  function syncSessionUI() {
    const r = getRole();
    const acc = getAccount();
    const loggedIn = Boolean(r);
    barEl.hidden = !loggedIn;
    if (!loggedIn) {
      closeAgendaModal();
      accountInfoEl.textContent = '';
      return;
    }
    const roleLabel = ROLE_TITLES[r] || r;
    const accName = acc?.name || acc?.email || 'Usuário';
    accountInfoEl.textContent = `${accName} · ${roleLabel}`;
  }

  window.addEventListener('account-role-change', syncSessionUI);
  window.addEventListener('chat-role-change', syncSessionUI);
  document.addEventListener('DOMContentLoaded', syncSessionUI);
  setTimeout(syncSessionUI, 300);
})();
