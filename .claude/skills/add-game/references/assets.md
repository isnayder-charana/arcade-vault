# Assets y niveles externos

Algunas referencias traen más que `game.js`: spritesheets, sonidos o niveles en otro archivo (por ejemplo `04-arkanoid` tiene `assets/` y `levels.js`).

## Imágenes y sonidos

- Se copian a `public/games/<id>/`, manteniendo los nombres originales salvo que choquen. Se sirven como `/games/<id>/<archivo>`.
- Nunca se importan desde `references/` ni se modifican allí.
- Las imágenes se cargan dentro del motor con `new Image()`. El motor no empieza el loop hasta que estén cargadas, o dibuja un fallback mientras tanto. El spec dice cuál.
- Los mapas de sprites (`spritesheet.js` o similar) se portan a TypeScript dentro de `lib/engines/<id>/`.
- Si el arte de la referencia es de un juego comercial, no se copia: se redibuja con formas vectoriales neón, como ASTEROIDES.
- Sonido: fuera de alcance por defecto. Si el usuario lo quiere, es una decisión explícita del spec, y respeta la pausa y el `destroy()` (parar y soltar los audios).

## Niveles

- `levels.js` se porta a `lib/engines/<id>/levels.ts` con tipos explícitos.
- Los niveles son datos del motor, no de Supabase.
- El nivel actual llega al HUD con `onStats({ level })`.

## Riesgo que el spec debe recoger

Una carga lenta de assets no puede dejar el loop en marcha sin imagen ni bloquear la pausa. Mitigación: estado de carga dentro del motor y `destroy()` que funciona en cualquier momento, también durante la carga.
