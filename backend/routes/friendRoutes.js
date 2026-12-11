import express from 'express';
import { listFriends, addFriend, removeFriend } from '../controller/friendController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listFriends);
router.post('/add', protect, addFriend);
router.delete('/:friendId', protect, removeFriend);

export default router;
