# Reporte Técnico del Proyecto: Cuadernos IA

| Datos Generales | Detalle |
| :--- | :--- |
| **Nombre del Proyecto** | Cuadernos IA — Asistente Web de Estudio y Síntesis Documental |
| **Autores** | Alan Eduardo Balderrama Galindo - Isaac Cholico Tejeda |
| **Programa Académico** | Ingeniería en Computación — CUCEI, Universidad de Guadalajara |
| **Repositorio** | `https://github.com/AlanBal14/cuadernos-ia` |
| **Fecha de Entrega** | Diciembre 2026 |

---

## 1. Introducción y Planteamiento del Problema

En el entorno académico universitario, los estudiantes gestionan diariamente grandes volúmenes de información provenientes de apuntes de clase, artículos científicos, guías de estudio y documentos en formato PDF. Analizar textos extensos de manera manual antes de una evaluación suele demandar demasiado tiempo y dificultar la identificación rápida de los conceptos fundamentales.

**Cuadernos IA** resuelve esta problemática mediante una plataforma web *full-stack* que centraliza las fuentes de estudio de cada estudiante y utiliza modelos de lenguaje de inteligencia artificial (LLMs) para transformar documentos crudos en herramientas de aprendizaje inmediatas: resúmenes ejecutivos, listas de ideas principales, cuestionarios de autoevaluación y respuestas directas fundamentadas exclusivamente en el texto proporcionado.

---

## 2. Objetivos del Proyecto

### Objetivo General
Diseñar, desarrollar y desplegar en la nube una aplicación web *full-stack* segura, responsiva y de baja latencia que permita organizar apuntes y archivos PDF/texto para generar material de estudio asistido por inteligencia artificial.

### Objetivos Específicos
1. **Gestión Segura de Usuarios:** Implementar registro, inicio de sesión autenticado mediante **JSON Web Tokens (JWT)**, cifrado de contraseñas con **bcryptjs** y un flujo de recuperación de contraseña con códigos temporales de 6 dígitos.
2. **Procesamiento de Archivos en el Cliente:** Permitir la carga mediante clic o arrastre (*Drag & Drop*) de archivos `.pdf`, `.txt`, `.md`, `.csv` y `.json`, extrayendo el texto de los PDF directamente en el navegador con `pdfjs-dist`.
3. **Experiencia de Estudio en Tres Paneles:** Construir una interfaz intuitiva dividida en **Mis cuadernos**, **Tus apuntes** (con preguntas rápidas en un clic) y **Ayuda con IA** (con exportación a `.txt` y copiado rápido).
4. **Inferencia de IA de Alta Velocidad y Respaldo:** Integrar la API de **Groq** con selección dinámica de modelos rápidos y conmutación automática de respaldo hacia **Google Gemini** (`gemini-2.5-flash-lite`).
5. **Despliegue Productivo en la Nube:** Configurar la base de datos en **MongoDB Atlas** y publicar tanto el *backend* como el *frontend* en **Render**.

---

## 3. Arquitectura del Sistema

La aplicación sigue una arquitectura cliente-servidor desacoplada basada en servicios RESTful sobre HTTPS:

