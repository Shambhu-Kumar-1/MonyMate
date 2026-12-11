import User from '../models/User.js';

export async function listFriends(req, res) {
  try {
    const user = await User.findById(req.user._id).populate('friends', 'name email');
    res.json({ friends: user.friends || [] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function addFriend(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Friend email is required' });
    }

    const friend = await User.findOne({ email: email.toLowerCase().trim() }).select(
      'name email friends'
    );
    if (!friend) {
      return res.status(404).json({ message: 'No user found with that email' });
    }
    if (friend._id.equals(req.user._id)) {
      return res.status(400).json({ message: 'You cannot add yourself as a friend' });
    }

    await User.findByIdAndUpdate(req.user._id, { $addToSet: { friends: friend._id } });
    await User.findByIdAndUpdate(friend._id, { $addToSet: { friends: req.user._id } });

    res.json({
      message: `${friend.name} added to your friends`,
      friend: { _id: friend._id, name: friend.name, email: friend.email },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function removeFriend(req, res) {
  try {
    const { friendId } = req.params;
    await User.findByIdAndUpdate(req.user._id, { $pull: { friends: friendId } });
    await User.findByIdAndUpdate(friendId, { $pull: { friends: req.user._id } });
    res.json({ message: 'Friend removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
