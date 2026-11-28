const express = require('express');
const { GoogleGenAI } = require('@google/genai');
const Notebook = require('../models/Notebook');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

router.use(authMiddleware);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry(promptText, maxRetries = 4) {
  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: promptText,
        config: {
          maxOutputTokens: 700,
        },
      });
      return response;
    } catch (err) {
      lastError = err;
      const msg = err?.message || '';
      const isOverloaded =
        err?.status === 503 ||
        msg.includes('503') ||
        msg.includes('alta demanda') ||
        msg.includes('UNAVAILABLE');

      if (!isOverloaded || attempt === maxRetries) {
        throw err;
      }
      await sleep(3000 * attempt);
    }
  }
  throw lastError;
}

router.get('/', async (req, res) => {
  try {
    const notebooks = await Notebook.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(notebooks);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener los cuadernos.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, sourceText } = req.body;

    if (!title || !sourceText) {
      return res.status(400).json({ message: 'El título y el texto fuente son obligatorios.' });
    }

    const notebook = await Notebook.create({
      userId: req.userId,
      title,
      sourceText,
      generatedNotes: [],
    });

    res.status(201).json(notebook);
  } catch (error) {
    res.status(500).json({ message: 'Error al crear el cuaderno.' });
  }
});

router.post('/:id/generate', async (req, res) => {
  try {
    const { mode, question } = req.body;
    const notebook = await Notebook.findOne({ _id: req.params.id, userId: req.userId });

    if (!notebook) {
      return res.status(404).json({ message: 'Cuaderno no encontrado.' });
    }

    let promptInstruction = '';
    if (mode === 'resumen') {
      promptInstruction =
        'Genera un resumen breve, claro y estructurado en español (máximo 2 párrafos) a partir del siguiente texto fuente:';
    } else if (mode === 'puntos_clave') {
      promptInstruction =
        'Extrae máximo 5 puntos clave concisos en viñetas en español a partir del siguiente texto fuente:';
    } else if (mode === 'quiz') {
      promptInstruction =
        'Crea 4 preguntas cortas de repaso con sus respuestas breves en español para estudiar el siguiente texto fuente:';
    } else if (mode === 'consulta') {
      promptInstruction = `Responde de forma breve y directa en español basándote únicamente en el texto fuente a esta pregunta: "${question || 'Resume el tema principal'}"`;
    } else {
      return res.status(400).json({ message: 'Modo de IA no válido.' });
    }

    const response = await generateWithRetry(
      `${promptInstruction}\n\n---\n${notebook.sourceText}`
    );

    const aiOutput = response.text || 'No se pudo generar contenido.';

    notebook.generatedNotes.push({
      mode,
      promptQuestion: question || '',
      aiOutput,
    });

    await notebook.save();
    res.json(notebook);
  } catch (error) {
    console.error('Error en IA:', error);
    res.status(500).json({
      message: error?.message || 'Error al procesar el texto con la IA.',
    });
  }
});

module.exports = router;