import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import db from '../db/index';

const SALT_ROUNDS = 12;

export async function login(email, password) {
  const user = await db('users').where({ email, active: true }).first();
  if (!user) throw Object.assign(new Error('Invalid credentials'), { status: 401 });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) throw Object.assign(new Error('Invalid credentials'), { status: 401 });

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  return { accessToken, refreshToken, user: sanitizeUser(user) };
}

export async function register(data, invitationToken) {
  const invitation = await db('invitations')
    .where({ token: invitationToken, used: false })
    .where('expires_at', '>', new Date())
    .first();

  if (!invitation) throw Object.assign(new Error('Invalid or expired invitation'), { status: 400 });

  const existing = await db('users').where({ email: data.email }).first();
  if (existing) throw Object.assign(new Error('Email already registered'), { status: 409 });

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const [user] = await db('users')
    .insert({
      name: data.name,
      email: data.email,
      password_hash: passwordHash,
      role: invitation.role,
      lang_preference: data.lang_preference || 'es',
    })
    .returning('*');

  await db('invitations').where({ id: invitation.id }).update({ used: true });

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  return { accessToken, refreshToken, user: sanitizeUser(user) };
}

export async function refreshAccessToken(refreshToken) {
  // Check blacklist
  const blacklisted = await db('token_blacklist').where({ token: refreshToken }).first();
  if (blacklisted) throw Object.assign(new Error('Token revoked'), { status: 401 });

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw Object.assign(new Error('Invalid refresh token'), { status: 401 });
  }

  const user = await db('users').where({ id: decoded.id, active: true }).first();
  if (!user) throw Object.assign(new Error('User not found'), { status: 401 });

  const accessToken = generateAccessToken(user);
  return { accessToken, user: sanitizeUser(user) };
}

export async function logout(refreshToken) {
  if (refreshToken) {
    await db('token_blacklist').insert({ token: refreshToken });
  }
}

export async function createInvitation(email, role, invitedBy) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

  const [invitation] = await db('invitations')
    .insert({
      email,
      role,
      token,
      invited_by: invitedBy,
      expires_at: expiresAt,
    })
    .returning('*');

  return invitation;
}

function generateAccessToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRATION || '15m',
  });
}

function generateRefreshToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRATION || '7d',
  });
}

function sanitizeUser(user) {
  const { password_hash, avatar, ...safe } = user;
  return safe;
}
