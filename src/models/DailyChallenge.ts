import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDailyAnswer {
  questionId: Types.ObjectId;
  selectedIndex: number;
  correctIndex: number;
  correct: boolean;
}

export interface IDailyChallenge extends Document {
  userId: Types.ObjectId;
  date: string; // YYYY-MM-DD (día local del servidor)
  questionIds: Types.ObjectId[];
  answers: IDailyAnswer[];
  completed: boolean;
  createdAt: Date;
}

const DailyAnswerSchema = new Schema<IDailyAnswer>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedIndex: { type: Number, required: true },
    correctIndex: { type: Number, required: true },
    correct: { type: Boolean, required: true },
  },
  { _id: false }
);

const DailyChallengeSchema = new Schema<IDailyChallenge>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    answers: [DailyAnswerSchema],
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Un reto por usuario y día
DailyChallengeSchema.index({ userId: 1, date: 1 }, { unique: true });

export const DailyChallenge = mongoose.model<IDailyChallenge>('DailyChallenge', DailyChallengeSchema);