```text
+-----------------------------------+
|        CLIENTE (FRONTEND)         |
|  React + Vite + CSS Animaciones   |
|  Extracción PDF local (pdfjs)     |
+-----------------+-----------------+
                  |
                  | Peticiones REST (JSON + Bearer JWT)
                  v
+-----------------------------------+
|        SERVIDOR (BACKEND)         |
|  Node.js + Express + Middleware   |
|  Gestión Auth, Cuadernos e IA     |
+--------+-----------------+--------+
         |                 |
         | Mongoose ODM    | Fetch REST / SDK
         v                 v
+-----------------+ +---------------+
|  MongoDB Atlas  | |  Motores IA   |
|  - Users        | |  1. Groq API  |
|  - Notebooks    | |  2. Gemini    |
+-----------------+ +---------------+
Descripción de CapasCapa de Presentación (frontend/): Desarrollada en React con Vite. Al procesar archivos PDF directamente en el navegador con pdfjs-dist, se evita enviar archivos binarios pesados al servidor y se reduce el consumo de ancho de banda y almacenamiento.Capa de Lógica de Negocio (backend/): Implementada en Node.js y Express. Valida la identidad del usuario en cada ruta protegida mediante authMiddleware, administra el CRUD de cuadernos y construye las instrucciones (prompts) especializadas según el modo de estudio.Capa de Persistencia (MongoDB Atlas): Base de datos NoSQL orientada a documentos que almacena las cuentas de usuario y sus cuadernos con el historial embebido de notas generadas.Capa de Inteligencia Artificial: Prioriza la API de Groq para obtener respuestas en menos de un segundo y mantiene a Google Gemini como respaldo automático ante cualquier indisponibilidad.4. Diseño de la Base de DatosEl esquema de datos fue modelado con Mongoose en dos colecciones principales:Colección UsersCampoTipo de DatoRestriccionesDescripción_idObjectIdPrimary KeyIdentificador único generado por MongoDB.nameStringRequerido, trimNombre completo del estudiante.emailStringRequerido, unique, minúsculasCorreo electrónico institucional o personal.passwordStringRequeridoHash generado con bcryptjs (10 rondas de sal).resetCodeStringOpcional (null por defecto)Código temporal de 6 dígitos para restablecer clave.resetCodeExpiresDateOpcional (null por defecto)Fecha y hora de expiración (15 minutos).createdAt / updatedAtDateAutomático (timestamps)Registro de creación y última actualización.Colección NotebooksCampoTipo de DatoRestriccionesDescripción_idObjectIdPrimary KeyIdentificador único del cuaderno.userIdObjectIdRef: User, RequeridoPropietario del cuaderno de estudio.titleStringRequerido, trimTítulo asignado o nombre del archivo importado.sourceTextStringRequeridoTexto fuente completo extraído o pegado.generatedNotesArraySubdocumentosHistorial con { mode, promptQuestion, aiOutput, createdAt }.createdAt / updatedAtDateAutomático (timestamps)Marcas de tiempo del cuaderno.5. Especificación de la API RESTMétodo HTTPEndpointSeguridadDescripción FuncionalPOST/api/auth/registerPúblicaCrea una cuenta nueva, cifra la contraseña y retorna un token JWT.POST/api/auth/loginPúblicaVerifica credenciales y devuelve el token JWT junto con el perfil.POST/api/auth/forgot-passwordPúblicaGenera un código de recuperación de 6 dígitos válido por 15 minutos.POST/api/auth/reset-passwordPúblicaValida el código vigente y actualiza la contraseña cifrada.GET/api/notebooksPrivada (JWT)Lista todos los cuadernos del usuario ordenados del más reciente al más antiguo.POST/api/notebooksPrivada (JWT)Crea y guarda un nuevo cuaderno en MongoDB Atlas.DELETE/api/notebooks/:idPrivada (JWT)Elimina de forma permanente un cuaderno específico del usuario.POST/api/notebooks/:id/generatePrivada (JWT)Ejecuta la IA en modo resumen, puntos_clave, quiz o consulta y guarda el resultado.6. Seguridad ImplementadaCifrado de Contraseñas: Ninguna contraseña se almacena en texto plano; se utiliza bcryptjs con factor de costo 10 antes de persistir en MongoDB.Control de Acceso Basado en Tokens: Todas las operaciones sobre cuadernos requieren un encabezado Authorization: Bearer <token> verificado en el servidor con JWT_SECRET.Aislamiento de Datos por Usuario: Cada consulta y eliminación filtra estrictamente por userId: req.userId, impidiendo que un usuario acceda o modifique cuadernos de otra cuenta.Protección de Credenciales: Las llaves privadas (MONGO_URI, JWT_SECRET, GROQ_API_KEY, GEMINI_API_KEY) se gestionan exclusivamente mediante variables de entorno (.env excluido en .gitignore y variables encriptadas en Render).7. Pruebas Funcionales RealizadasCaso de PruebaEntrada / AcciónResultado EsperadoEstadoRegistro e Inicio de SesiónAlta de usuario nuevo y reingreso con credenciales.Generación de JWT y carga del espacio de trabajo.AprobadoRecuperación de ContraseñaSolicitud de código con correo válido y cambio de clave.Código de 6 dígitos generado y acceso con nueva contraseña.AprobadoImportación de PDF / TXTArrastre de documento .pdf y archivo .txt al modal.Extracción limpia del texto, conteo de palabras y título automático.AprobadoSíntesis con IA (4 Modos)Ejecución de Resumen, Ideas principales, Quiz y Pregunta rápida.Respuesta completa en menos de 1 segundo y persistencia en historial.AprobadoExportación y EliminaciónCopiado al portapapeles, descarga .txt y borrado de cuaderno.Archivo descargado correctamente y eliminación reflejada en BD.Aprobado8. Conclusiones y Trabajo FuturoEl desarrollo de Cuadernos IA permitió consolidar una solución full-stack completa que combina ingeniería de software moderna con inteligencia artificial generativa aplicada al ámbito educativo. La extracción de texto PDF del lado del cliente junto con el enrutamiento híbrido de modelos de lenguaje garantiza rapidez, estabilidad y una experiencia de usuario fluida.Como líneas de mejora futura se plantea incorporar soporte para múltiples fuentes combinadas dentro de un mismo cuaderno, exportación de cuestionarios en formato PDF interactivo y reconocimiento óptico de caracteres (OCR) para documentos escaneados como imagen.