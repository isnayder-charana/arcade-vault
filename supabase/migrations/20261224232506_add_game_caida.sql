-- SPEC 09: añade CAÍDA al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.', 'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.', 'PUZZLE', 'cover-caida', 'magenta', 2, true, 10000000);
