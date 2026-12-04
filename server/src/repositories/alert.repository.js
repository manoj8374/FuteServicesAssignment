import { pool } from '../db/pool.js';

export async function insert(orgId, { changeId, department, message }, db) {
  await db.query(
    `INSERT INTO alerts (org_id, change_id, department, message)
     VALUES ($1, $2, $3, $4)`,
    [orgId, changeId, department, message]
  );
}

// Alerts for one department, with this user's read state.
export async function listForDepartment(orgId, department, userId, db = pool) {
  const { rows } = await db.query(
    `SELECT a.id,
            a.change_id  AS "changeId",
            a.department,
            a.message,
            a.created_at AS "createdAt",
            p.id         AS "projectId",
            p.name       AS "projectName",
            (ar.alert_id IS NOT NULL) AS "isRead"
       FROM alerts a
       JOIN changes c       ON c.id = a.change_id AND c.org_id = a.org_id
       JOIN comparisons cmp ON cmp.id = c.comparison_id AND cmp.org_id = a.org_id
       JOIN projects p      ON p.id = cmp.project_id AND p.org_id = a.org_id
       LEFT JOIN alert_reads ar ON ar.alert_id = a.id AND ar.user_id = $3
      WHERE a.org_id = $1 AND a.department = $2
      ORDER BY a.created_at DESC, a.id DESC`,
    [orgId, department, userId]
  );
  return rows;
}

// Marks an alert as read for one user. Returns false when the alert does not
// exist in this organisation or is addressed to another department.
export async function markRead(orgId, alertId, department, userId, db = pool) {
  const { rows } = await db.query(
    `WITH target AS (
       SELECT id, org_id FROM alerts
        WHERE org_id = $1 AND id = $2 AND department = $3
     ), ins AS (
       INSERT INTO alert_reads (alert_id, user_id, org_id)
       SELECT id, $4::integer, org_id FROM target
       ON CONFLICT (alert_id, user_id) DO NOTHING
     )
     SELECT count(*)::int AS found FROM target`,
    [orgId, alertId, department, userId]
  );
  return rows[0].found === 1;
}
