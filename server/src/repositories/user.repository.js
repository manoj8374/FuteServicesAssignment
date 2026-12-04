import { pool } from '../db/pool.js';

// These two lookups are the only queries without an org filter: they run
// before the user's organisation is known (login and session check).

const PUBLIC_COLUMNS = `
  id,
  org_id    AS "orgId",
  email,
  full_name AS "fullName",
  role,
  department`;

export async function findById(id, db = pool) {
  const { rows } = await db.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Every account with its organisation. Only used for the optional demo
// account list on the login page (see auth.service.js).
export async function listAllWithOrganisation(db = pool) {
  const { rows } = await db.query(
    `SELECT u.email, u.full_name AS "fullName", u.role, o.name AS "organisationName"
       FROM users u
       JOIN organisations o ON o.id = u.org_id
      ORDER BY o.id, u.id`
  );
  return rows;
}

// Includes the password hash. Used only by the login flow.
export async function findByEmailWithPassword(email, db = pool) {
  const { rows } = await db.query(
    `SELECT ${PUBLIC_COLUMNS}, password_hash AS "passwordHash"
       FROM users
      WHERE email = $1`,
    [email]
  );
  return rows[0] ?? null;
}
