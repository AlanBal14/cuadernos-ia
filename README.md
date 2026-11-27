# Cuadernos IA — Plataforma Inteligente de Estudio y Síntesis

Aplicación web full-stack que permite a los usuarios organizar textos por cuadernos y procesarlos mediante Inteligencia Artificial para generar resúmenes ejecutivos, puntos clave y preguntas de repaso.

## Integrantes del Equipo
* **Integrante 1:** Alan Eduardo Balderrama Galindo — Backend, Login JWT, Integración IA y Despliegue.
* **Integrante 2:** [Isaac Cholico Tejeda] — Frontend en React, Interfaz de Usuario y Documentación.

## Estructura del Repositorio
* `backend/` — API en Node.js + Express + MongoDB + Gemini IA.
* `frontend/` — Interfaz web en React + Vite.
* `presentacion/` — Presentación del proyecto.
* `reporte/` — Reporte técnico del proyecto.

## Guía de Instalación Local
1. Clonar el repositorio: `git clone https://github.com/AlanBal14/cuadernos-ia.git`
2. Entrar a `backend/`, ejecutar `npm install`, configurar el archivo `.env` (`PORT`, `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`) y correr `npm start`.
3. Entrar a `frontend/`, ejecutar `npm install`, configurar el archivo `.env` (`VITE_API_URL=http://localhost:3000`) y correr `npm run dev`.

## Guía de Despliegue en Render
1. **Backend (Web Service):** Conectar este repositorio en Render, elegir **Root Directory:** `backend`, **Build Command:** `npm install`, **Start Command:** `npm start` y agregar las variables de entorno (`MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`).
2. **Frontend (Static Site):** Conectar este repositorio en Render, elegir **Root Directory:** `frontend`, **Build Command:** `npm install && npm run build`, **Publish Directory:** `dist` y agregar `VITE_API_URL` con la URL del backend desplegado.