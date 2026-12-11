import Group from '../models/Group.js';
import User from '../models/User.js';
import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import Invite from '../models/Invite.js';

export async function listGroups(req, res) {
  try {
    const groups = await Group.find({ members: req.user._id })
      .populate('members', 'name email')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
    res.json({ groups });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function createGroup(req, res) {
  try {
    const { name, memberIds = [] } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Group name is required' });
    }

    const uniqueMembers = Array.from(
      new Set([req.user._id.toString(), ...memberIds.map(String)])
    );

    const group = await Group.create({
      name: name.trim(),
      members: uniqueMembers,
      createdBy: req.user._id,
    });

    const populated = await Group.findById(group._id)
      .populate('members', 'name email')
      .populate('createdBy', 'name email');
    res.status(201).json({ group: populated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function renameGroup(req, res) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'New group name is required' });
    }

    const group = await Group.findById(req.params.groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!group.members.some((m) => m.equals(req.user._id))) {
      return res.status(403).json({ message: 'Only group members can rename this event' });
    }

    group.name = name.trim();
    await group.save();

    const updated = await Group.findById(group._id)
      .populate('members', 'name email')
      .populate('createdBy', 'name email');
    res.json({ group: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function deleteGroup(req, res) {
  try {
    const group = await Group.findById(req.params.groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!group.createdBy.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the event owner can delete this group' });
    }

    await Promise.all([
      Expense.updateMany({ groupId: group._id }, { $set: { groupId: null } }),
      Settlement.updateMany({ groupId: group._id }, { $set: { groupId: null } }),
      Invite.deleteMany({ groupId: group._id }),
      group.deleteOne(),
    ]);

    res.json({ message: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function addGroupMember(req, res) {
  try {
    const { email, userId } = req.body;
    const group = await Group.findById(req.params.groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!group.members.some((m) => m.equals(req.user._id))) {
      return res.status(403).json({ message: 'Only group members can add others' });
    }

    let targetId = userId;
    if (!targetId && email) {
      const user = await User.findOne({ email: email.toLowerCase().trim() });
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      targetId = user._id;
    }

    if (!targetId) {
      return res.status(400).json({ message: 'Provide userId or email' });
    }

    await Group.findByIdAndUpdate(group._id, { $addToSet: { members: targetId } });
    const updated = await Group.findById(group._id)
      .populate('members', 'name email')
      .populate('createdBy', 'name email');
    res.json({ group: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
