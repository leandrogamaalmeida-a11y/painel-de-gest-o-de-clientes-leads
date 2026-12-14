(() => {
  const dialog=document.createElement('dialog');dialog.id='contractsDialog';dialog.className='organization-dialog users-dialog no-print';dialog.setAttribute('aria-labelledby','contractsTitle');
  dialog.innerHTML=`<header class="org-header"><div><span class="org-eyebrow">DOCUMENTOS DO CLIENTE</span><h2 id="contractsTitle">Contratos em PDF</h2></div><button type="button" id="contractsClose">Fechar ×</button></header><div class="org-content"><p id="contractsClient" class="org-muted"></p><p class="org-muted">Documentos vinculados ao cliente. Envie PDFs de até 10 MB.</p><div id="contractsList"></div><form id="contractForm" class="org-form"><label>Arquivar contrato<input type="file" id="contractFile" accept="application/pdf,.pdf" required></label><p id="contractNotice" class="org-muted"></p><button type="submit" id="contractUpload" class="org-primary">Enviar contrato PDF</button></form><p id="contractsStatus" role="status" aria-live="polite"></p><button type="button" id="contractsRetry">Atualizar lista</button></div>`;
  document.body.append(dialog);
  const $=id=>document.getElementById(id);
  let activeLead=null,generation=0,loading=0,uploading=false;
  async function raw(path,options={}) {
    const headers={...(options.headers || {})};if(authToken)headers.Authorization='Bearer '+authToken;
    const response=await fetch('/api/contracts'+path,{...options,headers});
    if(response.status===401){showLogin('Sessão expirada. Entre novamente.');throw new Error('Não autorizado.');}
    if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error || 'Não foi possível acessar o contrato.');}
    return response;
  }
  async function load() {
    if(!activeLead)return;const gen=generation,req=++loading;
    $('contractsStatus').textContent='Carregando contratos…';
    try{
      const rows=await (await raw('?lead='+encodeURIComponent(activeLead.id))).json();
      if(gen!==generation || req!==loading)return;
      $('contractsList').replaceChildren();$('contractsStatus').textContent='';
      if(!rows.length)$('contractsList').textContent='Nenhum contrato arquivado para este cliente.';
      for(const entry of rows){
        const row=document.createElement('div');row.className='contract-file';
        const details=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small');
        name.textContent=entry.filename;info.textContent=`${(entry.size_bytes/1024/1024).toLocaleString('pt-BR',{maximumFractionDigits:2})} MB · ${new Date(entry.created_at).toLocaleDateString('pt-BR')}`;
        details.append(name,info);const actions=document.createElement('div');actions.className='contract-actions';
        const download=document.createElement('button');download.type='button';download.textContent='Baixar PDF';
        download.onclick=async()=>{
          const current=generation;download.disabled=true;
          try{
            const file=await (await raw('/'+entry.id)).blob();if(current!==generation)return;
            const url=URL.createObjectURL(file),anchor=document.createElement('a');anchor.href=url;anchor.download=entry.filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
          }catch(e){if(current===generation)$('contractsStatus').textContent=e.message;}
          finally{download.disabled=false;}
        };
        const remove=document.createElement('button');remove.type='button';remove.textContent='Excluir';remove.className='org-danger';
        remove.onclick=async()=>{
          if(!confirm('Excluir o contrato '+entry.filename+'?'))return;const current=generation;remove.disabled=true;
          try{await raw('/'+entry.id,{method:'DELETE'});if(current===generation)await load();}
          catch(e){if(current===generation)$('contractsStatus').textContent=e.message;remove.disabled=false;}
        };actions.append(download);if(!['pos_vendas','admin_pos_vendas'].includes(role))actions.append(remove);row.append(details,actions);$('contractsList').append(row);
      }
    }catch(e){if(gen===generation && req===loading)$('contractsStatus').textContent=e.message;}
  }
  window.openContracts=id=>{
    if(!['admin','vendedor','pos_vendas','admin_pos_vendas'].includes(role))return;
    const lead=globalLeads.find(l=>l.id===id);if(!lead)return;
    generation++;activeLead=lead;$('contractForm').reset();$('contractsList').replaceChildren();
    $('contractsClient').textContent=lead.cliente+' · '+(lead.projeto || 'Projeto');
    const post=['pos_vendas','admin_pos_vendas'].includes(role);$('contractForm').hidden=false;$('contractForm').style.display='';
    const closed=lead.isFechado===true || lead.condicao==='Fechado' || (post && lead.postSalesCreated===true);
    $('contractFile').disabled=!closed;$('contractUpload').disabled=!closed || uploading;
    $('contractNotice').textContent=closed?'Você pode arquivar mais de um contrato neste projeto.':'Marque o projeto como fechado para enviar contratos. Os documentos anteriores continuam disponíveis.';
    if(!dialog.open)dialog.showModal();load();
  };
  $('contractsClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{generation++;activeLead=null;$('contractFile').value='';});
  $('contractsRetry').onclick=load;
  $('contractForm').onsubmit=async event=>{
    event.preventDefault();if(uploading || !activeLead)return;
    const file=$('contractFile').files[0];if(!file)return;
    if(!/\.pdf$/i.test(file.name) || file.size>10*1024*1024){$('contractsStatus').textContent='Selecione um PDF de até 10 MB.';return;}
    uploading=true;const gen=generation,leadId=activeLead.id;$('contractUpload').disabled=true;$('contractsStatus').textContent='Arquivando contrato…';
    try{
      await raw('?lead='+encodeURIComponent(leadId),{method:'POST',headers:{'Content-Type':'application/pdf','X-File-Name':encodeURIComponent(file.name)},body:file});
      if(gen===generation){$('contractForm').reset();await load();$('contractsStatus').textContent='Contrato arquivado.';}
    }catch(e){if(gen===generation)$('contractsStatus').textContent=e.message;}
    finally{uploading=false;if(gen===generation)$('contractUpload').disabled=false;}
  };
  window.addEventListener('chat-role-change',()=>{
    generation++;activeLead=null;if(dialog.open)dialog.close();$('contractForm').reset();$('contractsList').replaceChildren();$('contractsClient').textContent='';$('contractsStatus').textContent='';
  });
})();
