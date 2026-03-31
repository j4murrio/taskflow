import type { NextFunction, Request, Response } from 'express';
import * as folderService from '../services/folder.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const { entity_type } = req.query;
    if (!entity_type) return res.status(400).json({ error: 'entity_type is required' });
    const folders = await folderService.getAll(entity_type as string);
    res.json(folders);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const folder = await folderService.create(req.body);
    res.status(201).json(folder);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const folder = await folderService.update(req.params.id, req.body);
    res.json(folder);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await folderService.remove(req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

export async function assignItem(req: Request, res: Response, next: NextFunction) {
  try {
    const { entity_type, entity_id, folder_id } = req.body;
    await folderService.assignItem(entity_type, entity_id, folder_id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
