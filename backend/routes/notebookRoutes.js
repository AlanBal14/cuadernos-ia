const express = require('express');
const { GoogleGenAI } = require('@google/genai');
const Notebook = require('../models/Notebook');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

router.use(authMiddleware);

async function pickGroqModel(apiKey) {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const data = await res.json();
  const ids = (data.data || [])
    .map((m) => m.id)
    .filter((id) => !id.includes('whisper') && !id.includes('guard') && !id.includes('tts'));

  const preferred = [
    'llama-3.1-8b-instant',
    'openai/gpt-oss-20b',
    'qwen/qwen3-32b',
    'gemma2-9b-it',
  ];

  return preferred.find((p) => ids.includes(p)) || ids[0] || 'llama-3.1-8b-instant';
}

async function generateFastAi(promptText) {
  if (process.env.GROQ_API_KEY) {
    try {
      const model = await pickGroqModel(process.env.GROQ_API_KEY);
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content:
                'Eres un asistente académico claro y directo. Responde siempre en español bien estructurado, completo y sin introducciones innecesarias.',
            },
            { role: 'user', content: promptText },
          ],
          temperature: 0.4,
          max_tokens: 1500,
        }),
      });

      const data = await response.json();
      if (response.ok && data.choices?.[0]?.message?.content) {
        return data.choices[0].message.content;
      }
      console.warn('Groq no disponible, usando Gemini de respaldo:', data?.error?.message);
    } catch (groqErr) {
      console.warn('Error en Groq, usando Gemini de respaldo:', groqErr.message);
    }
  }

  const fallback = await ai.models.generateContent({
    model: 'gemini-2.5-flash-lite',
    contents: promptText,
    config: { maxOutputTokens: 2000 },
  });
  return fallback.text || 'No se pudo generar contenido.';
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

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Notebook.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Cuaderno no encontrado.' });
    }

    res.json({ message: 'Cuaderno eliminado.', id: deleted._id });
  } catch (error) {
    res.status(500).json({ message: 'Error al eliminar el cuaderno.' });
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
        'Genera un resumen completo, claro y estructurado en español (máximo 2 párrafos) a partir del siguiente texto fuente:';
    } else if (mode === 'puntos_clave') {
      promptInstruction =
        'Extrae máximo 5 puntos clave completos y bien explicados en viñetas en español a partir del siguiente texto fuente:';
    } else if (mode === 'quiz') {
      promptInstruction =
        'Crea 4 preguntas de repaso completas con sus respuestas claras en español para estudiar el siguiente texto fuente:';
    } else if (mode === 'consulta') {
      promptInstruction = `Responde de forma completa, clara y directa en español basándote únicamente en el texto fuente a esta pregunta: "${question || 'Resume el tema principal'}"`;
    } else {
      return res.status(400).json({ message: 'Modo de IA no válido.' });
    }

    const aiOutput = await generateFastAi(
      `${promptInstruction}\n\n---\n${notebook.sourceText}`
    );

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