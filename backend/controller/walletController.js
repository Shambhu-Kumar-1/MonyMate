import Stripe from 'stripe';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { createAndEmitNotification } from '../utils/socket.js';

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not configured in backend/.env');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

async function creditWalletIdempotent(sessionId, userId, amount) {
  const tx = await Transaction.findOneAndUpdate(
    { paymentRef: sessionId, status: 'pending' },
    { $set: { status: 'completed' } },
    { new: true }
  );
  if (!tx) return null;

  await User.findByIdAndUpdate(userId, { $inc: { walletBalance: amount } });
  await createAndEmitNotification({
    userId,
    type: 'wallet',
    message: `₹${(amount / 100).toFixed(2)} added to your MonyMate wallet via Stripe`,
  });
  return tx;
}

export async function getWallet(req, res) {
  try {
    const [user, transactions] = await Promise.all([
      User.findById(req.user._id).select('walletBalance'),
      Transaction.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30),
    ]);
    res.json({ walletBalance: user.walletBalance, transactions });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function createCheckoutSession(req, res) {
  try {
    const amt = Math.round(Number(req.body.amount));
    if (!Number.isInteger(amt) || amt < 5000) {
      return res.status(400).json({ message: 'Minimum Stripe top-up is ₹50.00 (5000 paise)' });
    }

    const stripe = getStripe();
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const currency = (process.env.CURRENCY || 'inr').toLowerCase();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: 'MonyMate Wallet Top-Up',
              description: `Add ₹${(amt / 100).toFixed(2)} to your in-app wallet`,
            },
            unit_amount: amt,
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId: String(req.user._id),
        amountPaise: String(amt),
      },
      success_url: `${clientUrl}/wallet?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/wallet?canceled=true`,
    });

    await Transaction.create({
      userId: req.user._id,
      type: 'credit',
      amount: amt,
      status: 'pending',
      paymentRef: session.id,
      description: 'Stripe Wallet Top-Up',
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function verifySession(req, res) {
  try {
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== 'paid') {
      return res.status(400).json({ message: 'Payment not completed yet' });
    }
    if (session.metadata?.userId !== String(req.user._id)) {
      return res.status(403).json({ message: 'Session does not belong to current user' });
    }

    const amt = Number(session.metadata.amountPaise);
    await creditWalletIdempotent(session.id, req.user._id, amt);

    const user = await User.findById(req.user._id).select('walletBalance');
    res.json({ walletBalance: user.walletBalance, verified: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function stripeWebhookHandler(req, res) {
  const sig = req.headers['stripe-signature'];
  try {
    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      if (session.payment_status === 'paid' && session.metadata?.userId) {
        await creditWalletIdempotent(
          session.id,
          session.metadata.userId,
          Number(session.metadata.amountPaise)
        );
      }
    }

    res.json({ received: true });
  } catch (err) {
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
}
