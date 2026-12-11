import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Invite from '../models/Invite.js';
import { applyInviteToUser } from './inviteController.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'dev_secret_change_me', {
    expiresIn: '7d',
  });

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  walletBalance: user.walletBalance,
  friends: user.friends,
});

export async function signup(req, res) {
  try {
    const { name, email, password, inviteCode } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    if (inviteCode) {
      const invite = await Invite.findOne({
        code: inviteCode.trim(),
        status: 'pending',
        expiresAt: { $gt: new Date() },
      });
      if (invite) {
        await applyInviteToUser(invite, user._id);
      }
    }

    const pendingEmailInvites = await Invite.find({
      email: normalizedEmail,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });
    for (const inv of pendingEmailInvites) {
      await applyInviteToUser(inv, user._id);
    }

    const freshUser = await User.findById(user._id);
    const token = signToken(freshUser._id);
    res.status(201).json({ token, user: sanitizeUser(freshUser) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function getMe(req, res) {
  const user = await User.findById(req.user._id)
    .select('-passwordHash')
    .populate('friends', 'name email');
  res.json({ user });
}
