-- Aparelhos que pediram avisos (Web Push). Um por navegador/celular.
CREATE TABLE push (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  prefs TEXT NOT NULL,      -- JSON: { contas, eventos, hora, tz, nome }
  criado TEXT NOT NULL,
  ultimo_resumo TEXT        -- dia (AAAA-MM-DD) do último resumo, pra não mandar duas vezes
);
