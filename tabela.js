/* util */
const $ = s => document.querySelector(s);

/* ===== Store simples ===== */
const store = {
  get api(){ return localStorage.getItem('api') || 'http://localhost:3000'; },
  set api(v){ localStorage.setItem('api', v); },

  get token(){ return localStorage.getItem('token') || ''; },
  set token(v){ v ? localStorage.setItem('token', v) : localStorage.removeItem('token'); },

  get user(){ try{return JSON.parse(localStorage.getItem('user')||'null')}catch{ return null } },
  set user(v){ v ? localStorage.setItem('user', JSON.stringify(v)) : localStorage.removeItem('user'); },

  get disciplinas(){ try{ return JSON.parse(localStorage.getItem('disciplinasAluno') || '[]'); }catch{ return []; } },
  set disciplinas(list){ localStorage.setItem('disciplinasAluno', JSON.stringify(list||[])); },

  get profDisciplinas(){ try{ return JSON.parse(localStorage.getItem('disciplinasProfessor') || '[]'); }catch{ return []; } },
  set profDisciplinas(list){ localStorage.setItem('disciplinasProfessor', JSON.stringify(list||[])); },
};

(function bindApiField(){
  const field = $('#apiUrl'); const save = $('#saveApi');
  if (!field) return;
  field.value = store.api;
  save?.addEventListener('click', ()=>{ store.api = field.value.trim(); alert('API salva.'); });
})();

function authHeader(){ const h = {}; if (store.token) h['Authorization'] = 'Bearer ' + store.token; return h; }
async function api(path, method='GET', body, contentType='application/json'){
  const headers = { ...authHeader() };
  let payload;
  if (body!=null){ if (contentType) headers['Content-Type']=contentType; payload = contentType==='application/json' ? JSON.stringify(body) : body; }
  const url = (store.api||'') + path;
  const res = await fetch(url, { method, headers, body: payload });
  const txt = await res.text();
  let data=null; try{ data = txt? JSON.parse(txt):null; } catch { data = { raw: txt }; }
  if (!res.ok) throw new Error((data && data.error) || res.statusText);
  return data;
}

/* catálogo fixo para rótulos */
const CATALOG = ["Português","Inglês","Artes","Educação Física","Matemática","Biologia","Física","Química","Filosofia","Geografia","História","Sociologia"];
const norm = s => (s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

/* =================== LOGIN PAGES (aluno e prof) =================== */
(function loginPages(){
  const form = document.querySelector('form#loginForm');
  if (!form) return;

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form).entries());
    try{
      const data = await api('/login','POST', f);
      store.token = data.token;
      store.user  = data.usuario;

      // pós-login: sincroniza caches (usa endpoints /me/* abaixo)
      if (data.usuario.tipo==='aluno'){
        try{
          const list = await api('/me/disciplinas','GET');
          store.disciplinas = list; // [{id,nome}]
        }catch{}
        location.href = 'portal_aluno.html';
      } else {
        try{
          const list = await api('/me/prof-disciplinas','GET');
          store.profDisciplinas = list; // [{id,nome}]
        }catch{}
        location.href = 'professor.html';
      }
    }catch(err){
      alert('Erro ao entrar: ' + err.message);
    }
  });
})();

