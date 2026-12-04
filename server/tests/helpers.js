import bcrypt from 'bcryptjs';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { AiError } from '../src/utils/errors.js';

export const PASSWORD = 'test-password';

export const V1_TEXT =
  'Project: Cedar Heights (fictional). Entrance facade: limestone. Clubhouse area: 1,200 sqm. Sales gallery opening: 15 March 2027. Apartment mix: 2 and 3 BHK.';
export const V2_TEXT =
  'Project: Cedar Heights (fictional). Entrance facade: terracotta. Clubhouse area: 1,350 sqm. Sales gallery opening: 22 March 2027. Apartment mix: 2 and 3 BHK.';

// What a well-behaved AI returns for V1 -> V2.
export const AI_REPLY = {
  changes: [
    {
      field_name: 'Entrance facade',
      old_value: 'limestone',
      new_value: 'terracotta',
      evidence_old: 'Entrance facade: limestone.',
      evidence_new: 'Entrance facade: terracotta.',
      impacts: [
        { department: 'marketing', suggested_action: 'Update brochure renders.', is_inferred: true },
        { department: 'design', suggested_action: 'Revise facade drawings.', is_inferred: false },
      ],
    },
    {
      field_name: 'Clubhouse area',
      old_value: '1,200 sqm',
      new_value: '1,350 sqm',
      evidence_old: 'Clubhouse area: 1,200 sqm.',
      evidence_new: 'Clubhouse area: 1,350 sqm.',
      impacts: [
        { department: 'marketing', suggested_action: 'Update area in listings.', is_inferred: true },
      ],
    },
    {
      field_name: 'Sales gallery opening',
      old_value: '15 March 2027',
      new_value: '22 March 2027',
      evidence_old: 'Sales gallery opening: 15 March 2027.',
      evidence_new: 'Sales gallery opening: 22 March 2027.',
      impacts: [
        { department: 'sales', suggested_action: 'Reschedule opening appointments.', is_inferred: false },
      ],
    },
  ],
};

export const fakeAi = (reply = AI_REPLY) => ({
  compare: async () => ({
    rawText: JSON.stringify(reply),
    model: 'fake-model',
    promptTokens: 100,
    completionTokens: 50,
  }),
});

export const timingOutAi = () => ({
  compare: async () => {
    throw new AiError('AI request timed out after 20 seconds.', 'AI_TIMEOUT');
  },
});

// Empties the test database and creates two organisations with users and
// one project each. Returns the ids the tests need.
export async function resetDatabase() {
  const { rows } = await pool.query('SELECT current_database() AS name');
  if (!rows[0].name.endsWith('_test')) {
    throw new Error(`Refusing to wipe non-test database "${rows[0].name}".`);
  }

  await pool.query(`
    TRUNCATE alert_reads, alerts, decisions, change_impacts, changes,
             comparisons, document_versions, projects, users, organisations
    RESTART IDENTITY CASCADE
  `);

  const hash = await bcrypt.hash(PASSWORD, 4);
  const orgs = await pool.query(
    `INSERT INTO organisations (name, slug, logo_text, require_reject_comment)
     VALUES ('Alpha', 'alpha', 'Alpha', true), ('Beta', 'beta', 'Beta', true)
     RETURNING id, slug`
  );
  const alphaId = orgs.rows.find((o) => o.slug === 'alpha').id;
  const betaId = orgs.rows.find((o) => o.slug === 'beta').id;

  await pool.query(
    `INSERT INTO users (org_id, email, password_hash, full_name, role, department) VALUES
       ($1, 'designer@alpha.test',  $3, 'Alpha Designer',  'designer',  'design'),
       ($1, 'reviewer@alpha.test',  $3, 'Alpha Reviewer',  'reviewer',  NULL),
       ($1, 'marketing@alpha.test', $3, 'Alpha Marketing', 'marketing', 'marketing'),
       ($1, 'sales@alpha.test',     $3, 'Alpha Sales',     'sales',     'sales'),
       ($2, 'reviewer@beta.test',   $3, 'Beta Reviewer',   'reviewer',  NULL)`,
    [alphaId, betaId, hash]
  );

  const projects = await pool.query(
    `INSERT INTO projects (org_id, name)
     VALUES ($1, 'Cedar Heights'), ($2, 'Maple Court')
     RETURNING id, org_id`,
    [alphaId, betaId]
  );
  return {
    alphaProjectId: projects.rows.find((p) => p.org_id === alphaId).id,
    betaProjectId: projects.rows.find((p) => p.org_id === betaId).id,
  };
}

// Returns a supertest agent that keeps the login cookie between requests.
export async function loginAs(app, email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status}`);
  return agent;
}

export function uploadText(agent, projectId, text, filename) {
  return agent
    .post(`/api/projects/${projectId}/versions`)
    .attach('file', Buffer.from(text), filename);
}

// Uploads both versions and runs the comparison as the Alpha designer.
// Returns the comparison, including its (pending) changes.
export async function createComparison(app, projectId) {
  const designer = await loginAs(app, 'designer@alpha.test');
  const v1 = await uploadText(designer, projectId, V1_TEXT, 'v1.txt');
  const v2 = await uploadText(designer, projectId, V2_TEXT, 'v2.txt');
  const res = await designer.post(`/api/projects/${projectId}/comparisons`).send({
    fromVersionId: v1.body.version.id,
    toVersionId: v2.body.version.id,
  });
  return res.body.comparison;
}

export const closeDatabase = () => pool.end();
