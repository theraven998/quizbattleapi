import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IFriendRequest {
  _id: Types.ObjectId;
  from: Types.ObjectId;
  to: Types.ObjectId;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
}

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  username: string;
  avatar: string;
  friends: Types.ObjectId[];
  elo: number;
  country?: string;
  fcmToken?: string;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    username: { type: String, required: true, unique: true, trim: true },
    avatar: { type: String, default: '' },
    friends: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    elo: { type: Number, default: 1000 },
    country: { type: String, default: '' },
    fcmToken: { type: String, default: null },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);

export interface IFriendRequestDoc extends Document {
  from: Types.ObjectId;
  to: Types.ObjectId;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
}

const FriendRequestSchema = new Schema<IFriendRequestDoc>(
  {
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  },
  { timestamps: true }
);

export const FriendRequest = mongoose.model<IFriendRequestDoc>('FriendRequest', FriendRequestSchema);
