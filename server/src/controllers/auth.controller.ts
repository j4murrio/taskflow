import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as auditService from '../services/audit.service';
import * as authService from '../services/auth.service';
import * as emailService from '../services/email.service';

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    await auditService.log(result.user.id, AuditAction.LOGIN, AuditEntity.USER, result.user.id, null, req.ip);

    res.json({ accessToken: result.accessToken, user: result.user });
  } catch (error) {
    next(error);
  }
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, email, password, lang_preference, invitation_token } = req.body;
    const result = await authService.register(
      { name, email, password, lang_preference },
      invitation_token,
    );

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await auditService.log(result.user.id, AuditAction.REGISTER, AuditEntity.USER, result.user.id, null, req.ip);

    res.status(201).json({ accessToken: result.accessToken, user: result.user });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) return res.status(401).json({ error: 'Refresh token required' });

    const result = await authService.refreshAccessToken(refreshToken);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const refreshToken = req.cookies?.refreshToken;
    await authService.logout(refreshToken);

    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

export async function invite(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, role } = req.body;
    const invitation = await authService.createInvitation(email, role, req.user.id);
    const inviteLink = `${process.env.CLIENT_URL}/register?token=${invitation.token}`;

    // Get invited-by user name
    const inviter = req.user;

    // Send invite email
    await emailService.sendTemplateEmail('invitation', email, 'es', {
      invitedBy: inviter.email,
      role,
      inviteLink,
    });

    await auditService.log(
      req.user.id,
      AuditAction.USER_INVITED,
      'invitation',
      invitation.id,
      { email, role },
      req.ip,
    );

    res.status(201).json({ invitation: { ...invitation, link: inviteLink } });
  } catch (error) {
    next(error);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.refreshAccessToken(req.cookies?.refreshToken);
    res.json(result);
  } catch {
    res.status(401).json({ error: 'Not authenticated' });
  }
}
