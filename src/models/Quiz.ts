import mongoose, { Document, Schema } from 'mongoose';
import { Difficulty } from './Question';

/**
 * Cuestionario temático autocontenido (Guerra Fría, un libro, permisos Linux…).
 *
 * Se inserta directamente en la base de datos (1 documento por tema) — la app
 * solo los lee. Las preguntas viven embebidas para que un agente pueda crear el
 * tema completo en una sola inserción, sin enlazar ObjectIds.
 */
export interface IQuizQuestion {
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface IQuiz extends Document {
  title: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  difficulty?: Difficulty;
  questions: IQuizQuestion[];
  createdAt: Date;
}

const QuizQuestionSchema = new Schema<IQuizQuestion>(
  {
    text: { type: String, required: true },
    options: { type: [String], required: true, validate: (v: string[]) => v.length === 4 },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String },
  },
  { _id: false }
);

const QuizSchema = new Schema<IQuiz>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
    icon: { type: String, default: '📘' },
    color: { type: String, default: '#4F46E5' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'] },
    questions: {
      type: [QuizQuestionSchema],
      required: true,
      validate: (v: IQuizQuestion[]) => v.length >= 1,
    },
  },
  { timestamps: true }
);

export const Quiz = mongoose.model<IQuiz>('Quiz', QuizSchema);
