const API = 'http://localhost:3000';

function loginHandler(tipo) {
  const form = document.querySelector('#loginForm');
  const msg = document.querySelector('#msg');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    msg.textContent = 'Entrando...';
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const r = await fetch(API+'/login',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data)
      });
      const j = await r.json();
      if(!r.ok) throw new Error(j.error);
      localStorage.setItem('token', j.token);
      localStorage.setItem('user', JSON.stringify(j.usuario));
      location.href = tipo==='aluno' ? 'portal_aluno.html' : 'portal_professor.html';
    } catch(err){ msg.textContent = 'Erro: '+err.message; }
  });
}

function logout(){ localStorage.clear(); location.href='index.html'; }

async function loadAlunoPortal(){
  const user = JSON.parse(localStorage.getItem('user')||'{}');
  if(!user.id) return location.href='login_aluno.html';
  document.querySelector('#logout').onclick = logout;
  const r = await fetch(API+'/sessoes',{headers:{Authorization:'Bearer '+localStorage.getItem('token')}});
  const s = await r.json();
  document.querySelector('#sess').innerHTML = s.map(x=>'<p>'+x.disciplinaid+' - '+x.dataISO+'</p>').join('');
}

async function loadProfessorPortal(){
  const user = JSON.parse(localStorage.getItem('user')||'{}');
  if(!user.id) return location.href='login_professor.html';
  document.querySelector('#logout').onclick = logout;
  const r = await fetch(API+'/me/prof-disciplinas',{headers:{Authorization:'Bearer '+localStorage.getItem('token')}});
  const s = await r.json();
  document.querySelector('#disc').innerHTML = s.map(x=>'<p>'+x.nome+'</p>').join('');
}
