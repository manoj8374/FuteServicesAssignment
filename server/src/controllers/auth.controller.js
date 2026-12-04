import { env } from '../config/env.js';
import { AUTH_COOKIE } from '../constants.js';
import * as authService from '../services/auth.service.js';

// httpOnly: page JavaScript cannot read the token.
// sameSite=lax: other sites cannot send it on POST requests (CSRF protection).
// secure: HTTPS only in production.
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
};

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const { token, profile } = await authService.login(email, password);
  res.cookie(AUTH_COOKIE, token, {
    ...cookieOptions,
    maxAge: env.sessionHours * 60 * 60 * 1000,
  });
  res.json(profile);
}

export function logout(req, res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.status(204).end();
}

export async function demoAccounts(req, res) {
  res.json(await authService.getDemoAccounts());
}

export async function me(req, res) {
  res.json(await authService.getProfile(req.user));
}
