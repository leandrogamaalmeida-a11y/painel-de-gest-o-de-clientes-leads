(() => {
  const root = document.createElement('nav');
  root.className = 'organization-nav no-print'; root.hidden = true;
  root.setAttribute('aria-label', 'Organização da equipe');
  root.innerHTML = `<div id="orgAgendaLeft" class="org-nav-group org-agenda-solo"><button type="button" id="agendaOpen" title="Agenda" aria-label="Agenda"><i class="fa-regular fa-calendar" aria-hidden="true"></i><span>Agenda</span></button></div><div id="orgAccountRight" class="org-nav-group org-account-group"><span id="accountLabel"></span><button type="button" id="accountLogout">Sair</button></div>`;
  document.body.prepend(root);
  const dialogs = document.createElement('div');
  dialogs.innerHTML = `
  <dialog id="agendaDialog" class="organization-dialog no-print" aria-labelledby="agendaTitle">
    <header class="org-header"><div><span class="org-eyebrow">ORGANIZAÇÃO DA EQUIPE</span><h2 id="agendaTitle">Agenda de compromissos</h2></div><button type="button" data-close="agendaDialog" aria-label="Fechar agenda">Fechar ×</button></header>
    <div class="org-content"><p id="agendaScope" class="org-muted"></p>
      <div class="calendar-toolbar"><button type="button" id="monthPrevious" aria-label="Mês anterior">‹</button><label>Mês<select id="agendaMonth"></select></label><label>Ano<input type="number" id="agendaYear" min="1900" max="9999"></label><button type="button" id="monthNext" aria-label="Próximo mês">›</button><button type="button" id="agendaToday">Hoje</button><label id="agendaOwnerLabel">Agenda<select id="agendaOwner"><option value="">Toda a equipe</option></select></label></div>
      <p id="agendaStatus" role="status" aria-live="polite"></p>
      <div class="agenda-layout"><section><div class="agenda-calendar-box"><div class="calendar-week" aria-hidden="true"><span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span></div><div id="calendarDays" class="calendar-grid" aria-label="Dias do mês"></div><p class="priority-legend"><span class="priority-baixa">Baixa</span><span class="priority-normal">Normal</span><span class="priority-alta">Alta</span><span class="priority-urgente">Urgente</span></p></div></section>
      <section class="agenda-day"><h3 id="selectedDate"></h3><div id="dayAppointments"></div>
        <form id="appointmentForm" class="org-form"><h3 id="appointmentFormTitle">Novo compromisso</h3><input id="appointmentId" type="hidden"><div class="org-fields"><label>Data<input type="date" id="appointmentDay" required></label><label>Horário<input type="time" id="appointmentTime" value="09:00" required></label></div><label>Importância<select id="appointmentPriority"><option value="baixa">Verde · Baixa</option><option value="normal" selected>Azul · Normal</option><option value="alta">Âmbar · Alta</option><option value="urgente">Vermelho · Urgente</option></select></label><label>Compromisso<textarea id="appointmentBody" rows="3" maxlength="4000" placeholder="Escreva o que precisa organizar…" required></textarea></label><p class="org-muted">Você pode adicionar vários compromissos na mesma data e horário.</p><div class="org-fields"><button class="org-primary" type="submit" id="appointmentSave">Adicionar compromisso</button><button type="button" id="appointmentCancel" hidden>Cancelar edição</button></div></form>
      </section></div></div>
  </dialog>
  <dialog id="usersDialog" class="organization-dialog users-dialog no-print" aria-labelledby="usersTitle"><header class="org-header"><div><span class="org-eyebrow">ADMINISTRAÇÃO</span><h2 id="usersTitle">Usuários e acessos</h2></div><button type="button" data-close="usersDialog">Fechar ×</button></header><div class="org-content"><p id="usersIntro" class="org-muted">Cada vendedor tem seus próprios clientes. A administração pode consultar todos e atribuir responsáveis pelo cadastro do cliente.</p><form id="userForm" class="org-form"><h3 id="userFormTitle">Novo usuário</h3><input id="userId" type="hidden"><div class="org-fields"><label>Nome<input id="userName" maxlength="80" required autocomplete="off"></label><label>E-mail de login<input id="userEmail" type="email" maxlength="254" required autocomplete="off"></label></div><div class="org-fields"><label>Perfil<select id="userRole"><option value="vendedor">Vendedor</option><option value="projetista">Projetista</option><option value="pos_vendas">Pós-vendas</option><option value="admin">Administrador - Vendas</option><option value="admin_pos_vendas">Administrador - Pós-vendas</option></select></label><label><span id="userPasswordLabel">Senha inicial</span><input id="userPassword" type="password" minlength="10" maxlength="128" required autocomplete="new-password"></label></div><label id="userPlatformField">Plataforma de atendimento (opcional)<input id="userPlatform" maxlength="80" placeholder="Digite o nome da plataforma"><span class="org-muted">Esse nome substitui Google na origem dos novos clientes do vendedor. Se ficar vazio, aparece Google.</span></label><p class="org-muted">Senha de 10 a 128 caracteres. Contas criadas pela administração entram sem confirmação de e-mail.</p><div class="org-fields"><button class="org-primary" type="submit" id="userSave">Criar usuário</button><button type="button" id="userCancel" hidden>Cancelar edição</button></div></form><p id="usersStatus" role="status" aria-live="polite"></p><div id="usersList"></div></div></dialog>
  <dialog id="passwordResetDialog" class="organization-dialog users-dialog no-print" aria-labelledby="resetTitle"><div class="org-content"><h2 id="resetTitle">Definir nova senha</h2><form id="passwordResetForm" class="org-form"><label>Nova senha<input id="newPassword" type="password" minlength="10" maxlength="128" required autocomplete="new-password"></label><button class="org-primary" type="submit">Salvar senha</button><p id="resetStatus" role="status"></p></form></div></dialog>`;
  document.body.append(dialogs);
  const $ = id => document.getElementById(id);
  const labels = {admin:'Administrador - Vendas', admin_pos_vendas:'Administrador - Pós-vendas', vendedor:'Vendedor', projetista:'Projetista', pos_vendas:'Pós-vendas'};
  const priorityLabels = {baixa:'Baixa',normal:'Normal',alta:'Alta',urgente:'Urgente'};
  const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  let users = [], appointments = [], selected = localDay(new Date()), month = selected.slice(0,7), generation = 0, requestId = 0, saving = false;
  function localDay(date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
  const endpoint = (method, path, data) => api(method, '', data, '/api/' + path);
  if ($('agendaMonth')) months.forEach((name,index) => $('agendaMonth').add(new Option(name,String(index+1).padStart(2,'0'))));

  function fillSelect(select, entries, first) {
    if (!select) return;
    const previous = select.value;
    if (typeof select.add === 'function') {
      select.replaceChildren();
      for (const [value,label] of [...first,...entries]) select.add(new Option(label,value));
      if ([...select.options].some(o => o.value === previous)) select.value = previous;
      return;
    }
    // Fallback when target container is a <div> (e.g. #projetistaInput)
    select.replaceChildren();
    const isDesignerList = select.id === 'projetistaInput';
    const validEntries = entries.filter(([v]) => Boolean(v));
    if (isDesignerList && validEntries.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'text-xs text-slate-400 italic';
      empty.textContent = 'Nenhum projetista cadastrado';
      select.append(empty);
      return;
    }
    for (const [value,label] of validEntries) {
      if (!value) continue;
      if (isDesignerList) {
        const lbl = document.createElement('label');
        lbl.className = 'flex items-center gap-2 py-0.5 cursor-pointer';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = value;
        cb.dataset.name = label;
        lbl.append(cb, document.createTextNode(label));
        select.append(lbl);
      } else {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        select.append(opt);
      }
    }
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

  window.refreshOwnerOptions = (selectedDesigners = []) => {
    const sourceUsers = (Array.isArray(users) && users.length)
      ? users
      : ((Array.isArray(window._cachedProfiles) && window._cachedProfiles.length) ? window._cachedProfiles : []);
    const selectedIds = new Set((Array.isArray(selectedDesigners) ? selectedDesigners : []).map(d => String(typeof d === 'object' ? (d.id || d.name || d) : d)));
    const designers = sourceUsers
      .filter(u => (normRole(u.role) === 'projetista' || String(u.role || '').toLowerCase().includes('projet')) && u.active !== false)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
      .map(u => [u.id, u.name]);
    fillSelect($('projetistaInput'), designers, [['', 'Sem projetista definido']]);
    fillSelect($('projetistaSelect'), designers, [['', designers.length ? 'Selecione um projetista...' : 'Nenhum projetista cadastrado']]);
    const container = $('projetistaInput');
    if (container && selectedIds.size) {
      container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        if (selectedIds.has(String(cb.value)) || selectedIds.has(String(cb.dataset.name || ''))) cb.checked = true;
      });
    }
    if ($('projetistaSelect') && selectedIds.size) {
      const firstId = [...selectedIds][0];
      if ([...$('projetistaSelect').options].some(o => o.value === firstId)) {
        $('projetistaSelect').value = firstId;
      }
    }
    fillSelect($('designerFilter'), designers, [['', 'Todos os projetistas']]);
    const sellers = sourceUsers
      .filter(u => normRole(u.role) === 'vendedor' && u.active !== false)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
      .map(u => [u.id, u.name]);
    const adminLabel = currentAccount?.name ? `Administração (${currentAccount.name})` : 'Administração';
    fillSelect($('leadOwner'), sellers, [['', adminLabel]]);
    const activeRole = normRole(role || window.role);
    const isSalesAdmin = activeRole === 'admin';
    if ($('leadOwnerField')) {
      $('leadOwnerField').hidden = !isSalesAdmin;
      $('leadOwnerField').classList.toggle('hidden', !isSalesAdmin);
      $('leadOwnerField').style.display = isSalesAdmin ? 'block' : 'none';
    }
    if (!sourceUsers.length && (role || window.role) && !window._loadingUsersOnce) {
      window._loadingUsersOnce = true;
      loadUsers().catch(() => {}).finally(() => { window._loadingUsersOnce = false; });
    }
  };
  window.refreshOriginOptions = (savedOrigin) => {
    const select = $('origemInput');
    if (!select || typeof select.add !== 'function') return;
    const previous = select.value;
    const owner = role === 'vendedor' ? currentAccount : users.find(u=>u.id === $('leadOwner')?.value);
    const registeredOwner = users.find(user => user.id === owner?.id);
    const platform = owner?.role === 'vendedor' ? (registeredOwner?.platform ?? owner.platform)?.trim() : '';
    const origins = ['Porta', platform || 'Google', 'Instagram', 'Parceiro', 'Indicação'];
    const entries = [...new Set(origins)];
    if (savedOrigin && !entries.includes(savedOrigin)) entries.push(savedOrigin);
    select.replaceChildren(...entries.map(value => { const option = new Option(value,value); if (value === platform || value === savedOrigin) option.dataset.platform='true'; return option; }));
    if (entries.includes(savedOrigin || previous)) select.value = savedOrigin || previous;
    else select.value = 'Porta';
    const filter = $('originFilter');
    fillSelect(filter,[...new Set(['Porta','Google','Instagram','Parceiro','Indicação',...users.map(u=>u.platform).filter(Boolean),currentAccount?.platform,...globalLeads.map(l=>l.origem)].filter(Boolean))].map(value=>[value,value]),[['','Todas as Origens']]);
  };
  $('leadOwner')?.addEventListener('change',()=>window.refreshOriginOptions());
  function updatePlatformField() { if ($('userPlatformField') && $('userRole')) $('userPlatformField').hidden = $('userRole').value !== 'vendedor'; }
  $('userRole')?.addEventListener('change',updatePlatformField);
  function updateDirectory() {
    window.refreshOriginOptions();
    const sellers = users.filter(u=>normRole(u.role)==='vendedor' && u.active !== false).map(u=>[u.id,u.name]);
    fillSelect($('sellerFilter'), sellers,[['','Todos os vendedores'],['administracao','Administração']]);
    window.refreshOwnerOptions();
    fillSelect($('agendaOwner'), users.map(u=>[u.id,`${u.name} · ${labels[u.role]}`]),[['','Toda a equipe'],['administracao','Administração (acesso original)']]);
  }
  async function loadUsers() {
    const gen = generation;
    let rows = [];
    if (window.sbClient) {
      for (const tbl of ['profiles', 'app_users']) {
        const { data, error } = await window.sbClient.from(tbl).select('*');
        if (!error && Array.isArray(data)) rows = rows.concat(data);
      }
    }
    if (!rows.length) {
      try {
        const apiList = await endpoint('GET','users');
        if (Array.isArray(apiList)) rows = apiList;
      } catch (_) {}
    }
    const seen = new Set();
    const list = rows
      .map(u => ({
        id: String(u.id || u.user_id || u.email || ''),
        name: String(u.name ?? u.nome ?? u.full_name ?? u.email?.split('@')[0] ?? 'Usuário').trim(),
        email: u.email || '',
        role: normRole(u.role ?? u['função'] ?? u.funcao ?? u.cargo ?? ''),
        platform: u.platform || '',
        active: u.active !== false && u.ativo !== false
      }))
      .filter(u => {
        if (!u.id || seen.has(u.id)) return false;
        seen.add(u.id);
        return true;
      });
    if (gen !== generation) return;
    users = list;
    window._cachedProfiles = users;
    renderUsers();
    updateDirectory();
  }
  window.getLoadedUsers = () => users;
  window.ensureUsersLoaded = async () => {
    const activeRole = role || window.role;
    if (activeRole) {
      try { await loadUsers(); } catch (_) {}
    }
    updateDirectory();
  };
  function renderUsers() {
    if (!$('usersList')) return;
    $('usersList').replaceChildren();
    if (!users.length) $('usersList').textContent = 'Nenhuma conta individual criada. Cadastre a primeira conta acima.';
    for (const user of users) {
      const row = document.createElement('div'); row.className = 'org-user';
      const details = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = user.name;
      const desc = document.createElement('p'); desc.textContent = `${user.email || ''} · ${labels[user.role] || user.role || 'Sem função'}${user.platform ? ' · '+user.platform : ''} · ${user.active ? 'Ativo' : 'Inativo'}`;
      details.append(name,desc); row.append(details);
      if (['admin','admin_pos_vendas'].includes(role)) {
        const actions = document.createElement('div'); actions.className='org-user-actions';
        const edit = document.createElement('button'); edit.type='button'; edit.textContent='Editar';
        edit.onclick=()=>{
          $('userForm').reset(); $('userId').value=user.id; $('userName').value=user.name; $('userEmail').value=user.email; $('userRole').value=user.role; $('userPlatform').value=user.platform || ''; updatePlatformField();
          $('userPassword').required=false; $('userPasswordLabel').textContent='Nova senha (opcional)';
          $('userFormTitle').textContent='Editar usuário'; $('userSave').textContent='Salvar alterações'; $('userCancel').hidden=false; $('userName').focus();
        };
        const reset = document.createElement('button');reset.type='button';reset.textContent='Redefinir senha';
        reset.onclick=()=>{edit.click();$('userPasswordLabel').textContent='Defina uma nova senha';$('userPassword').required=true;$('userPassword').focus();};
        actions.append(edit,reset);
        if(user.id !== currentAccount?.id){
          const remove=document.createElement('button');remove.type='button';remove.textContent='Excluir';remove.className='org-danger';
          remove.onclick=async()=>{
            if(!confirm('Excluir '+user.name+'? O acesso será removido. Clientes, contratos e compromissos serão preservados com a administração.'))return;
            remove.disabled=true;
            try{const result=await endpoint('DELETE','users/'+user.id);if($('userId').value===user.id)resetUserForm();await loadUsers();await loadLeads();$('usersStatus').textContent=result.message;}
            catch(e){$('usersStatus').textContent=e.message;remove.disabled=false;}
          };actions.append(remove);
        }
        row.append(actions);
      }
      if (['admin','admin_pos_vendas'].includes(role) && user.id !== currentAccount?.id) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = user.active ? 'Desativar' : 'Reativar';
        button.onclick = async () => {
          button.disabled = true;
          try { await endpoint('PATCH','users/'+user.id,{active:!user.active}); await loadUsers(); $('usersStatus').textContent = 'Acesso atualizado.'; }
          catch(e) { $('usersStatus').textContent = e.message; button.disabled = false; }
        }; row.append(button);
      }
      $('usersList').append(row);
    }
  }
  function handleRoleSync() {
    if (!$('userRole')) return;
    for (const option of $('userRole').options) option.disabled = role === 'admin_pos_vendas' && !['pos_vendas','admin_pos_vendas'].includes(option.value);
    if ($('usersOpen')) $('usersOpen').hidden = !['admin','admin_pos_vendas'].includes(role);
    if ($('usersIntro')) $('usersIntro').textContent = role === 'admin_pos_vendas' ? 'Gerencie as contas de pós-vendas. Os clientes fechados e o acompanhamento são compartilhados somente com este setor.' : 'Gerencie as contas de vendas e crie acessos para pós-vendas. O acompanhamento de pós-vendas fica restrito ao próprio setor.';
    generation++; requestId++; users=[]; appointments=[]; updateDirectory();
    root.hidden = !role;
    if ($('accountLabel')) $('accountLabel').textContent = currentAccount ? `${currentAccount.name} · ${labels[role]}` : '';
    for (const id of ['agendaDialog','usersDialog']) if ($(id)?.open) $(id).close();
    $('appointmentForm')?.reset(); resetUserForm(); if ($('appointmentId')) $('appointmentId').value = '';
    $('usersList')?.replaceChildren(); $('dayAppointments')?.replaceChildren(); $('calendarDays')?.replaceChildren();
    if (role) loadUsers().catch(() => { if ($('usersStatus')) $('usersStatus').textContent='Não foi possível carregar os usuários. Abra novamente para tentar.'; });
  }
  window.addEventListener('account-role-change', handleRoleSync);
  window.addEventListener('chat-role-change', handleRoleSync);
  setInterval(() => { if (['admin','admin_pos_vendas'].includes(role) && $('usersDialog')?.open && !$('userSave')?.disabled && !document.hidden) loadUsers().catch(() => {}); }, 15000);
  if ($('accountLogout')) $('accountLogout').onclick = logout;
  document.querySelectorAll('[data-close]').forEach(button => button.onclick = () => $(button.dataset.close)?.close());
  if ($('usersOpen')) $('usersOpen').onclick = () => { if(!['admin','admin_pos_vendas'].includes(role)) return; $('usersDialog')?.showModal(); loadUsers().catch(e => { if ($('usersStatus')) $('usersStatus').textContent=e.message; }); };
  function resetUserForm() {
    if (!$('userForm')) return;
    $('userForm').reset();if(role === 'admin_pos_vendas' && $('userRole')) $('userRole').value='pos_vendas';updatePlatformField();if ($('userId')) $('userId').value='';if ($('userPassword')) $('userPassword').required=true;if ($('userPasswordLabel')) $('userPasswordLabel').textContent='Senha inicial';
    if ($('userFormTitle')) $('userFormTitle').textContent='Novo usuário';if ($('userSave')) $('userSave').textContent='Criar usuário';if ($('userCancel')) $('userCancel').hidden=true;
  }
  if ($('userCancel')) $('userCancel').onclick=resetUserForm;
  if ($('userForm')) $('userForm').onsubmit = async event => {
    event.preventDefault(); $('userSave').disabled=true; $('usersStatus').textContent='Salvando usuário…';
    const id=$('userId').value;
    const data={name:$('userName').value,email:$('userEmail').value,role:$('userRole').value,platform:$('userRole').value==='vendedor'?$('userPlatform').value:''};
    if($('userPassword').value || !id)data.password=$('userPassword').value;
    try {
      const result = await endpoint(id?'PATCH':'POST','users'+(id?'/'+id:''),data);
      if(data.password && id===currentAccount?.id){await logout();showLogin('Senha redefinida. Entre com a nova senha.');return;}
      if (result.user) { users = [...users.filter(user=>user.id !== result.user.id), result.user]; renderUsers(); }
      resetUserForm();$('usersStatus').textContent=result.message;
      if(id===currentAccount?.id){currentAccount=await endpoint('GET','me');$('accountLabel').textContent=currentAccount.name+' · '+labels[currentAccount.role];}
      await loadUsers();
      updateDirectory();
    } catch(e) { $('usersStatus').textContent=e.message; }
    finally { $('userSave').disabled=false; $('userPassword').value=''; }
  };
  if ($('passwordResetForm')) $('passwordResetForm').onsubmit = async event => {
    event.preventDefault(); const button = event.submitter; button.disabled=true;
    try { await window.identity.updateUser({password:$('newPassword').value}); $('newPassword').value=''; $('passwordResetDialog').close(); await initCloudSync(); }
    catch { $('resetStatus').textContent='Não foi possível alterar a senha. Solicite um novo link de recuperação.'; }
    finally { button.disabled=false; }
  };
  function setMonth(value) { month=value; if ($('agendaMonth')) $('agendaMonth').value=value.slice(5,7); if ($('agendaYear')) $('agendaYear').value=value.slice(0,4); }
  function resetEditor() {
    if ($('appointmentId')) $('appointmentId').value='';
    if ($('appointmentFormTitle')) $('appointmentFormTitle').textContent='Novo compromisso';
    if ($('appointmentBody')) $('appointmentBody').value='';
    if ($('appointmentDay')) $('appointmentDay').value=selected;
    if ($('appointmentPriority')) $('appointmentPriority').value='normal';
    if ($('appointmentSave')) $('appointmentSave').textContent='Adicionar compromisso';
    if ($('appointmentCancel')) $('appointmentCancel').hidden=true;
  }
  async function syncAgenda() {
    const gen = generation, req = ++requestId;
    if ($('agendaStatus')) $('agendaStatus').textContent='Carregando compromissos…';
    try {
      const rows = await endpoint('GET','appointments?month='+month);
      if (gen !== generation || req !== requestId) return;
      appointments=rows; if ($('agendaStatus')) $('agendaStatus').textContent=''; renderCalendar(); renderDay();
    } catch(e) { if (gen === generation && req === requestId && $('agendaStatus')) $('agendaStatus').textContent=e.message + ' Use Atualizar para tentar novamente.'; }
  }
  const retry = document.createElement('button'); retry.type='button'; retry.textContent='Atualizar'; retry.onclick=syncAgenda;
  $('agendaStatus')?.after(retry);
  if ($('agendaOpen')) $('agendaOpen').onclick = () => {
    if ($('agendaScope')) $('agendaScope').textContent = 'Agenda compartilhada entre toda a equipe. Todos os usuários podem adicionar, editar e excluir compromissos.';
    if ($('agendaOwnerLabel')) $('agendaOwnerLabel').hidden=false;
    setMonth(month); resetEditor(); $('agendaDialog')?.showModal(); syncAgenda();
  };
  function changeMonth(offset) {
    const date = new Date(month+'-01T12:00:00'); date.setMonth(date.getMonth()+offset);
    if (date.getFullYear()<1900 || date.getFullYear()>9999) return;
    setMonth(localDay(date).slice(0,7)); selected=month+'-01'; appointments=[]; resetEditor(); renderCalendar(); renderDay(); syncAgenda();
  }
  if ($('monthPrevious')) $('monthPrevious').onclick = () => changeMonth(-1);
  if ($('monthNext')) $('monthNext').onclick = () => changeMonth(1);
  function selectMonth() {
    const year = Number($('agendaYear')?.value);
    if (!Number.isInteger(year) || year<1900 || year>9999) { if ($('agendaStatus')) $('agendaStatus').textContent='Informe um ano de 1900 a 9999.'; return; }
    setMonth(String(year).padStart(4,'0')+'-'+$('agendaMonth')?.value); selected=month+'-01'; appointments=[]; resetEditor(); renderCalendar(); renderDay(); syncAgenda();
  }
  if ($('agendaYear')) $('agendaYear').onchange=selectMonth;
  if ($('agendaMonth')) $('agendaMonth').onchange=selectMonth;
  if ($('agendaToday')) $('agendaToday').onclick=()=>{ selected=localDay(new Date());setMonth(selected.slice(0,7));resetEditor();syncAgenda(); };
  if ($('agendaOwner')) $('agendaOwner').onchange=()=>{renderCalendar();renderDay();};
  function visibleAppointments() { const owner = $('agendaOwner')?.value; return appointments.filter(a=>!owner || a.owner_id===owner); }
  function renderCalendar() {
    const container=$('calendarDays'); if (!container) return; container.replaceChildren();
    const [year,monthNumber]=month.split('-').map(Number);
    const offset=new Date(year,monthNumber-1,1).getDay(), count=new Date(year,monthNumber,0).getDate();
    for(let i=0;i<offset;i++){ const blank=document.createElement('span');blank.className='calendar-blank';container.append(blank); }
    const visible=visibleAppointments();
    for(let day=1;day<=count;day++){
      const date=month+'-'+String(day).padStart(2,'0'); const entries=visible.filter(a=>a.day===date);
      const button=document.createElement('button');button.type='button';button.className='calendar-cell';
      button.classList.toggle('selected',date===selected); button.classList.toggle('today',date===localDay(new Date()));
      button.setAttribute('aria-pressed',String(date===selected));button.setAttribute('aria-label',`${day} de ${months[monthNumber-1]} de ${year}, ${entries.length} compromisso(s)`);
      const number=document.createElement('strong');number.textContent=day;button.append(number);
      for(const entry of entries.slice(0,2)){const marker=document.createElement('span');marker.className='calendar-marker priority-'+entry.priority;marker.textContent=entry.time+' '+entry.body;button.append(marker);}
      if(entries.length>2){const more=document.createElement('small');more.textContent=`+${entries.length-2} compromissos`;button.append(more);}
      button.onclick=()=>{selected=date;resetEditor();renderCalendar();renderDay();};container.append(button);
    }
  }
  function renderDay() {
    if ($('selectedDate')) $('selectedDate').textContent=new Date(selected+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
    const container=$('dayAppointments'); if (!container) return; container.replaceChildren();const entries=visibleAppointments().filter(a=>a.day===selected);
    if(!entries.length){const empty=document.createElement('p');empty.className='org-empty';empty.textContent='Nenhum compromisso nesta data. Organize seu dia no campo abaixo.';container.append(empty);}
    for(const entry of entries){
      const card=document.createElement('article');card.className='appointment-card priority-'+entry.priority;
      const heading=document.createElement('strong');heading.textContent=`${entry.time} · ${priorityLabels[entry.priority]}`;
      const content=document.createElement('p');content.className='appointment-text';content.textContent=entry.body;
      const author=document.createElement('small');author.textContent=`${entry.owner_name || 'Equipe'}${labels[entry.owner_role] ? ' · ' + labels[entry.owner_role] : ''}`;card.append(heading,content,author);
      if(role){
        const actions=document.createElement('div');actions.className='appointment-actions';
        const edit=document.createElement('button');edit.type='button';edit.textContent='Editar';edit.onclick=()=>{
          $('appointmentId').value=entry.id;$('appointmentDay').value=entry.day;$('appointmentTime').value=entry.time;$('appointmentPriority').value=entry.priority;$('appointmentBody').value=entry.body;
          $('appointmentFormTitle').textContent='Editar compromisso';$('appointmentSave').textContent='Salvar alterações';$('appointmentCancel').hidden=false;$('appointmentBody').focus();
        };
        const remove=document.createElement('button');remove.type='button';remove.textContent='Excluir';remove.onclick=async()=>{
          if(!confirm('Excluir este compromisso da agenda compartilhada?'))return;
          remove.disabled=true;
          try{
            await endpoint('DELETE','appointments/'+entry.id);
            appointments = appointments.filter(a => a.id !== entry.id);
            if($('appointmentId').value===entry.id)resetEditor();
            renderCalendar();renderDay();
            await syncAgenda();
          }
          catch(e){$('agendaStatus').textContent=e.message;remove.disabled=false;}
        };actions.append(edit,remove);card.append(actions);
      }container.append(card);
    }
  }
  if ($('appointmentCancel')) $('appointmentCancel').onclick=resetEditor;
  if ($('appointmentForm')) $('appointmentForm').onsubmit=async event=>{
    event.preventDefault();if(saving)return;saving=true;$('appointmentSave').disabled=true;
    const id=$('appointmentId').value;
    const payload={day:$('appointmentDay').value,time:$('appointmentTime').value,priority:$('appointmentPriority').value,body:$('appointmentBody').value};
    try{
      const saved = await endpoint(id?'PUT':'POST','appointments'+(id?'/'+id:''),payload);
      if (id) {
        appointments = appointments.map(a => a.id === id ? { ...a, ...payload, ...(saved || {}) } : a);
      } else if (saved && saved.id) {
        appointments = [...appointments, saved];
      }
      selected=payload.day;setMonth(selected.slice(0,7));resetEditor();
      renderCalendar();renderDay();
      await syncAgenda();
    }catch(e){$('agendaStatus').textContent=e.message;}
    finally{saving=false;$('appointmentSave').disabled=false;}
  };
  setInterval(()=>{if(role && $('agendaDialog')?.open && !document.hidden && !saving)syncAgenda();},30000);
})();
