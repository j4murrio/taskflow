import { Router } from 'express';
import * as commentController from '../controllers/comment.controller';
import * as imageController from '../controllers/image.controller';
import * as taskController from '../controllers/task.controller';
import * as taskDocController from '../controllers/task-document.controller';
import { authenticate, canDeleteComment, canModifyTask } from '../middleware/auth';
import { upload, uploadDocument } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { commentSchema, moveTaskSchema, taskSchema } from '../schemas/index';

const router = Router();

// Tasks
router.get('/my-tasks', authenticate, taskController.getMyTasks);
router.get('/board/:boardId', authenticate, taskController.getByBoard);
router.get('/board/:boardId/list', authenticate, taskController.getByBoardPaginated);
router.get('/:id', authenticate, taskController.getById);
router.post('/board/:boardId', authenticate, validate(taskSchema), taskController.create);
router.put('/:id', authenticate, canModifyTask, taskController.update);
router.put(
  '/:id/move',
  authenticate,
  canModifyTask,
  validate(moveTaskSchema),
  taskController.moveTask,
);
router.delete('/:id', authenticate, canModifyTask, taskController.remove);

// Comments
router.get('/:taskId/comments', authenticate, commentController.getByTask);
router.post('/:taskId/comments', authenticate, validate(commentSchema), commentController.create);
router.put(
  '/:taskId/comments/:commentId',
  authenticate,
  validate(commentSchema),
  commentController.update,
);
router.delete(
  '/:taskId/comments/:commentId',
  authenticate,
  canDeleteComment,
  commentController.remove,
);

// Images
router.post('/:taskId/images', authenticate, upload.single('image'), imageController.uploadImage);
router.get('/:taskId/images/:imageId', authenticate, imageController.getImage);
router.delete('/:taskId/images/:imageId', authenticate, canModifyTask, imageController.deleteImage);

// Documents
router.get('/:taskId/documents', authenticate, taskDocController.getByTask);
router.post('/:taskId/documents', authenticate, uploadDocument.single('file'), taskDocController.upload);
router.get('/:taskId/documents/:docId/download', authenticate, taskDocController.download);
router.delete('/:taskId/documents/:docId', authenticate, canModifyTask, taskDocController.remove);

export default router;
