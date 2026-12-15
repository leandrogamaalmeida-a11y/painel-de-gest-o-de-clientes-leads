(() => {
  const root = document.createElement('nav');
  root.className = 'organization-nav no-print'; root.hidden = true;
  root.setAttribute('aria-label', 'Organização da equipe');
  root.innerHTML = `<button type="button" id="agendaOpen"><i class="fa-regular fa-calendar" aria-hidden="true"></i> Agenda</button><button type="button" id="usersOpen" hidden>Usuários</button><span id="accountLabel"></span><button type="button" id="accountLogout">Sair</button>`;
  document.body.prepend(root);
  const dialogs = document.createElement('div');
  dialogs.innerHTML = `
  <dialog id="agendaDialog" class="organization-dialog no-print" aria-labelledby="agendaTitle">
    <header class="org-header"><div><span class="org-eyebrow">ORGANIZAÇÃO DA EQUIPE</span><h2 id="agendaTitle">Agenda de compromissos</h2></div><button type="button" data-close="agendaDialog" aria-label="Fechar agenda">Fechar ×</button></header>
    <div class="org-content"><p id="agendaScope" class="org-muted"></p>
      <div class="calendar-toolbar"><button type="button" id="monthPrevious" aria-label="Mês anterior">‹</button><label>Mês<select id="agendaMonth"></select></label><label>Ano<input type="number" id="agendaYear" min="1900" max="9999"></label><button type="button" id="monthNext" aria-label="Próximo mês">›</button><button type="button" id="agendaToday">Hoje</button><label id="agendaOwnerLabel">Agenda<select id="agendaOwner"><option value="">Toda a equipe</option></select></label></div>
      <p id="agendaStatus" role="status" aria-live="polite"></p>
      <div class="agenda-layout"><section><div class="calendar-week" aria-hidden="true"><span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span></div><div id="calendarDays" class="calendar-grid" aria-label="Dias do mês"></div><p class="priority-legend"><span class="priority-baixa">Baixa</span><span class="priority-normal">Normal</span><span class="priority-alta">Alta</span><span class="priority-urgente">Urgente</span></p></section>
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
  if ($('agendaMonth')) months.forEach((name,index) =>$('agendaMonth').add(new Option(name,String(index+1).padStart(2,'0'))));

  function fillSelect(select, entries, first) {
    if (!select) return;
    const previous = select.value;
    if (typeof select.add === 'function') {
      select.replaceChildren();
      for (const [value,label] of [...first,...entries]) select.add(new Option(label,value));
      if ([...select.options].some(o => o.value === previous)) select.value = previous;
      return;
    }
    select.replaceChildren();
    const isDesignerList = select.id === 'projetistaInput';
    for (const [value,label] of entries) {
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

  window.refreshOwnerOptions = () => {
    fillSelect($('projetistaInput'),users.filter(u=>u.role==='projetista' && u.active !== false).map(u=>[u.id,u.name]),[['','Sem projetista definido']]);
    fillSelect($('leadOwner'),users.filter(u=>u.role==='vendedor').map(u=>[u.id,u.name + (u.active === false ? ' (inativo)' : '')]),[['','Administração']]);
  };
  window.refreshOriginOptions = (savedOrigin) => {
    const select = $('origemInput');
    if (!select || typeof select.add !== 'function') return;
    const previous = select.value;
    const owner = role === 'vendedor' ? currentAccount : users.find(u=>u.id === $('leadOwner')?.value);
    const registeredOwner = users.find(user => user.id === owner?.id);
    const platform = owner?.role === 'vendedor' ? (registeredOwner?.platform ?? owner.platform)?.trim() : '';
    const origins = ['Porta', platform || 'Google', 'Parceiro', 'Indicação'];
    const entries = [...new Set(origins)];
    if (savedOrigin && !entries.includes(savedOrigin)) entries.push(savedOrigin);
    select.replaceChildren(...entries.map(value => { const option = new Option(value,value); if (value === platform || value === savedOrigin) option.dataset.platform='true'; return option; }));
    if (entries.includes(savedOrigin || previous)) select.value = savedOrigin || previous;
    else select.value = 'Porta';
    const filter = $('originFilter');
    fillSelect(filter,[...new Set(['Porta','Google','Parceiro','Indicação',...users.map(u=>u.platform).filter(Boolean),currentAccount?.platform,...globalLeads.map(l=>l.origem)].filter(Boolean))].map(value=>[value,value]),[['','Todas as Origens']]);
  };
  $('leadOwner')?.addEventListener('change',()=>window.refreshOriginOptions());
  function updatePlatformField() { if ($('userPlatformField') && $('userRole'))$('userPlatformField').hidden = $('userRole').value !== 'vendedor'; }$('userRole')?.addEventListener('change',updatePlatformField);
  function updateDirectory() {
    window.refreshOriginOptions();
    const sellers = users.filter(u=>u.role==='vendedor').map(u=>[u.id,u.name + (u.active === false ? ' (inativo)' : '')]);
    fillSelect($('sellerFilter'), sellers,[['','Todos os vendedores'],['administracao','Administração']]);
    window.refreshOwnerOptions();
    fillSelect($('agendaOwner'), users.map(u=>[u.id,`${u.name} · ${labels[u.role]}`]),[['','Toda a equipe'],['administracao','Administração (acesso original)']]);
  }
  async function loadUsers() {
    const gen = generation;
    const list = await endpoint('GET','users');
    if (gen !== generation) return;
    users = list; renderUsers(); updateDirectory();
  }
  function renderUsers() {
    if (!$('usersList')) return;
    $('usersList').replaceChildren();
    if (!users.length) $('usersList').textContent = 'Nenhuma conta individual criada. Cadastre a primeira conta acima.';
    for (const user of users) {
      const row = document.createElement('div'); row.className = 'org-user';
      const details = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = user.name;
      const desc = document.createElement('p'); desc.textContent = `${user.email || ''} · ${labels[user.role]}${user.platform ? ' · '+user.platform : ''} · ${user.active ? 'Ativo' : 'Inativo'}`;
      details.append(name,desc); row.append(details);
      if (['admin','admin_pos_vendas'].includes(role)) {
        const actions = document.createElement('div'); actions.className='org-user-actions';
        const edit = document.createElement('button'); edit.type='button'; edit.textContent='Editar';
        edit.onclick=()=>{
          $('userForm').reset(); $('userId').value=user.id; $('userName').value=user.name; $('userEmail').value=user.email; $('userRole').value=user.role; $('userPlatform').value=user.platform \vert{}\vert{} ''; updatePlatformField();$('userPassword').required=false; $('userPasswordLabel').textContent='Nova senha (opcional)';$('userFormTitle').textContent='Editar usuário'; $('userSave').textContent='Salvar alterações'; $('userCancel').hidden=false; $('userName').focus();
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
    if ($('usersOpen'))$('usersOpen').hidden = !['admin','admin_pos_vendas'].includes(role);
    if ($('usersIntro'))$('usersIntro').textContent = role === 'admin_pos_vendas' ? 'Gerencie as contas de pós-vendas. Os clientes fechados e o acompanhamento são compartilhados somente com este setor.' : 'Gerencie as contas de vendas e crie acessos para pós-vendas. O acompanhamento de pós-vendas fica restrito ao próprio setor.';
    generation++; requestId++; users=[]; appointments=[]; updateDirectory();
    root.hidden = !role;
    if ($('accountLabel'))$('accountLabel').textContent = currentAccount ? `${currentAccount.name} · ${labels[role]}` : '';
    for (const id of ['agendaDialog','usersDialog']) if ($(id)?.open)$(id).close();
    $('appointmentForm')?.reset(); resetUserForm(); if ($('appointmentId')) $('appointmentId').value = '';$('usersList')?.replaceChildren(); $('dayAppointments')?.replaceChildren();$('calendarDays')?.replaceChildren();
    if (role) loadUsers().catch(() => { if ($('usersStatus'))$('usersStatus').textContent='Não foi possível carregar os usuários. Abra novamente para tentar.'; });
  }
  window.addEventListener('account-role-change', handleRoleSync);
  window.addEventListener('chat-role-change', handleRoleSync);
  setInterval(() => { if (['admin','admin_pos_vendas'].includes(role) && $('usersDialog')?.open && !$('userSave')?.disabled && !document.hidden) loadUsers().catch(() => {}); }, 15000);
  if ($('accountLogout'))$('accountLogout').onclick = logout;
