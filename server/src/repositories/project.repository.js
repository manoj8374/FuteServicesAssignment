import { pool } from '../db/pool.js';

const COLUMNS = `
  p.id,
  p.name,
  p.created_at AS "createdAt",
  (SELECT count(*)::int
     FROM document_versions v
    WHERE v.project_id = p.id AND v.org_id = p.org_id) AS "versionCount"`;

export async function listByOrg(orgId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM projects p WHERE p.org_id = $1 ORDER BY p.name`,
    [orgId]
  );
  return rows;
}

export async function findById(orgId, projectId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM projects p WHERE p.org_id = $1 AND p.id = $2`,
    [orgId, projectId]
  );
  return rows[0] ?? null;
}

// Locks the project row until the surrounding transaction ends, so two
// simultaneous uploads cannot be given the same version number.
export async function lockById(orgId, projectId, db) {
  const { rows } = await db.query(
    `SELECT id FROM projects WHERE org_id = $1 AND id = $2 FOR UPDATE`,
    [orgId, projectId]
  );
  return rows[0] ?? null;
}
