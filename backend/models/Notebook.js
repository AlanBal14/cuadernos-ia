const mongoose = require('mongoose');

const noteItemSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ['resumen', 'puntos_clave', 'quiz', 'consulta'],
      required: true,
    },
    promptQuestion: { type: String, default: '' },
    aiOutput: { type: String, required: true },
  },
  { timestamps: true }
);

const notebookSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    sourceText: { type: String, required: true },
    generatedNotes: [noteItemSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notebook', notebookSchema);