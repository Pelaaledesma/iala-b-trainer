<h1 align="center">⚓ Balizamiento IALA B y luces RIPPA</h1>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-18-42a5f5?style=flat-square">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-estricto-3178c6?style=flat-square">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-build-646cff?style=flat-square">
  <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-CSS-38bdf8?style=flat-square">
  <img alt="Sin backend" src="https://img.shields.io/badge/backend-ninguno-66bb6a?style=flat-square">
  <img alt="Desplegado en Render" src="https://img.shields.io/badge/desplegado-Render-46e3b7?style=flat-square&logo=render&logoColor=black">
</p>

<p align="center">
  <a href="https://iala-b-trainer.onrender.com/"><b>🔗 Probalo online: iala-b-trainer.onrender.com</b></a>
</p>

<p align="center">
  <img src="docs/screenshot-balizas.png" alt="Catálogo de balizas: Cardinal Norte de noche, con osciloscopio del ciclo de luz" width="49%">
  <img src="docs/screenshot-simulador.png" alt="Simulador de canal con vista cenital y evaluación de maniobra" width="49%">
</p>

Aplicación web interactiva para aprender, identificar y entrenar el **Sistema de Balizamiento Marítimo IALA Región B** y las **luces de buques según el RIPPA** (COLREG 1972). Funciona 100 % en el navegador: no hay backend, base de datos ni APIs externas.

> **Demo:** [iala-b-trainer.onrender.com](https://iala-b-trainer.onrender.com/). Está en el plan gratuito de Render: si nadie lo visitó hace un rato, la primera carga puede tardar unos segundos en despertar.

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

La versión en producción corre en **https://iala-b-trainer.onrender.com/**. Para desplegar tu propia copia:

1. En Render, elegí **New → Blueprint** y seleccioná este repositorio. Render lee `render.yaml`.
2. O creá un **Static Site** a mano con:
   - Build Command: `npm install && npm run build`
   - Publish Directory: `dist`
   - Rewrite `/*` → `/index.html`

`public/_redirects` es el formato de Netlify. En Render el rewrite lo aplica el bloque `routes` de `render.yaml`. Si el build falla por la versión de Node, definí `NODE_VERSION=20`.

## Aviso

Material didáctico. Los ritmos, períodos y luces están cargados a mano y no sustituyen las publicaciones náuticas oficiales ni el texto vigente del RIPPA.
