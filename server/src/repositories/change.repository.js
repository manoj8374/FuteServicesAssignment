import { pool } from '../db/pool.js';

// A change is always returned with its impacts, its project/version context
// and its decision (null while pending).
const SELECT = `
  SELECT c.id,
         c.comparison_id     AS "comparisonId",
         p.id                AS "projectId",
         p.name              AS "projectName",
         fv.version_number   AS "fromVersion",
         tv.version_number   AS "toVersion",
         c.field_name        AS "fieldName",
         c.old_value         AS "oldValue",
         c.new_value         AS "newValue",
         c.evidence_old      AS "evidenceOld",
         c.evidence_new      AS "evidenceNew",
         c.evidence_verified AS "evidenceVerified",
         c.status,
         c.created_at        AS "createdAt",
         COALESCE(
           (SELECT json_agg(
                     json_build_object(
                       'department',      i.department,
                       'suggestedAction', i.suggested_action,
                       'isInferred',      i.is_inferred)
                     ORDER BY i.department)
              FROM change_impacts i
             WHERE i.change_id = c.id AND i.org_id = c.org_id),
           '[]'::json)       AS impacts,
         CASE WHEN d.id IS NULL THEN NULL
              ELSE json_build_object(
                     'decision',     d.decision,
                     'comment',      d.comment,
                     'decidedAt',    d.decided_at,
                     'reviewerName', r.full_name)
         END                 AS decision
    FROM changes c
    JOIN comparisons cmp      ON cmp.id = c.comparison_id AND cmp.org_id = c.org_id
    JOIN projects p           ON p.id = cmp.project_id AND p.org_id = c.org_id
    JOIN document_versions fv ON fv.id = cmp.from_version_id
    JOIN document_versions tv ON tv.id = cmp.to_version_id
    LEFT JOIN decisions d     ON d.change_id = c.id AND d.org_id = c.org_id
    LEFT JOIN users r         ON r.id = d.reviewer_id
   WHERE c.org_id = $1`;

const ORDER = ` ORDER BY COALESCE(d.decided_at, c.created_at) DESC, c.id`;

export async function findById(orgId, changeId, db = pool) {
  const { rows } = await db.query(`${SELECT} AND c.id = $2`, [orgId, changeId]);
  return rows[0] ?? null;
}

export async function listByComparison(orgId, comparisonId, db = pool) {
  const { rows } = await db.query(
    `${SELECT} AND c.comparison_id = $2 ORDER BY c.id`,
    [orgId, comparisonId]
  );
  return rows;
}

// Optional filters: status, projectId.
export async function list(orgId, { status, projectId } = {}, db = pool) {
  const params = [orgId];
  let where = '';
  if (status) {
    params.push(status);
    where += ` AND c.status = $${params.length}`;
  }
  if (projectId) {
    params.push(projectId);
    where += ` AND p.id = $${params.length}`;
  }
  const { rows } = await db.query(`${SELECT}${where}${ORDER}`, params);
  return rows;
}

export async function insert(orgId, comparisonId, change, db) {
  const { rows } = await db.query(
    `INSERT INTO changes
       (org_id, comparison_id, field_name, old_value, new_value,
        evidence_old, evidence_new, evidence_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      orgId,
      comparisonId,
      change.fieldName,
      change.oldValue,
      change.newValue,
      change.evidenceOld,
      change.evidenceNew,
      change.evidenceVerified,
    ]
  );
  return rows[0].id;
}

export async function insertImpact(orgId, changeId, impact, db) {
  await db.query(
    `INSERT INTO change_impacts
       (org_id, change_id, department, suggested_action, is_inferred)
     VALUES ($1, $2, $3, $4, $5)`,
    [orgId, changeId, impact.department, impact.suggestedAction, impact.isInferred]
  );
}

// The only statement that moves a change out of 'pending'. Its conditions
// make it a no-op (returns false) if the change was already decided, belongs
// to another organisation, does not exist, or is being approved although its
// evidence was never verified against the documents.
export async function decideIfPending(orgId, changeId, newStatus, db) {
  const { rowCount } = await db.query(
    `UPDATE changes
        SET status = $3
      WHERE id = $2 AND org_id = $1 AND status = 'pending'
        AND ($3 <> 'approved' OR evidence_verified)`,
    [orgId, changeId, newStatus]
  );
  return rowCount === 1;
}
