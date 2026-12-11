import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Stored as integer in paise (₹10.50 = 1050)
    walletBalance: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
