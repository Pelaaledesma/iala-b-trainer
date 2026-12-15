# Balizamiento IALA B y luces RIPPA

Aplicación web interactiva para aprender, identificar y entrenar el **Sistema de Balizamiento Marítimo IALA Región B** y las **luces de buques según el RIPPA** (COLREG 1972). Funciona 100 % en el navegador: no hay backend, base de datos ni APIs externas.

## Contenido

- **Balizas:** catálogo de 12 marcas (laterales, canales preferidos, cardinales, peligro aislado, aguas navegables, marcas especiales y nuevo peligro). Cada una se ve de día o de noche, con control de velocidad 1x/2x y un osciloscopio que grafica la luz y la oscuridad del ciclo.
- **Luces de buques:** 17 situaciones de las Reglas 23 a 30 del RIPPA. Un deslizador de marcación aplica los arcos de visibilidad reglamentarios.
- **Simulador de canal:** vista cenital tipo carta electrónica. El buque entra desde el mar hacia puerto, con tres niveles de dificultad y evaluación inmediata de cada maniobra.
- **Examen:** identificación diurna, identificación nocturna (solo por el ritmo de la luz), decisión táctica y luces de buques. Guarda aciertos y racha en `localStorage`.

## Stack

React 18, TypeScript estricto, Vite y Tailwind CSS.

## Desarrollo

```bash
npm install
npm run dev       # servidor local
npm run build     # tsc && vite build, genera dist/
npm run preview   # sirve dist/ localmente
```

## Estructura

```
src/
  data/ialaBData.ts            catálogo de balizas y ritmos lumínicos
  data/rippaData.ts            luces de buques y arcos de visibilidad
  engine/lightEngine.ts        estado de cada luz a partir de performance.now()
  engine/scenario.ts           generación de escenarios y evaluación del simulador
  engine/storage.ts            progreso y estadísticas en localStorage
  components/BuoyVisualizer.tsx
  components/ShipLightsVisualizer.tsx
  components/TacticalChannelSim.tsx
  components/ExamMode.tsx
```

El estado de cada luz se calcula como función pura del tiempo de simulación, tomado con `performance.now()` dentro de un bucle `requestAnimationFrame`. Así no hay deriva acumulada como con `setInterval`.

## Despliegue en Render (Static Site)

1. En Render, elegí **New → Blueprint** y seleccioná este repositorio. Render lee `render.yaml`.
2. O creá un **Static Site** a mano con:
   - Build Command: `npm install && npm run build`
   - Publish Directory: `dist`
   - Rewrite `/*` → `/index.html`

`public/_redirects` es el formato de Netlify. En Render el rewrite lo aplica el bloque `routes` de `render.yaml`. Si el build falla por la versión de Node, definí `NODE_VERSION=20`.

## Aviso

Material didáctico. Los ritmos, períodos y luces están cargados a mano y no sustituyen las publicaciones náuticas oficiales ni el texto vigente del RIPPA.