/* =================== PÁGINA DO ALUNO =================== */
(function aluno(){
  if (document.body.dataset.page !== 'aluno') return;

  const userPill = $('#userPill');
  const selectDisc = $('#disciplinaSelect');
  const listSessoesBtn = $('#listSessoes');
  const sessoesList = $('#sessoesList');
  const notifBtn = $('#loadNotifs');
  const notifList = $('#notifList');
  const log = x => { const c = $('#console'); if (c) c.textContent = JSON.stringify(x, null, 2); };

  function renderUser(){ userPill?.textContent = store.user ? `${store.user.nome} — ${store.user.tipo}` : 'Deslogado'; }
  renderUser();

  async function syncAlunoDisciplinas(){
    // tenta buscar do backend; se falhar, usa cache existente
    try{
      const list = await api('/me/disciplinas','GET'); // [{id,nome}]
      store.disciplinas = list;
    }catch{}
    renderSelectAluno();
  }

  function renderSelectAluno(){
    if (!selectDisc) return;
    selectDisc.innerHTML = '';
    const cached = store.disciplinas; // [{id,nome}]
    const map = new Map(cached.map(d => [norm(d.nome), d.id]));
    const head = document.createElement('option'); head.value=''; head.textContent='Selecione a disciplina…'; selectDisc.appendChild(head);
    CATALOG.forEach(name=>{
      const op = document.createElement('option'); const id = map.get(norm(name));
      op.textContent = id ? name : `${name} (não inscrito)`; op.dataset.name = name; op.value = id || '';
      selectDisc.appendChild(op);
    });
    const extras = cached.filter(d => !CATALOG.some(n=>norm(n)===norm(d.nome)));
    if (extras.length){
      const og = document.createElement('optgroup'); og.label='Outras';
      extras.forEach(d=>{ const o=document.createElement('option'); o.value=d.id; o.textContent=d.nome; og.appendChild(o); });
      selectDisc.appendChild(og);
    }
  }

  $('#logoutBtn')?.addEventListener('click', ()=>{ store.token=''; store.user=null; location.href='pg_inicial.html'; });

  // inscrição manual por ID (se houver um campo oculto de id)
  $('#inscreverForm')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const { disciplinaId } = Object.fromEntries(new FormData(e.target).entries());
    await api(`/disciplinas/${disciplinaId}/inscrever`,'POST',{});
    const d = await api(`/disciplinas/${disciplinaId}`,'GET');
    const arr = store.disciplinas; if (!arr.find(x=>x.id===d.id)) arr.push({id:d.id,nome:d.nome}); store.disciplinas = arr;
    renderSelectAluno(); alert(`Inscrito em: ${d.nome}`); log(d);
  });

  // agendar sessão (usa disciplinaId válida)
  $('#agendarForm')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const fd = new FormData(e.target); const payload = Object.fromEntries(fd.entries());
    const opt = selectDisc.options[selectDisc.selectedIndex]; const chosenId = opt.value; const chosenName = opt.dataset.name || opt.textContent;
    if (!chosenId) return alert(`Você ainda não está inscrito em "${chosenName}".`);
    payload.disciplinaId = chosenId; payload.duracaoMin = Number(payload.duracaoMin||60);
    const s = await api('/sessoes','POST', payload); alert('Sessão agendada.'); log(s);
    listSessoesBtn?.click();
  });

  listSessoesBtn?.addEventListener('click', async ()=>{
    const list = await api('/sessoes','GET');
    renderList(sessoesList,list,true); log(list);
  });
  notifBtn?.addEventListener('click', async ()=>{
    const list = await api('/notificacoes','GET'); renderNotif(notifList,list); log(list);
  });

  function renderList(container, list, alunoPodeEditar){
    container.innerHTML = !list?.length ? '<div class="muted">Sem sessões</div>' : '';
    list?.forEach(s=>{
      const el = document.createElement('div'); el.className='item';
      el.innerHTML = `<div><b>${s.dataISO} ${s.hora}</b> — <span>${s.status}</span></div>
      <div style="font-size:12px;color:#577999">id: <code>${s.id}</code> | disciplina: <code>${s.disciplinaId}</code> | duração: ${s.duracaoMin} min</div>
      <div class="row" style="margin-top:8px; ${alunoPodeEditar?'':'display:none'}">
        <button class="btn secondary" data-edit>Editar</button><button class="btn danger" data-cancel>Cancelar</button>
      </div>`;
      el.querySelector('[data-edit]')?.addEventListener('click', async ()=>{
        const dataISO = prompt('Nova data (YYYY-MM-DD)', s.dataISO) || s.dataISO;
        const hora = prompt('Nova hora (HH:MM)', s.hora) || s.hora;
        const dur = Number(prompt('Nova duração (min)', s.duracaoMin) || s.duracaoMin);
        await api(`/sessoes/${s.id}`,'PUT',{ dataISO, hora, duracaoMin: dur }); alert('Sessão atualizada.'); listSessoesBtn.click();
      });
      el.querySelector('[data-cancel]')?.addEventListener('click', async ()=>{
        if (!confirm('Cancelar sessão?')) return; await api(`/sessoes/${s.id}`,'DELETE'); alert('Sessão cancelada.'); listSessoesBtn.click();
      });
      container.appendChild(el);
    });
  }
  function renderNotif(container, list){
    container.innerHTML = !list?.length ? '<div class="muted">Sem notificações</div>' : '';
    list?.forEach(n=>{
      const el = document.createElement('div'); el.className='item';
      el.innerHTML = `<div>${n.texto}</div>
        <div style="font-size:12px;color:#577999">${new Date(n.data).toLocaleString()} — ${n.lida?'lida':'nova'}</div>
        <div style="margin-top:8px"><button class="btn secondary">Marcar como lida</button></div>`;
      el.querySelector('button')?.addEventListener('click', async ()=>{ await api(`/notificacoes/${n.id}/lida`,'POST',{}); notifBtn.click(); });
      container.appendChild(el);
    });
  }

  // boot
  (async ()=>{ await syncAlunoDisciplinas(); })();
})();

