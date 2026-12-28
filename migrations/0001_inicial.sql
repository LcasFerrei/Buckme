-- Uma linha só: o estado inteiro do app em JSON, com versão pra detectar edição em dois aparelhos.
CREATE TABLE dados (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  versao INTEGER NOT NULL,
  json TEXT,
  atualizado TEXT
);
INSERT INTO dados (id, versao) VALUES (1, 0);

-- Senhas erradas por IP, pra travar quem ficar chutando.
CREATE TABLE tentativas (
  ip TEXT PRIMARY KEY,
  qtd INTEGER NOT NULL,
  expira INTEGER NOT NULL
);
