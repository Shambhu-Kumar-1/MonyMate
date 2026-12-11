import mongoose from 'mongoose';

const inviteSchema = new mongoose.Schema(
  {
    inviter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, lowercase: true, trim: true, default: null },
    code: { type: String, required: true, unique: true, index: true },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'expired'],
      default: 'pending',
    },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

export default mongoose.model('Invite', inviteSchema);
