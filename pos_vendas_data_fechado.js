(() => {
  const CLOSED_DATES_KEY = 'sk_pos_vendas_closed_dates_v1';
  let isRendering = false;
  let timer = null;

  function todayPtBr() {
    return new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function formatClosedDate(val) {
    if (!val) return todayPtBr();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(val).trim())) return String(val).trim();
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return String(val);
  }

  function readClosedDatesMap() {
    try {
      const raw = localStorage.getItem(CLOSED_DATES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeClosedDatesMap(map) {
    try { localStorage.setItem(CLOSED_DATES_KEY, JSON.stringify(map || {})); } catch (_) {}
  }

  function stampClosedDateOnLead(lead) {
    if (!lead || typeof lead !== 'object') return;
    const map = readClosedDatesMap();
    const key = String(lead.id ?? lead.code ?? lead.codigo ?? lead.nome ?? lead.name ?? '');
    if (lead.isFechado === true || lead.fechado === true) {
      const existing = lead.closedAt || lead.dataFechado || lead.fechadoEm || (key && map[key]) || new Date().toISOString();
      const formatted = formatClosedDate(existing);
      lead.closedAt = existing;
      lead.dataFechado = formatted;
      lead.fechadoEm = formatted;
      if (key) { map[key] = existing; writeClosedDatesMap(map); }
    } else if (lead.isFechado === false) {
      delete lead.closedAt; delete lead.dataFechado; delete lead.fechadoEm;
      if (key && map[key]) { delete map[key]; writeClosedDatesMap(map); }
    }
  }

  function renderClosedDatesInPosVendas() {
    if (isRendering) return;
    isRendering = true;
    try {
      const map = readClosedDatesMap();
      const allLeads = Array.isArray(window.leads) ? window.leads : (Array.isArray(window.state?.leads) ? window.state.leads : []);
      for (const l of allLeads) {
        if (l && (l.isFechado === true || l.fechado === true)) stampClosedDateOnLead(l);
      }
      const rows = document.querySelectorAll('table tr, .pos-vendas-row, [data-lead-id], [data-id]');
      rows.forEach(row => {
        if (row.closest('thead')) return;
        const id = row.getAttribute('data-lead-id') || row.getAttribute('data-id') || '';
        let matched = allLeads.find(l => String(l?.id ?? '') === String(id));
        if (!matched && id && map[id]) matched = { id, closedAt: map[id] };
        if (!matched) {
          const text = (row.textContent || '').trim();
          matched = allLeads.find(l => (l?.isFechado === true || l?.fechado === true) && l?.nome && text.includes(String(l.nome)));
        }
        if (!matched) return;
        const dateStr = formatClosedDate(matched.closedAt || matched.dataFechado || matched.fechadoEm || (id && map[id]));
        if (!dateStr) return;
        const expectedText = `Fechado em: ${dateStr}`;
        let badge = row.querySelector('.data-fechado-pos-vendas');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'data-fechado-pos-vendas';
          badge.style.cssText = 'display:inline-block;margin-left:8px;padding:2px 8px;border-radius:6px;font-size:12px;font-weight:600;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;';
          badge.textContent = expectedText;
          const targetCell = row.querySelector('td:last-child') || row;
          targetCell.appendChild(badge);
        } else if (badge.textContent !== expectedText) {
          badge.textContent = expectedText;
        }
      });
    } finally {
      isRendering = false;
    }
  }

  function scheduleRender() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(renderClosedDatesInPosVendas, 120);
  }

  document.addEventListener('change', event => {
    const el = event.target;
    if (!el || el.type !== 'checkbox') return;
    const isClosedCheckbox = /fechado/i.test(el.name || '') || /fechado/i.test(el.id || '') || /fechado/i.test(el.dataset?.field || '') || /fechado/i.test(el.closest('label')?.textContent || '');
    if (!isClosedCheckbox) return;
    const row = el.closest('tr, [data-lead-id], [data-id]');
    const id = row?.getAttribute('data-lead-id') || row?.getAttribute('data-id') || el.dataset?.leadId || '';
    const map = readClosedDatesMap();
    if (el.checked) {
      const nowIso = new Date().toISOString();
      if (id) { map[id] = nowIso; writeClosedDatesMap(map); }
      const allLeads = Array.isArray(window.leads) ? window.leads : [];
      const lead = allLeads.find(l => String(l?.id ?? '') === String(id));
      if (lead) { lead.isFechado = true; stampClosedDateOnLead(lead); }
    } else if (id && map[id]) {
      delete map[id]; writeClosedDatesMap(map);
    }
    scheduleRender();
  });

  document.addEventListener('DOMContentLoaded', () => {
    renderClosedDatesInPosVendas();
    const observer = new MutationObserver(() => {
      if (isRendering) return;
      scheduleRender();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
