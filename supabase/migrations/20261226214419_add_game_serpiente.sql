-- SPEC 11: añade SERPIENTE al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('serpiente', 'SERPIENTE', 'Come, crece y no te muerdas la cola.', 'Una serpiente de neón, un tablero cerrado y fruta por todas partes. Cada bocado te hace más larga y cada cinco, más rápida. Un solo choque termina la partida.', 'ARCADE', 'cover-serpiente', 'green', 4, true, 200000);
