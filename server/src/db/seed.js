// Creates or updates organisations, their projects and their users from
// server/config/organisations.json. Onboarding a new organisation means adding
// an entry to that file and running `npm run seed` again. Safe to re-run.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const configPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'config',
  'organisations.json'
);

const { DATABASE_URL, SEED_USER_PASSWORD } = process.env;
if (!DATABASE_URL || !SEED_USER_PASSWORD) {
  console.error('DATABASE_URL and SEED_USER_PASSWORD must be set in .env.');
  process.exit(1);
}
if (SEED_USER_PASSWORD.length < 8) {
  console.error('SEED_USER_PASSWORD must be at least 8 characters.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: DATABASE_URL });

async function upsertOrganisation(org) {
  const { rows } = await client.query(
    `INSERT INTO organisations
       (name, slug, brand_color, logo_text,
        require_reject_comment, require_approve_comment)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (slug) DO UPDATE SET
       name = EXCLUDED.name,
       brand_color = EXCLUDED.brand_color,
       logo_text = EXCLUDED.logo_text,
       require_reject_comment = EXCLUDED.require_reject_comment,
       require_approve_comment = EXCLUDED.require_approve_comment
     RETURNING id`,
    [
      org.name,
      org.slug,
      org.branding.brandColor,
      org.branding.logoText,
      org.approval.requireRejectComment,
      org.approval.requireApproveComment,
    ]
  );
  return rows[0].id;
}

async function upsertProject(orgId, name) {
  await client.query(
    `INSERT INTO projects (org_id, name) VALUES ($1, $2)
     ON CONFLICT (org_id, name) DO NOTHING`,
    [orgId, name]
  );
}

async function upsertUser(orgId, user, passwordHash) {
  // The WHERE clause stops a config entry from taking over an email that
  // already belongs to a different organisation.
  const { rowCount } = await client.query(
    `INSERT INTO users (org_id, email, password_hash, full_name, role, department)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       full_name = EXCLUDED.full_name,
       role = EXCLUDED.role,
       department = EXCLUDED.department
     WHERE users.org_id = EXCLUDED.org_id`,
    [
      orgId,
      user.email.toLowerCase(),
      passwordHash,
      user.fullName,
      user.role,
      user.department,
    ]
  );
  if (rowCount === 0) {
    throw new Error(`${user.email} already belongs to another organisation.`);
  }
}

async function run() {
  const orgs = JSON.parse(await readFile(configPath, 'utf8'));
  const passwordHash = await bcrypt.hash(SEED_USER_PASSWORD, 10);

  await client.connect();
  await client.query('BEGIN');
  try {
    for (const org of orgs) {
      const orgId = await upsertOrganisation(org);
      for (const name of org.projects) await upsertProject(orgId, name);
      for (const user of org.users) await upsertUser(orgId, user, passwordHash);
      console.log(
        `seeded ${org.name}: ${org.projects.length} project(s), ${org.users.length} user(s)`
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

run()
  .then(() => client.end())
  .catch(async (err) => {
    console.error(`Seed failed, nothing was changed: ${err.message}`);
    await client.end();
    process.exit(1);
  });
