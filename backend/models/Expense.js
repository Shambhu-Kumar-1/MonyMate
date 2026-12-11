import mongoose from 'mongoose';

const splitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Stored as integer in paise
    amountOwed: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    qty: { type: Number, default: 1, min: 1 },
    // Price in paise
    price: { type: Number, required: true, min: 0 },
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    // Total amount in paise
    totalAmount: { type: Number, required: true, min: 1 },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    category: {
      type: String,
      enum: ['food', 'travel', 'utilities', 'entertainment', 'shopping', 'other'],
      default: 'other',
    },
    receiptUrl: { type: String, default: '' },
    splitType: {
      type: String,
      enum: ['equal', 'exact', 'percentage', 'shares', 'itemized'],
      required: true,
    },
    splits: { type: [splitSchema], required: true },
    items: { type: [itemSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Expense', expenseSchema);
