import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as organisationRepository from '../repositories/organisation.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { UnauthorizedError } from '../utils/errors.js';

// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and the response does not reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

export async function login(email, password) {
  const user = await userRepository.findByEmailWithPassword(email);
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  // The token holds only the user id. Organisation and role are looked up
  // on each request (see middleware/authenticate.js).
  const token = jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: `${env.sessionHours}h`,
  });

  const { passwordHash, ...publicUser } = user;
  return { token, profile: await getProfile(publicUser) };
}

// Test accounts to show on the login page. Returns nothing unless the
// server was explicitly started with SHOW_DEMO_ACCOUNTS=true, so a real
// deployment never reveals accounts. The password comes from the server's
// environment; it is not in the code or the repository.
export async function getDemoAccounts() {
  if (!env.showDemoAccounts || !env.seedUserPassword) return { accounts: [], password: null };
  return {
    accounts: await userRepository.listAllWithOrganisation(),
    password: env.seedUserPassword,
  };
}

// What the frontend needs to render the shell: who is logged in, and their
// organisation's branding and approval settings.
export async function getProfile(user) {
  const organisation = await organisationRepository.findById(user.orgId);
  return { user, organisation };
}
