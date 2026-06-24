import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMatchResult {
  userId: Types.ObjectId;
  username: string;
  score: number;
  correct: number;
  total: number;
  rank: number;
}

export interface IMatch extends Document {
  roomId: Types.ObjectId;
  results: IMatchResult[];
  finishedAt: Date;
}

const MatchResultSchema = new Schema<IMatchResult>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    score: { type: Number, required: true },
    correct: { type: Number, required: true },
    total: { type: Number, required: true, default: 0 },
    rank: { type: Number, required: true },
  },
  { _id: false }
);

const MatchSchema = new Schema<IMatch>({
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  results: [MatchResultSchema],
  finishedAt: { type: Date, default: Date.now },
});

export const Match = mongoose.model<IMatch>('Match', MatchSchema);
