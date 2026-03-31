import type { NextFunction, Request, Response } from 'express';
import * as exportService from '../services/export.service';

export async function exportBoard(req: Request, res: Response, next: NextFunction) {
  try {
    const rawLang = (req.query.lang as string) || 'es';
    const lang = rawLang.startsWith('en') ? 'en' : 'es';
    const { workbook, filename } = await exportService.exportBoardToExcel(req.params.boardId, lang);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}

export async function exportMachines(req: Request, res: Response, next: NextFunction) {
  try {
    const rawLang = (req.query.lang as string) || 'es';
    const lang = rawLang.startsWith('en') ? 'en' : 'es';
    const { workbook, filename } = await exportService.exportMachinesToExcel(req.query.company_id, lang);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}

export async function exportCompanies(req: Request, res: Response, next: NextFunction) {
  try {
    const rawLang = (req.query.lang as string) || 'es';
    const lang = rawLang.startsWith('en') ? 'en' : 'es';
    const { workbook, filename } = await exportService.exportCompaniesToExcel(lang);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}

export async function exportApplications(req: Request, res: Response, next: NextFunction) {
  try {
    const rawLang = (req.query.lang as string) || 'es';
    const lang = rawLang.startsWith('en') ? 'en' : 'es';
    const { workbook, filename } = await exportService.exportApplicationsToExcel(lang);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}
