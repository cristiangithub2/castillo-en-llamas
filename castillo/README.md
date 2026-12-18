# Castillo en Llamas

Juego de roles ocultos con la baraja española (tipo Mafia). Esta app es el panel del Dios: maneja la partida desde un celular.

## Comandos

```bash
npm install          # instalar dependencias (la primera vez o cuando cambia package.json)
npm run dev          # servidor local para desarrollar
npm test             # tests del motor de reglas
npm run build        # app instalable (PWA) en dist/, para publicar en Vercel
npm run build:artifact  # todo en un solo dist/index.html, para compartir como archivo
npm run preview      # probar el build de producción en local
```

## Estructura

- `src/engine/` — motor de reglas puro, sin pantallas (se reutiliza para el multijugador)
  - `roles.ts` catálogo de roles · `tipos.ts` modelo de datos · `motor.ts` reducer `aplicar(estado, accion)`
  - `info.ts` información real y falsa · `victoria.ts` condiciones de victoria · `consultas.ts` helpers
  - `motor.test.ts` tests con Vitest
- `src/ui/` — pantallas en React (Inicio, Reglas, Preparación, Noche, Día, Grimorio)
- `public/` — íconos de la app

## Publicar

1. Subir el proyecto a GitHub.
2. En Vercel: *Add New → Project*, importar el repositorio y tocar *Deploy* (Vercel detecta Vite solo).
3. Cada `git push` a `main` vuelve a publicar automáticamente.
