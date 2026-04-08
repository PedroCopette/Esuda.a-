# 📌 Sistema de Gerenciamento de Eventos

Projeto desenvolvido para gerenciamento de eventos e participantes, com backend em Node.js e frontend simples utilizando Vite.

---

## 🚀 Tecnologias Utilizadas

- Node.js
- Express
- JavaScript (ES6+)
- Vite (frontend)
- HTML5 + CSS3
- Banco de dados SQL

---

## 📂 Estrutura do Projeto


├── app.js # Configuração principal do app
├── server.js # Inicialização do servidor
├── tabela.js # Lógica de manipulação de dados
├── tabelas.sql # Script do banco de dados
├── index.html # Interface principal
├── styles.css # Estilos da aplicação
├── vite.config.js # Configuração do Vite
├── package.json # Dependências e scripts
├── .env # Variáveis de ambiente
├── .gitignore # Arquivos ignorados no git


---

## ⚙️ Como executar o projeto

### 1. Clonar o repositório


git clone <url-do-repositorio>


### 2. Instalar dependências


npm install


### 3. Configurar variáveis de ambiente

Crie um arquivo `.env` com base no exemplo:


PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=eventos


---

### 4. Rodar o servidor


node server.js


---

### 5. Rodar o frontend (Vite)


npm run dev


---

## 🗄️ Banco de Dados

Execute o arquivo:


tabelas.sql


No seu banco de dados para criar as tabelas necessárias.

---

## 📌 Funcionalidades

- ✔️ Criar eventos  
- ✔️ Listar eventos  
- ✔️ Atualizar eventos  
- ✔️ Deletar eventos  
- ✔️ Gerenciar participantes  

---

## 🧪 Testes

Você pode testar a API utilizando:

- Postman
- Insomnia
- Ou diretamente pelo frontend

---

## 📎 Scripts disponíveis


npm run dev # Inicia frontend com Vite
npm start # Inicia backend (se configurado)


---

## 👨‍💻 Autor

Projeto desenvolvido para fins acadêmicos.

---

## 📄 Licença

Este projeto é de uso educacional.
