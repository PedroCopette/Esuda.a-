// ==========================
// server.js - API principal
// ==========================

import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import pkg from "pg";
import path from "path";
import { fileURLToPath } from "url";

const { Pool } = pkg;
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.use(cors());
app.use(express.static(__dirname));
app.use(express.json({ limit: '1mb' }));

// ==========================
// Conexão com PostgreSQL
// ==========================
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool
  .connect()
  .then(() => console.log("✅ Conectado ao PostgreSQL com sucesso!"))
  .catch((err) => {
    console.error("❌ Falha ao conectar ao PostgreSQL:", err.message);
    process.exit(1);
  });

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

// ==========================
// Helpers
// ==========================
function sign(user) {
  return jwt.sign({ id: user.id, tipo: user.tipo }, JWT_SECRET, { expiresIn: '7d' });
}

async function q(sql, params) {
  const { rows } = await pool.query(sql, params);
  return rows;
}

function auth(req, res, next) {
  const a = req.headers.authorization || '';
  const token = a.startsWith('Bearer ') ? a.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'auth required' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'invalid token' });
  }
}

// ==========================
// Catálogo fixo de disciplinas
// ==========================
const CATALOG = [
  'Português', 'Inglês', 'Artes', 'Educação Física', 'Matemática', 'Biologia',
  'Física', 'Química', 'Filosofia', 'Geografia', 'História', 'Sociologia'
];

const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function ensureCatalogForProfessor(professorId) {
  const existentes = await q('SELECT id, nome FROM disciplina WHERE professor_id=$1', [professorId]);
  const map = new Map(existentes.map(d => [norm(d.nome), d.id]));
  for (const name of CATALOG) {
    if (!map.has(norm(name))) {
      await q(
        'INSERT INTO disciplina (nome, descricao, professor_id) VALUES ($1,$2,$3)',
        [name, name, professorId]
      );
    }
  }
}

async function enrollAlunoInAll(alunoId) {
  await q(`
    INSERT INTO aluno_disciplina (aluno_id, disciplina_id)
    SELECT $1, d.id
    FROM disciplina d
    WHERE NOT EXISTS (
      SELECT 1 FROM aluno_disciplina ad
      WHERE ad.aluno_id=$1 AND ad.disciplina_id=d.id
    )
  `, [alunoId]);
}

// ==========================
// Rotas de autenticação
// ==========================
app.post('/signup', async (req, res) => {
  try {
    const { nome, email, senha, tipo } = req.body || {};
    if (!nome || !email || !senha || !['aluno', 'professor'].includes(tipo))
      return res.status(400).json({ error: 'dados inválidos' });

    const p = await q(
      'INSERT INTO pessoa (nome,email,senha) VALUES ($1,$2,$3) RETURNING id,nome,email',
      [nome, email, senha]
    );
    const pessoa = p[0];
    if (tipo === 'aluno') await q('INSERT INTO aluno (id) VALUES ($1)', [pessoa.id]);
    else await q('INSERT INTO professor (id) VALUES ($1)', [pessoa.id]);

    res.json({ ok: true, id: pessoa.id });
  } catch (e) {
    if (String(e.message).includes('duplicate key'))
      return res.status(409).json({ error: 'email já cadastrado' });
    console.error(e);
    res.status(500).json({ error: 'erro ao cadastrar' });
  }
});

