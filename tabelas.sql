-- =========================
-- TABELA PESSOA
-- =========================
CREATE TABLE IF NOT EXISTS pessoa (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(100) NOT NULL
);

-- =========================
-- TABELA ALUNO
-- =========================
CREATE TABLE IF NOT EXISTS aluno (
    id INTEGER PRIMARY KEY,
    FOREIGN KEY (id) REFERENCES pessoa(id) ON DELETE CASCADE
);

-- =========================
-- TABELA PROFESSOR
-- =========================
CREATE TABLE IF NOT EXISTS professor (
    id INTEGER PRIMARY KEY,
    FOREIGN KEY (id) REFERENCES pessoa(id) ON DELETE CASCADE
);

-- =========================
-- TABELA DISCIPLINA
-- =========================
CREATE TABLE IF NOT EXISTS disciplina (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao TEXT,
    professor_id INTEGER NOT NULL,
    FOREIGN KEY (professor_id) REFERENCES professor(id) ON DELETE CASCADE
);

-- =========================
-- TABELA MATERIAL
-- =========================
CREATE TABLE IF NOT EXISTS material (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    tipo VARCHAR(50),
    excluir BOOLEAN DEFAULT FALSE,
    disciplina_id INTEGER NOT NULL,
    FOREIGN KEY (disciplina_id) REFERENCES disciplina(id) ON DELETE CASCADE
);

-- =========================
-- TABELA SESSAO_ESTUDO
-- =========================
CREATE TABLE IF NOT EXISTS sessao_estudo (
    id SERIAL PRIMARY KEY,
    data DATE NOT NULL,
    horario TIME NOT NULL,
    duracao INTERVAL,
    aluno_id INTEGER NOT NULL,
    disciplina_id INTEGER NOT NULL,
    FOREIGN KEY (aluno_id) REFERENCES aluno(id) ON DELETE CASCADE,
    FOREIGN KEY (disciplina_id) REFERENCES disciplina(id) ON DELETE CASCADE
);

-- =========================
-- RELACIONAMENTO N:N (Aluno - Disciplina)
-- =========================
CREATE TABLE IF NOT EXISTS aluno_disciplina (
    aluno_id INTEGER NOT NULL,
    disciplina_id INTEGER NOT NULL,
    PRIMARY KEY (aluno_id, disciplina_id),
    FOREIGN KEY (aluno_id) REFERENCES aluno(id) ON DELETE CASCADE,
    FOREIGN KEY (disciplina_id) REFERENCES disciplina(id) ON DELETE CASCADE
);
