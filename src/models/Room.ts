import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRoomPlayer {
  userId: Types.ObjectId;
  username: string;
  score: number;
  ready: boolean;
  connected: boolean;
}

export interface IRoomSettings {
  numQuestions: number;
  timePerQ: number; // ms
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

// Snapshot de una pregunta de quiz embebida en la sala. Es la fuente de verdad
// de la partida cuando se juega un tema, en vez de muestrear `Question`.
export interface IRoomQuestion {
  text: string;
  options: string[];
  correctIndex: number;
}

export interface IRoom extends Document {
  code: string;
  host: Types.ObjectId;
  players: IRoomPlayer[];
  categories: string[];
  quizId?: Types.ObjectId;
  embeddedQuestions: IRoomQuestion[];
  settings: IRoomSettings;
  solo: boolean;
  ranked: boolean;
  status: RoomStatus;
  questionIds: Types.ObjectId[];
  currentIndex: number;
  createdAt: Date;
}

const RoomQuestionSchema = new Schema<IRoomQuestion>(
  {
    text: { type: String, required: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true },
  },
  { _id: false }
);

const RoomPlayerSchema = new Schema<IRoomPlayer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    score: { type: Number, default: 0 },
    ready: { type: Boolean, default: false },
    connected: { type: Boolean, default: true },
  },
  { _id: false }
);

const RoomSchema = new Schema<IRoom>(
  {
    code: { type: String, required: true, unique: true, length: 6 },
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    players: [RoomPlayerSchema],
    categories: [{ type: String }],
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz' },
    embeddedQuestions: { type: [RoomQuestionSchema], default: [] },
    settings: {
      numQuestions: { type: Number, default: 10 },
      timePerQ: { type: Number, default: 20000 },
    },
    solo: { type: Boolean, default: false },
    ranked: { type: Boolean, default: false },
    status: { type: String, enum: ['lobby', 'playing', 'finished'], default: 'lobby' },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    currentIndex: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Room = mongoose.model<IRoom>('Room', RoomSchema);
