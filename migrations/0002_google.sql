-- Conta do Google vinculada (uma só): autorização e a agenda "Buckme" criada nela.
CREATE TABLE google (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  refresh TEXT NOT NULL,
  acesso TEXT,
  acesso_expira INTEGER,
  email TEXT,
  calendario TEXT,
  vinculado TEXT,
  ultimo_sync TEXT
);

-- O que já foi enviado pra agenda do Google (id do evento lá + resumo), pra só mandar o que mudou.
CREATE TABLE google_eventos (
  id TEXT PRIMARY KEY,
  hash TEXT NOT NULL
);
