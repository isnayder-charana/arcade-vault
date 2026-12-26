-- SPEC 10: añade REBOTE al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('rebote', 'REBOTE', 'Devuelve la pelota y derriba el muro bloque a bloque.', 'Una pala, una pelota y un muro de neón. Elige el ángulo de cada rebote, rompe todos los bloques y no dejes caer la pelota. Cada muro llega más rápido que el anterior.', 'ARCADE', 'cover-rebote', 'yellow', 3, true, 1000000);
