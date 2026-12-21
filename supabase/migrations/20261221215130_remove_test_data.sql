-- SPEC 07: elimina los juegos sin motor, el seed y las puntuaciones de prueba.

-- 1. Juegos sin motor. El cascade borra sus puntuaciones.
delete from public.games where id <> 'asteroides';

-- 2. Puntuaciones de ejemplo de SPEC 06.
delete from public.scores where is_seed;

-- 3. Puntuaciones de prueba guardadas al verificar SPEC 06.
delete from public.scores where name = 'PRUEBA06';

-- 4. La columna ya no tiene uso.
alter table public.scores drop column is_seed;
