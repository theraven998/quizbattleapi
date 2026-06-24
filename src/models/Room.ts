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

export interface IRoom extends Document {
  code: string;
  host: Types.ObjectId;
  players: IRoomPlayer[];
  categories: string[];
  settings: IRoomSettings;
  solo: boolean;
  ranked: boolean;
  status: RoomStatus;
  questionIds: Types.ObjectId[];
  currentIndex: number;
  createdAt: Date;
}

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
