<div align="center">

# 📓 Cuadernos IA
### Plataforma Web Inteligente de Estudio, Lectura de PDF y Síntesis Documental

[![React](https://img.shields.io/badge/Frontend-React_%2B_Vite-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js_%2B_Express-16A34A?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB_Atlas-059669?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Groq AI](https://img.shields.io/badge/AI_Engine-Groq_%2B_Gemini-7C3AED?style=for-the-badge)](https://console.groq.com/)
[![Render](https://img.shields.io/badge/Deploy-Render_Cloud-0F172A?style=for-the-badge&logo=render&logoColor=white)](https://render.com/)

**Convierte apuntes extensos y documentos PDF en guías de estudio estructuradas, ideas principales, cuestionarios de práctica y respuestas inmediatas fundamentadas en tus propias fuentes.**

[Características](#-características-principales) • [Arquitectura](#-arquitectura-y-tecnologías) • [Instalación Local](#-guía-1-instalación-y-ejecución-local) • [Despliegue en Render](#-guía-2-despliegue-en-producción-render)

</div>

---

## ✨ Características Principales

* 🔐 **Autenticación Completa y Segura:** Registro de usuarios, inicio de sesión con **JWT (JSON Web Tokens)**, cifrado de contraseñas con **bcryptjs** y recuperación de cuenta mediante código temporal de 6 dígitos.
* 📄 **Importación Inteligente de Archivos (Drag & Drop):** Soporte para arrastrar o subir archivos `.pdf`, `.txt`, `.md`, `.csv` y `.json`. Extrae el texto de documentos PDF directamente en el navegador mediante `pdfjs-dist` sin sobrecargar el servidor.
* 🖥️ **Interfaz de Estudio en 3 Columnas:**
  1. **Mis cuadernos:** Biblioteca personal con buscador instantáneo, contador de palabras y eliminación rápida.
  2. **Tus apuntes:** Lector limpio con métricas de tiempo de lectura, sugerencias de preguntas rápidas y barra de consulta directa al documento.
  3. **Ayuda con IA:** Generación en un clic de **Resúmenes**, **Ideas principales** y **Preguntas de práctica (Quiz)** con guardado automático, copiado al portapapeles y descarga en `.txt`.
* ⚡ **Motor de IA Híbrido de Baja Latencia:** Integración principal con **Groq API** (detección automática del modelo rápido disponible) y conmutación automática de respaldo hacia **Google Gemini** (`gemini-2.5-flash-lite`).

---

## 🧱 Arquitectura y Tecnologías

| Capa | Tecnologías Utilizadas | Función en el Sistema |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, CSS3, `pdfjs-dist` | Interfaz responsiva de 3 paneles, animaciones fluidas y lectura local de archivos PDF. |
| **Backend** | Node.js, Express, `dotenv`, `cors` | API RESTful, validación de sesiones y construcción de *prompts* académicos. |
| **Seguridad** | `jsonwebtoken`, `bcryptjs` | Protección de rutas privadas y hash seguro de credenciales. |
| **Base de Datos** | MongoDB Atlas, Mongoose | Almacenamiento persistente de usuarios, cuadernos e historial de notas generadas. |
| **Inteligencia Artificial** | Groq API + `@google/genai` | Procesamiento de lenguaje natural en tiempo real con respaldo automático. |
| **Despliegue** | GitHub + Render | Integración continua mediante *Web Service* (API) y *Static Site* (Frontend). |

---

## 📁 Estructura del Repositorio

```text
cuadernos-ia/
├── 📂 backend/                  # API REST en Node.js + Express
│   ├── 📂 middleware/           # Middleware de autenticación JWT
│   ├── 📂 models/               # Modelos de datos Mongoose (User, Notebook)
│   ├── 📂 routes/               # Controladores de auth, recuperación e IA
│   ├── 📄 package.json          # Dependencias del servidor
│   └── 📄 server.js             # Punto de entrada de Express y conexión a MongoDB
├── 📂 frontend/                 # Aplicación cliente en React + Vite
│   ├── 📂 src/
│   │   ├── 📄 App.jsx           # Vistas de acceso, modal Drag & Drop y Studio de 3 columnas
│   │   ├── 📄 index.css         # Estilos globales, animaciones y diseño responsivo
│   │   └── 📄 main.jsx          # Punto de montaje de React
│   └── 📄 package.json          # Dependencias del cliente
├── 📂 docs/                     # Entregables académicos
│   └── 📄 Presentacion_Cuadernos_IA.pdf
├── 📄 REPORTE_PROYECTO.md       # Reporte técnico detallado del desarrollo
└── 📄 README.md                 # Manual de instalación y despliegue
💻 Guía 1: Instalación y Ejecución Local
1. Requisitos Previos
Node.js (versión 18 o superior).

Una cuenta gratuita en MongoDB Atlas con un clúster activo.

Una clave API de Groq (gsk_...) y/o Google AI Studio (AIza...).

2. Clonar el Repositorio
Bash
git clone [https://github.com/AlanBal14/cuadernos-ia.git](https://github.com/AlanBal14/cuadernos-ia.git)
cd cuadernos-ia
3. Configurar y Arrancar el Backend
Bash
cd backend
npm install
Crea un archivo llamado .env dentro de la carpeta backend/ con la siguiente estructura:

Fragmento de código
PORT=3000
MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/cuadernos_ia?retryWrites=true&w=majority
JWT_SECRET=tu_clave_secreta_super_segura
GROQ_API_KEY=gsk_tu_clave_de_groq
GEMINI_API_KEY=AIza_tu_clave_de_gemini
Ejecuta el servidor:

Bash
npm start
Si todo está correcto, verás en consola: Conectado a MongoDB Atlas y Servidor corriendo en http://localhost:3000.

4. Configurar y Arrancar el Frontend
Abre una segunda terminal en la raíz del proyecto:

Bash
cd frontend
npm install
(Opcional) Crea un archivo .env dentro de frontend/ si deseas apuntar a una URL distinta a localhost:3000:

Fragmento de código
VITE_API_URL=http://localhost:3000
Inicia el entorno de desarrollo:

Bash
npm run dev
Abre tu navegador en http://localhost:5173/.

☁️ Guía 2: Despliegue en Producción (Render)
Paso 1: Configurar la Base de Datos en MongoDB Atlas
Ingresa a MongoDB Atlas y crea un clúster gratuito (M0).

En Database Access, crea un usuario con rol Read and write to any database.

En Network Access, añade la dirección 0.0.0.0/0 (Allow Access from Anywhere) para que Render pueda conectarse sin bloqueos.

Obtén tu cadena de conexión (MONGO_URI) e incluye el nombre de la base de datos /cuadernos_ia.

Paso 2: Desplegar el Backend (Web Service)
Entra a Render Dashboard y selecciona New + → Web Service.

Conecta tu cuenta de GitHub y elige el repositorio cuadernos-ia.

Completa los campos de configuración:

Name: cuadernos-ia-api

Root Directory: backend

Runtime: Node

Build Command: npm install

Start Command: npm start

En Environment Variables, registra las 4 claves de producción:

MONGO_URI

JWT_SECRET

GROQ_API_KEY

GEMINI_API_KEY

Haz clic en Create Web Service. Cuando aparezca el estado Live, copia la URL pública del backend (ej. https://cuadernos-ia-api.onrender.com).

Paso 3: Desplegar el Frontend (Static Site)
En Render, haz clic en New + → Static Site y selecciona nuevamente cuadernos-ia.

Completa los campos de compilación:

Name: cuadernos-ia

Root Directory: frontend

Build Command: npm install && npm run build

Publish Directory: dist

En Environment Variables, añade la conexión hacia tu API:

Key: VITE_API_URL

Value: https://cuadernos-ia-api.onrender.com (sin diagonal al final)

Haz clic en Create Static Site. Al finalizar el despliegue, tu plataforma estará lista para usarse desde cualquier dispositivo.