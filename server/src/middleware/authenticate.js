import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE } from '../constants.js';
import * as userRepository from '../repositories/user.repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { UnauthorizedError } from '../utils/errors.js';

// Verifies the session cookie and sets req.user. The token only carries the
// user id; organisation and role are read from the database on every request,
// so they can never be supplied or altered by the client.
export const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw new UnauthorizedError();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new UnauthorizedError('Session expired or invalid. Please log in again.');
  }

  const user = await userRepository.findById(Number(payload.sub));
  if (!user) throw new UnauthorizedError('Account no longer exists.');

  req.user = user; // { id, orgId, email, fullName, role, department }
  next();
});