app.post('/login', async (req, res) => {
  try {
    const { email, senha } = req.body || {};
    const p = await q('SELECT id,nome,email,senha FROM pessoa WHERE email=$1', [email]);
    if (!p.length || p[0].senha !== (senha || ''))
      return res.status(401).json({ error: 'credenciais inválidas' });

    const pessoa = p[0];
    let tipo = null;
    if ((await q('SELECT 1 FROM aluno WHERE id=$1', [pessoa.id])).length) tipo = 'aluno';
    if ((await q('SELECT 1 FROM professor WHERE id=$1', [pessoa.id])).length) tipo = tipo || 'professor';
    if (!tipo) return res.status(400).json({ error: 'pessoa sem papel' });

    if (tipo === 'aluno') await enrollAlunoInAll(pessoa.id);

    const token = sign({ id: pessoa.id, tipo });
    res.json({
      token,
      usuario: { id: pessoa.id, nome: pessoa.nome, email: pessoa.email, tipo }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro no login' });
  }
});

// ==========================
// Disciplinas
// ==========================
app.post('/disciplinas', auth, async (req, res) => {
  try {
    if (req.user.tipo !== 'professor')
      return res.status(403).json({ error: 'apenas professor' });
    const { nome, descricao } = req.body || {};
    if (!nome) return res.status(400).json({ error: 'nome obrigatório' });
    const d = await q(
      'INSERT INTO disciplina (nome,descricao,professor_id) VALUES ($1,$2,$3) RETURNING id,nome,descricao',
      [nome, descricao || null, req.user.id]
    );
    res.json(d[0]);
  } catch (e) {
    if (String(e.message).includes('duplicate key')) {
      const d = await q('SELECT id,nome FROM disciplina WHERE nome=$1', [req.body.nome]);
      return res.status(200).json(d[0]);
    }
    console.error(e);
    res.status(500).json({ error: 'erro ao criar disciplina' });
  }
});

app.get('/disciplinas/:id', async (req, res) => {
  const d = await q('SELECT id,nome,descricao,professor_id FROM disciplina WHERE id=$1', [req.params.id]);
  if (!d.length) return res.status(404).json({ error: 'não encontrada' });
  res.json(d[0]);
});

app.post('/disciplinas/:id/inscrever', auth, async (req, res) => {
  try {
    if (req.user.tipo !== 'aluno')
      return res.status(403).json({ error: 'apenas aluno' });
    await q(
      'INSERT INTO aluno_disciplina (aluno_id,disciplina_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [req.user.id, req.params.id]
    );
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro ao inscrever' });
  }
});

// ==========================
// Materiais
// ==========================
app.post('/disciplinas/:id/materiais', auth, async (req, res) => {
  try {
    if (req.user.tipo !== 'professor')
      return res.status(403).json({ error: 'apenas professor' });
    const { titulo, tipo } = req.body || {};
    if (!titulo || !tipo)
      return res.status(400).json({ error: 'titulo/tipo obrigatórios' });
    const m = await q(`
      INSERT INTO material (titulo,tipo,excluir,disciplina_id)
      VALUES ($1,$2,false,$3)
      RETURNING id,titulo,tipo,disciplina_id
    `, [titulo, tipo, req.params.id]);
    res.json(m[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro ao adicionar material' });
  }
});

app.post('/disciplinas/:id/compartilhar', auth, async (req, res) => {
  res.json({ ok: true, message: 'Materiais compartilhados (mock).' });
});

// ==========================
// Sessões
// ==========================
// ==========================
// Sessões
// ==========================
app.post('/sessoes', auth, async (req, res) => {
  try {
    if (req.user.tipo !== 'aluno')
      return res.status(403).json({ error: 'apenas aluno' });
    const { dataISO, hora, duracaoMin, disciplinaId } = req.body || {};
    if (!dataISO || !hora || !duracaoMin || !disciplinaId)
      return res.status(400).json({ error: 'dados obrigatórios' });

    const s = await q(`
      INSERT INTO sessao_estudo (data,horario,duracao,aluno_id,disciplina_id)
      VALUES ($1,$2,make_interval(mins => $3),$4,$5)
      RETURNING id, data, horario, duracao, aluno_id, disciplina_id
    `, [dataISO, hora, Number(duracaoMin), req.user.id, disciplinaId]);

    const out = s[0];
    res.json({
      id: out.id,
      dataISO: String(out.data),
      hora: String(out.horario).slice(0, 5),
      duracaoMin: Number(duracaoMin),
      disciplinaId: out.disciplina_id,
      status: 'agendada'
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro ao agendar sessão' });
  }
});


// ==========================
// Listar Sessões
// ==========================
// ==========================
// Listar Sessões
// ==========================
// ==========================
// Listar Sessões
// ==========================
app.get('/sessoes', auth, async (req, res) => {
  try {
    if (req.user.tipo === 'aluno') {
      const list = await q(`
        SELECT
          s.id,
          s.data,
          s.horario,
          EXTRACT(EPOCH FROM s.duracao)/60 AS duracao_min,
          s.disciplina_id,
          d.nome AS disciplina_nome
        FROM sessao_estudo s
        JOIN disciplina d ON d.id = s.disciplina_id
        WHERE s.aluno_id = $1
        ORDER BY s.data, s.horario
      `, [req.user.id]);
      return res.json(list);
    } else {
      const list = await q(`
        SELECT
          s.id,
          s.data,
          s.horario,
          EXTRACT(EPOCH FROM s.duracao)/60 AS duracao_min,
          s.disciplina_id,
          d.nome AS disciplina_nome
        FROM sessao_estudo s
        JOIN disciplina d ON d.id = s.disciplina_id
        WHERE d.professor_id = $1
        ORDER BY s.data, s.horario
      `, [req.user.id]);
      return res.json(list);
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro ao listar sessões' });
  }
});



// ==========================
// Atualizar / Excluir Sessão
// ==========================
app.put('/sessoes/:id', auth, async (req, res) => {
  try {
    if (req.user.tipo !== 'aluno')
      return res.status(403).json({ error: 'apenas aluno' });
    const { dataISO, hora, duracaoMin } = req.body || {};
    const r = await q(`
      UPDATE sessao_estudo
      SET data = COALESCE($1,data),
          horario = COALESCE($2,horario),
          duracao = COALESCE(make_interval(mins => $3), duracao)
      WHERE id=$4 AND aluno_id=$5
      RETURNING *
    `, [dataISO || null, hora || null, duracaoMin || null, req.params.id, req.user.id]);
    if (!r.length) return res.status(404).json({ error: 'não encontrada' });
    res.json(r[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'erro ao atualizar sessão' });
  }
});


app.delete('/sessoes/:id', auth, async (req, res) => {
  await q('DELETE FROM sessao_estudo WHERE id=$1 AND aluno_id=$2', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

// ==========================
// Notificações (mock)
// ==========================
app.get('/notificacoes', auth, async (req, res) => {
  const demo = [
    { id: 1, texto: 'Lembrete: sessão hoje', data: new Date(), lida: false },
    { id: 2, texto: 'Material novo em Matemática', data: new Date(), lida: true }
  ];
  res.json(demo);
});
app.post('/notificacoes/:id/lida', auth, (req, res) => res.json({ ok: true }));

// ==========================
// Rotas pessoais
// ==========================
app.get('/me/prof-disciplinas', auth, async (req, res) => {
  if (req.user.tipo !== 'professor') return res.status(403).json({ error: 'apenas professor' });
  const list = await q('SELECT id, nome FROM disciplina WHERE professor_id=$1 ORDER BY nome', [req.user.id]);
  res.json(list);
});

app.get('/me/disciplinas', auth, async (req, res) => {
  if (req.user.tipo !== 'aluno') return res.status(403).json({ error: 'apenas aluno' });
  const list = await q(`
    SELECT d.id, d.nome
    FROM aluno_disciplina ad
    JOIN disciplina d ON d.id = ad.disciplina_id
    WHERE ad.aluno_id = $1
    ORDER BY d.nome
  `, [req.user.id]);
  res.json(list);
});

// ==========================
// Start do servidor
// ==========================
app.listen(PORT, () => console.log('🚀 API ON http://localhost:' + PORT));
