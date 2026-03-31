import type { NextFunction, Request, Response } from 'express';
import db from '../db/index';

export async function uploadImage(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const [image] = await db('task_images')
      .insert({
        task_id: req.params.taskId,
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        data: req.file.buffer,
        uploaded_by: req.user.id,
      })
      .returning(['id', 'filename', 'mimetype', 'uploaded_by', 'created_at']);

    res.status(201).json(image);
  } catch (error) {
    next(error);
  }
}

export async function getImage(req: Request, res: Response, next: NextFunction) {
  try {
    const image = await db('task_images').where({ id: req.params.imageId }).first();
    if (!image) return res.status(404).json({ error: 'Image not found' });

    res.set('Content-Type', image.mimetype);
    res.set('Content-Disposition', `inline; filename="${image.filename}"`);
    res.send(image.data);
  } catch (error) {
    next(error);
  }
}

export async function deleteImage(req: Request, res: Response, next: NextFunction) {
  try {
    await db('task_images').where({ id: req.params.imageId }).del();
    res.json({ message: 'Image deleted' });
  } catch (error) {
    next(error);
  }
}
