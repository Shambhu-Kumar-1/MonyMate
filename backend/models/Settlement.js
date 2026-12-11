import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Amount in paise
    amount: { type: Number, required: true, min: 1 },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    method: { type: String, enum: ['cash', 'wallet', 'upi'], default: 'cash' },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Settlement', settlementSchema);
