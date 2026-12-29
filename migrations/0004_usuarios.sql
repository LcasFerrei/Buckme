-- Contas de usuário. Cada pessoa tem os próprios dados, Google e avisos.
-- A conta nasce pelo site (e-mail + senha) ou, no futuro, pelo WhatsApp (só o telefone; a senha vem depois, se quiser usar o site).
CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT UNIQUE,                     -- sempre em minúsculas; falta em conta criada pelo WhatsApp
  telefone TEXT UNIQUE,                  -- E.164 (+5585999998888): é por ele que o WhatsApp acha a conta
  telefone_ok INTEGER NOT NULL DEFAULT 0, -- 1 depois que o número for confirmado (o próprio WhatsApp confirma)
  senha TEXT,                            -- pbkdf2-sha256$iteracoes$sal$hash; falta em conta só do WhatsApp
  origem TEXT NOT NULL DEFAULT 'site',   -- site | whatsapp
  plano TEXT NOT NULL DEFAULT 'gratis',  -- pra quando entrarem os pagamentos
  plano_ate TEXT,
  sessoes INTEGER NOT NULL DEFAULT 0,    -- somar 1 derruba todas as sessões abertas (ex.: troca de senha)
  criado TEXT NOT NULL,
  CHECK (email IS NOT NULL OR telefone IS NOT NULL)
);

-- O estado do app de cada pessoa (mesmo formato da antiga tabela `dados`).
CREATE TABLE dados_usuario (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
  versao INTEGER NOT NULL DEFAULT 0,
  json TEXT,
  atualizado TEXT
);

-- Google por pessoa. As tabelas antigas eram de uma conta só e ainda não tinham sido usadas.
DROP TABLE google_eventos;
DROP TABLE google;
CREATE TABLE google (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
  refresh TEXT NOT NULL,
  acesso TEXT,
  acesso_expira INTEGER,
  email TEXT,
  calendario TEXT,
  vinculado TEXT,
  ultimo_sync TEXT
);
CREATE TABLE google_eventos (
  usuario_id INTEGER NOT NULL,
  id TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (usuario_id, id)
);

-- Avisos: cada aparelho é de uma pessoa. Os que já existiam ficam sem dono até alguém trazer os dados antigos.
ALTER TABLE push ADD COLUMN usuario_id INTEGER;
CREATE INDEX push_usuario ON push (usuario_id);

-- A tabela `dados` (id = 1) fica como estava: são os dados de antes das contas.
-- Quem souber a senha antiga (secret SENHA) traz eles pra própria conta; aí ela é esvaziada.
