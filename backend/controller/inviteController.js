import crypto from 'crypto';
import Invite from '../models/Invite.js';
import User from '../models/User.js';
import Group from '../models/Group.js';
import { createAndEmitNotification } from '../utils/socket.js';
import { sendInviteEmail } from '../utils/email.js';

const makeCode = () => crypto.randomBytes(5).toString('hex');

export async function applyInviteToUser(invite, userId) {
  await User.findByIdAndUpdate(userId, { $addToSet: { friends: invite.inviter } });
  await User.findByIdAndUpdate(invite.inviter, { $addToSet: { friends: userId } });

  if (invite.groupId) {
    await Group.findByIdAndUpdate(invite.groupId, { $addToSet: { members: userId } });
  }

  if (invite.email) {
    invite.status = 'accepted';
    invite.acceptedBy = userId;
    await invite.save();
  }

  const newUser = await User.findById(userId).select('name');
  await createAndEmitNotification({
    userId: invite.inviter,
    fromUser: userId,
    type: 'reminder',
    message: `${newUser?.name || 'Your friend'} accepted your MonyMate invite!`,
  });
}

export async function listInvites(req, res) {
  try {
    const invites = await Invite.find({ inviter: req.user._id })
      .populate('groupId', 'name')
      .populate('acceptedBy', 'name email')
      .sort({ createdAt: -1 });
    res.json({ invites });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function getInviteByCode(req, res) {
  try {
    const invite = await Invite.findOne({
      code: req.params.code,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    })
      .populate('inviter', 'name email')
      .populate('groupId', 'name');

    if (!invite) {
      return res.status(404).json({ message: 'Invite not found or expired' });
    }
    res.json({
      invite: {
        code: invite.code,
        inviterName: invite.inviter?.name,
        groupName: invite.groupId?.name || null,
        email: invite.email,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function inviteByEmail(req, res) {
  try {
    const { email, groupId } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalized = email.toLowerCase().trim();
    if (normalized === req.user.email) {
      return res.status(400).json({ message: 'You cannot invite yourself' });
    }

    const existingUser = await User.findOne({ email: normalized });
    if (existingUser) {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { friends: existingUser._id } });
      await User.findByIdAndUpdate(existingUser._id, { $addToSet: { friends: req.user._id } });
      if (groupId) {
        await Group.findByIdAndUpdate(groupId, { $addToSet: { members: existingUser._id } });
      }
      return res.json({
        alreadyRegistered: true,
        message: `${existingUser.name} is already on MonyMate and has been added to your friends!`,
      });
    }

    const code = makeCode();
    const invite = await Invite.create({
      inviter: req.user._id,
      email: normalized,
      code,
      groupId: groupId || null,
    });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const inviteUrl = `${clientUrl}/auth?invite=${code}`;
    sendInviteEmail(normalized, req.user.name, inviteUrl).catch((e) =>
      console.error('Invite email error:', e.message)
    );

    res.status(201).json({
      alreadyRegistered: false,
      invite,
      inviteUrl,
      message: `Pending invite created for ${normalized}`,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function generateInviteLink(req, res) {
  try {
    const { groupId } = req.body;
    const code = makeCode();
    const invite = await Invite.create({
      inviter: req.user._id,
      email: null,
      code,
      groupId: groupId || null,
    });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const inviteUrl = `${clientUrl}/auth?invite=${code}`;
    res.status(201).json({ invite, inviteUrl });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function acceptInvite(req, res) {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ message: 'Invite code is required' });
    }

    const invite = await Invite.findOne({
      code: code.trim(),
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });
    if (!invite) {
      return res.status(404).json({ message: 'Invite not found or expired' });
    }
    if (String(invite.inviter) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot accept your own invite' });
    }

    await applyInviteToUser(invite, req.user._id);
    res.json({ message: 'Invite accepted! Friend added.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
