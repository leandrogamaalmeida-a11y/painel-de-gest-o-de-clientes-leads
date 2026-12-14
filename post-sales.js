(() => {
  const $ = id => document.getElementById(id);
  const stages = ['Em conferência','Em fabricação','Em montagem','Em assessoria','Assistência'];
  const colors = ['#475569','#b45309','#1d4ed8','#7e22ce','#0f766e','#be123c'];
  function colorStage(select) {
    for(const option of select.options) option.style.color=colors[stages.indexOf(option.value)+1] || colors[0];
    select.style.color=colors[stages.indexOf(select.value)+1] || colors[0];select.style.borderColor=select.style.color;
  }
  const originalHeaders = $('tableBody').closest('table').querySelector('thead').innerHTML;
  const originalButton = $('newClientButton').innerHTML;
  const style = document.createElement('style');
  style.textContent = `body.role-pos-vendas #newClientButton { display: flex !important; }
    body.role-pos-vendas #statusFilter, body.role-pos-vendas #originFilter { display:none; }
    .post-actions button.post-icon {width:32px;height:32px;padding:6px;display:inline-flex;align-items:center;justify-content:center;background:#eff6ff;color:#2563eb}
    .post-actions button.post-delete {background:#fef2f2;color:#dc2626}
    .post-actions button:hover {filter:brightness(.94)}
    .post-actions button:focus-visible {outline:2px solid #334155;outline-offset:2px}
    .post-category-card {text-align:left;border-top:3px solid var(--category-color);cursor:pointer}
    .post-category-card[aria-pressed=true] {outline:2px solid var(--category-color);outline-offset:2px}
    .post-category-card span,.post-category-card h3 {color:var(--category-color)}
    .post-field {display:grid;gap:6px;font-size:13px;font-weight:600;margin-bottom:12px}
    .post-field input,.post-field select,.post-field textarea,.post-inline {border:1px solid #cbd5e1;border-radius:7px;padding:8px;background:#f8fafc;max-width:100%;font:inherit}
    .post-dates[hidden] {display:none}
    .post-dates {display:grid;gap:10px;padding:14px;background:#f8fafc;border-radius:10px;margin:12px 0}
    .post-dates label {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:13px}
    .post-actions {display:flex;gap:10px;flex-wrap:wrap}.post-actions button {padding:8px;border-radius:7px;background:#fef3c7;color:#78350f}
    .post-table-cell {padding:12px 8px;vertical-align:top}.post-table-cell small {display:block;margin-top:6px;color:#64748b}
    #postSalesDialog {padding:0;width:min(640px,94vw);border:0;border-radius:16px;max-height:90vh}
    #postSalesDialog::backdrop {background:#0f172a99} #postSalesForm {padding:24px}
    #postSalesDialog header {padding:18px 24px;background:#1e293b;color:white;display:flex;justify-content:space-between}
    #postSalesDialog h2 {font-weight:700} @media print {.post-actions {display:none}}`;
  document.head.append(style);
  const dialog = document.createElement('dialog'); dialog.id = 'postSalesDialog'; dialog.setAttribute('aria-labelledby','postSalesTitle');
  dialog.innerHTML = `<header><h2 id="postSalesTitle">Novo Cliente</h2><button type="button" id="postClose">Fechar ×</button></header><form id="postSalesForm">
    <input id="postId" type="hidden">
    <label class="post-field">Nome do cliente<input id="postCliente" required maxlength="2000"></label>
    <label class="post-field">Contato<input id="postContato" required maxlength="2000"></label>
    <label class="post-field">Situação do projeto<select id="postSituacao"></select></label>
    <div id="postDates" class="post-dates"></div>
    <label class="post-field">Projeto<input id="postProjeto" required maxlength="2000"></label>
    <label class="post-field">Tipo<select id="postTipo"></select></label>
    <label class="post-field">Valor final vendido<input id="postValor" maxlength="2000"></label>
    <label class="post-field">Observação<textarea id="postObservacao" maxlength="2000" rows="3"></textarea></label>
    <label class="post-field">Montador responsável<input id="postMontador" maxlength="2000"></label>
    <p id="postError" role="status" class="text-red-700 mb-3"></p><div class="post-actions"><button id="postSave" type="submit">Salvar cliente</button><button id="postCancel" type="button">Cancelar</button></div></form>`;
  document.body.append(dialog);
  $('postTipo').innerHTML = $('tipoInput').innerHTML;
  stages.forEach(stage => $('postSituacao').add(new Option(stage,stage)));
  const filterLabel=document.createElement('label');filterLabel.className='flex items-center gap-2 text-xs font-medium text-slate-600';filterLabel.textContent='Categoria:';
  const categoryFilter=document.createElement('select');categoryFilter.id='postCategoryFilter';categoryFilter.className='post-inline';categoryFilter.setAttribute('aria-label','Filtrar categoria do pós-vendas');
  categoryFilter.add(new Option('Todas as categorias',''));stages.forEach(stage=>categoryFilter.add(new Option(stage,stage)));
  filterLabel.append(categoryFilter);$('statusFilter').parentElement.before(filterLabel);
  categoryFilter.onchange=()=>window.renderPostSales();
  colorStage(categoryFilter);categoryFilter.addEventListener('change',()=>colorStage(categoryFilter));
  let generation = 0;
  const summary = document.createElement('div'); summary.id='postSummary';summary.className='grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6';
  $('summaryCards').before(summary);
  const stageDialog = document.createElement('dialog');stageDialog.id='postStageDialog';stageDialog.className='organization-dialog users-dialog';
  stageDialog.innerHTML='<form id="postStageForm" class="org-content org-form"><h2>Alterar situação do projeto</h2><p id="postStageLabel"></p><label>Data da etapa<input id="postStageDate" type="date" min="1900-01-01" max="9999-12-31" required></label><p>A data fica registrada na agenda e pode ser editada ou excluída por lá.</p><p id="postStageError" role="status"></p><button id="postStageSave" class="org-primary" type="submit">Salvar situação e data</button><button id="postStageCancel" type="button">Cancelar</button></form>';
  document.body.append(stageDialog);
  let pendingStage = null;
  $('postStageCancel').onclick=()=>stageDialog.close();
  stageDialog.addEventListener('close',()=>{pendingStage=null;});
  $('postStageForm').onsubmit=async event=>{
    event.preventDefault();if(!pendingStage)return;
    $('postStageSave').disabled=true;
    try{await update(pendingStage.id,{situacao:pendingStage.stage,stageDate:$('postStageDate').value});stageDialog.close();}
    catch(e){$('postStageError').textContent=e.message;}
    finally{$('postStageSave').disabled=false;}
  };
  window.updatePostSalesKPIs=()=>{
    summary.replaceChildren();
    for(const [index,label] of ['Total registrados',...stages].entries()){
      const card=document.createElement('button');card.type='button';card.className='post-category-card bg-white p-3.5 rounded-xl shadow-sm border border-slate-200';card.style.setProperty('--category-color',colors[index]);card.setAttribute('aria-pressed',String(categoryFilter.value===(index?label:'')));card.onclick=()=>{categoryFilter.value=index?label:'';window.renderPostSales();};
      const title=document.createElement('span');title.className='text-[11px] font-semibold uppercase text-slate-500';title.textContent=label;
      const count=document.createElement('h3');count.className='text-2xl font-bold text-slate-900 mt-1';count.textContent=index?globalLeads.filter(l=>l.situacao===label).length:globalLeads.length;
      card.append(title,count);summary.append(card);
    }
    const monthly=document.createElement('div');monthly.className='bg-emerald-50 p-3.5 rounded-xl border border-emerald-200';
    const title=document.createElement('span');title.className='text-[11px] font-semibold uppercase text-emerald-800';title.textContent='Total de vendas do mês · '+currentMonth+'/'+currentYear;
    const value=document.createElement('h3');value.id='postMonthlySales';value.className='text-2xl font-bold text-emerald-900 mt-1';
    value.textContent=getLeadsForCurrentPeriod().reduce((total,lead)=>total+parseCurrencyToNumber(lead.valorFinal),0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
    monthly.append(title,value);summary.append(monthly);
  };
  window.configurePostSales = () => {
    generation++;
    const post = ['pos_vendas','admin_pos_vendas'].includes(role);
    filterLabel.hidden=!post;filterLabel.style.display=post?'':'none';categoryFilter.value='';$('statusFilter').parentElement.style.display=post?'none':'';$('originFilter').parentElement.style.display=post?'none':'';summary.style.display=post?'':'none';$('summaryCards').style.display=post?'none':'';
    document.body.classList.toggle('role-pos-vendas',post);
    $('newClientButton').innerHTML = post ? '<i class="fa-solid fa-user-plus"></i> Novo Cliente' : originalButton;
    const head = $('tableBody').closest('table').querySelector('thead');
    head.innerHTML = post ? '<tr class="bg-slate-800 text-white">'+['Cliente','Contato','Situação do projeto','Projeto','Tipo','Valor final vendido','Observação','Montador responsável','Ações'].map(label=>'<th class="p-3">'+label+'</th>').join('')+'</tr>' : originalHeaders;
    if(dialog.open) dialog.close();if(stageDialog.open)stageDialog.close();
  };
  function renderDates() {
    colorStage($('postSituacao'));
    const lead=globalLeads.find(l=>l.id===$('postId').value);
    const changed=!lead || $('postSituacao').value!==lead.situacao;
    $('postDates').replaceChildren();$('postDates').hidden=!changed;
    if(!changed)return;
    const label=document.createElement('label');label.textContent='Data: '+$('postSituacao').value;
    const input=document.createElement('input');input.id='postStageInput';input.type='date';input.min='1900-01-01';input.max='9999-12-31';input.required=true;
    label.append(input);$('postDates').append(label);
    const hint=document.createElement('p');hint.textContent='Esta data vai para a agenda. Edite ou exclua o registro pela agenda.';$('postDates').append(hint);
  }
  $('postSituacao').onchange=renderDates;
  window.openPostSales = id => {
    const lead = globalLeads.find(l=>l.id===id) || {};
    $('postSalesForm').reset();$('postId').value=id || '';
    for(const [field,key] of Object.entries({postCliente:'cliente',postContato:'contato',postProjeto:'projeto',postTipo:'tipo',postValor:'valorFinal',postMontador:'montador',postObservacao:'postObservacao'})) if(lead[key]) $(field).value=lead[key];
    $('postSituacao').value=lead.situacao || stages[0];
    renderDates();$('postError').textContent='';
    $('postSalesTitle').textContent=id?'Editar cliente':'Novo Cliente';dialog.showModal();
  };
  $('postClose').onclick=$('postCancel').onclick=()=>dialog.close();
  async function update(id, patch) {
    await api('PATCH','/'+encodeURIComponent(id),patch);
    await loadLeads();
  }
  window.renderPostSales = () => {
    window.updatePostSalesKPIs();
    const body=$('tableBody');body.replaceChildren();
    const query=$('searchInput').value.toLowerCase();
    const leads=globalLeads.filter(l=>(!categoryFilter.value || l.situacao===categoryFilter.value) && [l.cliente,l.projeto,l.montador,l.situacao,l.postObservacao].some(v=>(v || '').toLowerCase().includes(query)));
    $('emptyState').classList.toggle('hidden',!!leads.length);
    for(const lead of leads) {
      const row=document.createElement('tr');
      function cell(text) {const td=document.createElement('td');td.className='post-table-cell';if(text)td.textContent=text;row.append(td);return td;}
      cell(lead.cliente);
      const contact = cell();
      const contactContent = document.createElement('div'); contactContent.className = 'flex items-center gap-2';
      const phoneLabel = document.createElement('span'); phoneLabel.textContent = lead.contato || '-';
      contactContent.append(phoneLabel);
      const rawPhone = String(lead.contato || '').replace(/\D/g, '');
      const phone = rawPhone.length === 10 || rawPhone.length === 11 ? '55' + rawPhone : rawPhone;
      if (/^[1-9]\d{9,14}$/.test(phone)) {
        const whatsapp = document.createElement('a');
        whatsapp.href = 'https://wa.me/' + phone;
        whatsapp.target = '_blank'; whatsapp.rel = 'noopener noreferrer';
        whatsapp.title = 'Abrir WhatsApp'; whatsapp.setAttribute('aria-label', 'Abrir WhatsApp de ' + (lead.cliente || 'cliente'));
        whatsapp.className = 'bg-emerald-500 hover:bg-emerald-600 text-white p-1.5 rounded-lg shadow-sm transition-all text-xs inline-flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
        const icon = document.createElement('i'); icon.className = 'fa-brands fa-whatsapp text-sm'; icon.setAttribute('aria-hidden', 'true');
        whatsapp.append(icon); contactContent.append(whatsapp);
      }
      contact.append(contactContent);
      const status=cell();const select=document.createElement('select');select.className='post-inline';select.setAttribute('aria-label','Situação de '+lead.cliente);
      select.add(new Option('Selecione a situação',''));stages.forEach(stage=>select.add(new Option(stage,stage)));select.value=lead.situacao || '';select.style.color=colors[stages.indexOf(lead.situacao)+1] || colors[0];select.style.borderColor=select.style.color;colorStage(select);
      select.onchange=()=>{
        const stage=select.value;select.value=lead.situacao || '';if(!stage)return;
        pendingStage={id:lead.id,stage};$('postStageForm').reset();$('postStageLabel').textContent=lead.cliente+' · '+stage;$('postStageError').textContent='';stageDialog.showModal();$('postStageDate').focus();
      };status.append(select);
      cell(lead.projeto);cell(lead.tipo);cell(lead.valorFinal || '-');
      const observation=document.createElement('textarea');observation.className='post-inline';observation.value=lead.postObservacao || '';observation.maxLength=2000;observation.rows=2;observation.setAttribute('aria-label','Observação de '+lead.cliente);
      observation.onchange=async()=>{observation.disabled=true;try{await update(lead.id,{postObservacao:observation.value});}catch(e){showToast(e.message,'error');observation.disabled=false;}};cell().append(observation);
      const installer=document.createElement('input');installer.className='post-inline';installer.value=lead.montador || '';installer.maxLength=2000;installer.setAttribute('aria-label','Montador responsável de '+lead.cliente);
      installer.onchange=async()=>{installer.disabled=true;try{await update(lead.id,{montador:installer.value});}catch(e){showToast(e.message,'error');installer.disabled=false;}};cell().append(installer);
      const actions=cell();actions.classList.add('post-actions');
      function action(label,icon,handler,extra='') {const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label+' de '+lead.cliente);button.className='post-icon '+extra;const glyph=document.createElement('i');glyph.className='fa-solid '+icon;glyph.setAttribute('aria-hidden','true');button.append(glyph);button.onclick=handler;actions.append(button);}
      action('Documentos','fa-file-pdf',()=>window.openContracts(lead.id));
      action('Editar','fa-pen-to-square',()=>window.openPostSales(lead.id));
      if(lead.postSalesCreated) action('Excluir','fa-trash-can',()=>window.deletePostSales(lead.id),'post-delete');
      body.append(row);
    }
  };
  window.deletePostSales=async id=>{
    if(!confirm('Excluir este cliente?'))return;
    try{await api('DELETE','/'+encodeURIComponent(id));await loadLeads();}catch(e){showToast(e.message,'error');}
  };
  $('postSalesForm').onsubmit=async event=>{
    event.preventDefault();const gen=generation;const id=$('postId').value || 'post_'+crypto.randomUUID();
    const existing=globalLeads.find(l=>l.id===id);const today=new Date().toISOString().slice(0,10);
    const payload={cliente:$('postCliente').value.toUpperCase(),contato:$('postContato').value,projeto:$('postProjeto').value.toUpperCase(),tipo:$('postTipo').value,valorFinal:$('postValor').value,montador:$('postMontador').value,situacao:$('postSituacao').value,postObservacao:$('postObservacao').value};
    if($('postStageInput'))payload.stageDate=$('postStageInput').value;
    if(!existing)Object.assign(payload,{dataEntrada:today,ano:today.slice(0,4),mes:today.slice(5,7)});
    $('postSave').disabled=true;$('postError').textContent='';
    try{await api(existing?'PATCH':'PUT','/'+encodeURIComponent(id),payload);if(gen!==generation)return;dialog.close();await loadLeads();showToast('Cliente salvo.');}
    catch(e){$('postError').textContent=e.message;}
    finally{$('postSave').disabled=false;}
  };
  window.configurePostSales();
})();