/* =================== PÁGINA DO PROFESSOR =================== */
(function professor(){
  if (document.body.dataset.page !== 'professor') return;

  const userPill = $('#userPill');
  const selCreate = $('#discCatalogCreate');  // criar disciplina
  const selMat    = $('#discSelectMat');      // adicionar material
  const selShare  = $('#discSelectShare');    // compartilhar
  const selView   = $('#discSelectView');     // ver disciplina
  const log = x => { const c = $('#console'); if (c) c.textContent = JSON.stringify(x, null, 2); };

  function renderUser(){ userPill?.textContent = store.user ? `${store.user.nome} — ${store.user.tipo}` : 'Deslogado'; }
  renderUser();

  async function syncProfDisciplinas(){
    try{
      const list = await api('/me/prof-disciplinas','GET'); // [{id,nome}]
      store.profDisciplinas = list;
    }catch{}
    renderProfSelects();
  }

  function renderProfSelects(){
    const cached = store.profDisciplinas; // [{id,nome}]
    const map = new Map(cached.map(d => [norm(d.nome), d.id]));

    function fillFixed(sel, withHeader=true){
      if (!sel) return;
      sel.innerHTML = '';
      if (withHeader){ const h=document.createElement('option'); h.value=''; h.textContent='Selecione a disciplina…'; sel.appendChild(h); }
      CATALOG.forEach(name=>{
        const id = map.get(norm(name));
        const o = document.createElement('option');
        o.value = id || '';
        o.dataset.name = name;
        o.textContent = id ? name : `${name} (não criada)`;
        sel.appendChild(o);
      });
      const extras = cached.filter(d => !CATALOG.some(n=>norm(n)===norm(d.nome)));
      if (extras.length){
        const og=document.createElement('optgroup'); og.label='Outras';
        extras.forEach(d=>{ const o=document.createElement('option'); o.value=d.id; o.textContent=d.nome; og.appendChild(o); });
        sel.appendChild(og);
      }
    }
    fillFixed(selCreate, false);
    fillFixed(selMat, true);
    fillFixed(selShare, true);
    fillFixed(selView, true);
  }

  $('#logoutBtn')?.addEventListener('click', ()=>{ store.token=''; store.user=null; location.href='pg_inicial.html'; });

  // Criar disciplina (do catálogo)
  $('#criarDisc')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const nome = selCreate.options[selCreate.selectedIndex]?.dataset?.name || '';
    if (!nome) return alert('Selecione a disciplina.');
    const payload = { nome, descricao: (new FormData(e.target).get('descricao')||'') };
    const d = await api('/disciplinas','POST', payload);
    const arr = store.profDisciplinas; if (!arr.find(x=>x.id===d.id)) arr.push({id:d.id, nome:d.nome}); store.profDisciplinas = arr;
    renderProfSelects(); alert('Disciplina criada/confirmada.'); log(d);
  });

  // Adicionar material
  $('#addMat')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const vals = Object.fromEntries(new FormData(e.target).entries());
    const { titulo, tipo='arquivo', conteudo } = vals;
    const opt = selMat.options[selMat.selectedIndex];
    const disciplinaId = opt?.value; const name = opt?.dataset?.name || opt?.textContent;
    if (!disciplinaId) return alert(`"${name}" ainda não foi criada. Crie ou importe primeiro.`);
    const m = await api(`/disciplinas/${disciplinaId}/materiais`,'POST',{ titulo, tipo, conteudo });
    alert('Material adicionado.'); log(m);
  });

  // Compartilhar materiais (mock)
  $('#shareMat')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const opt = selShare.options[selShare.selectedIndex];
    const disciplinaId = opt?.value; const name = opt?.dataset?.name || opt?.textContent;
    if (!disciplinaId) return alert(`"${name}" ainda não foi criada. Crie ou importe primeiro.`);
    const r = await api(`/disciplinas/${disciplinaId}/compartilhar`,'POST',{});
    alert('Materiais compartilhados.'); log(r);
  });

  // Ver disciplina
  $('#verDisc')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const opt = selView.options[selView.selectedIndex];
    const disciplinaId = opt?.value; const name = opt?.dataset?.name || opt?.textContent;
    if (!disciplinaId) return alert(`"${name}" ainda não foi criada. Crie ou importe primeiro.`);
    const d = await api(`/disciplinas/${disciplinaId}`,'GET'); log(d);
  });

  // Sessões do professor
  $('#listSessoes')?.addEventListener('click', async ()=>{
    const list = await api('/sessoes','GET');
    const wrap = $('#sessoesList'); wrap.innerHTML = !list?.length ? '<div class="muted">Sem sessões</div>' : '';
    list?.forEach(s=>{
      const el = document.createElement('div'); el.className='item';
      el.innerHTML = `<div><b>${s.dataISO} ${s.hora}</b> — <span>${s.status}</span></div>
        <div style="font-size:12px;color:#577999">id: <code>${s.id}</code> | disciplina: <code>${s.disciplinaId}</code> | duração: ${s.duracaoMin} min</div>`;
      wrap.appendChild(el);
    });
  });

  // boot
  (async ()=>{ await syncProfDisciplinas(); })();
})();
