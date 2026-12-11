import express from 'express';
import {
  listGroups,
  createGroup,
  renameGroup,
  deleteGroup,
  addGroupMember,
} from '../controller/groupController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listGroups);
router.post('/', protect, createGroup);
router.patch('/:groupId', protect, renameGroup);
router.delete('/:groupId', protect, deleteGroup);
router.post('/:groupId/members', protect, addGroupMember);

export default router;
