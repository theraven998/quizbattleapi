import mongoose, { Document, Schema } from 'mongoose';

export type Category =
  | 'historia'
  | 'ciencia'
  | 'deportes'
  | 'geografia'
  | 'arte'
  | 'entretenimiento'
  | 'libros'
  | 'filosofia'
  | 'politica'
  | 'tecnologia'
  | 'matematicas'
  | 'musica'
  | 'cine'
  | 'mitologia';

export const CATEGORY_VALUES: Category[] = [
  'historia',
  'ciencia',
  'deportes',
  'geografia',
  'arte',
  'entretenimiento',
  'libros',
  'filosofia',
  'politica',
  'tecnologia',
  'matematicas',
  'musica',
  'cine',
  'mitologia',
];

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface IQuestion extends Document {
  category: Category;
  difficulty: Difficulty;
  text: string;
  options: string[];
  correctIndex: number;
  source: 'seed' | 'opentdb' | 'ai';
  lang: string;
}

const QuestionSchema = new Schema<IQuestion>({
  category: {
    type: String,
    enum: CATEGORY_VALUES,
    required: true,
  },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  text: { type: String, required: true },
  options: { type: [String], required: true, validate: (v: string[]) => v.length === 4 },
  correctIndex: { type: Number, required: true, min: 0, max: 3 },
  source: { type: String, enum: ['seed', 'opentdb', 'ai'], default: 'seed' },
  lang: { type: String, default: 'es' },
});

export const Question = mongoose.model<IQuestion>('Question', QuestionSchema);
