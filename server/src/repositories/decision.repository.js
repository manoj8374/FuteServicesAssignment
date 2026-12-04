import { pool } from '../db/pool.js';

// Insert-only audit trail: no update or delete functions.

export async function insert(orgId, { changeId, reviewerId, decision, comment }, db) {
  await db.query(
    `INSERT INTO decisions (org_id, change_id, reviewer_id, decision, comment)
     VALUES ($1, $2, $3, $4, $5)`,
    [orgId, changeId, reviewerId, decision, comment]
  );
}

export async function listByOrg(orgId, db = pool) {
  const { rows } = await db.query(
    `SELECT d.id,
            d.decision,
            d.comment,
            d.decided_at  AS "decidedAt",
            r.full_name   AS "reviewerName",
            c.id          AS "changeId",
            c.field_name  AS "fieldName",
            c.old_value   AS "oldValue",
            c.new_value   AS "newValue",
            p.id          AS "projectId",
            p.name        AS "projectName"
       FROM decisions d
       JOIN users r         ON r.id = d.reviewer_id AND r.org_id = d.org_id
       JOIN changes c       ON c.id = d.change_id AND c.org_id = d.org_id
       JOIN comparisons cmp ON cmp.id = c.comparison_id AND cmp.org_id = d.org_id
       JOIN projects p      ON p.id = cmp.project_id AND p.org_id = d.org_id
      WHERE d.org_id = $1
      ORDER BY d.decided_at DESC, d.id DESC`,
    [orgId]
  );
  return rows;
}
