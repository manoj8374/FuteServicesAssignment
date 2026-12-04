import { pool } from '../db/pool.js';

const SELECT = `
  SELECT c.id,
         c.project_id        AS "projectId",
         p.name              AS "projectName",
         c.from_version_id   AS "fromVersionId",
         c.to_version_id     AS "toVersionId",
         fv.version_number   AS "fromVersion",
         tv.version_number   AS "toVersion",
         c.status,
         c.error_message     AS "errorMessage",
         c.attempt_count     AS "attemptCount",
         c.model,
         c.prompt_tokens     AS "promptTokens",
         c.completion_tokens AS "completionTokens",
         c.created_at        AS "createdAt",
         c.completed_at      AS "completedAt",
         (SELECT count(*)::int
            FROM changes ch
           WHERE ch.comparison_id = c.id AND ch.org_id = c.org_id) AS "changeCount"
    FROM comparisons c
    JOIN projects p           ON p.id = c.project_id AND p.org_id = c.org_id
    JOIN document_versions fv ON fv.id = c.from_version_id AND fv.org_id = c.org_id
    JOIN document_versions tv ON tv.id = c.to_version_id AND tv.org_id = c.org_id
   WHERE c.org_id = $1`;

export async function findById(orgId, comparisonId, db = pool) {
  const { rows } = await db.query(`${SELECT} AND c.id = $2`, [orgId, comparisonId]);
  return rows[0] ?? null;
}

export async function findByVersions(orgId, fromVersionId, toVersionId, db = pool) {
  const { rows } = await db.query(
    `${SELECT} AND c.from_version_id = $2 AND c.to_version_id = $3`,
    [orgId, fromVersionId, toVersionId]
  );
  return rows[0] ?? null;
}

export async function listByProject(orgId, projectId, db = pool) {
  const { rows } = await db.query(
    `${SELECT} AND c.project_id = $2 ORDER BY c.created_at DESC, c.id DESC`,
    [orgId, projectId]
  );
  return rows;
}

export async function create(
  orgId,
  { projectId, fromVersionId, toVersionId, requestedBy },
  db = pool
) {
  const { rows } = await db.query(
    `INSERT INTO comparisons
       (org_id, project_id, from_version_id, to_version_id, requested_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [orgId, projectId, fromVersionId, toVersionId, requestedBy]
  );
  return rows[0].id;
}

// Claims the comparison for one AI attempt. Succeeds only when it is new,
// failed, or stuck in 'pending' for over a minute (server died mid-run).
// Returns false if another attempt is running or it has already completed,
// which stops two requests from running the same comparison at once.
export async function startAttempt(orgId, comparisonId, db = pool) {
  const { rowCount } = await db.query(
    `UPDATE comparisons
        SET status = 'pending',
            attempt_count = attempt_count + 1,
            error_message = NULL,
            last_attempt_at = now()
      WHERE org_id = $1 AND id = $2
        AND (status = 'failed'
             OR (status = 'pending'
                 AND (last_attempt_at IS NULL
                      OR last_attempt_at < now() - interval '60 seconds')))`,
    [orgId, comparisonId]
  );
  return rowCount === 1;
}

export async function markFailed(orgId, comparisonId, errorMessage, db = pool) {
  await db.query(
    `UPDATE comparisons
        SET status = 'failed', error_message = $3
      WHERE org_id = $1 AND id = $2 AND status = 'pending'`,
    [orgId, comparisonId, errorMessage]
  );
}

export async function markCompleted(
  orgId,
  comparisonId,
  { model, promptTokens, completionTokens },
  db
) {
  const { rowCount } = await db.query(
    `UPDATE comparisons
        SET status = 'completed',
            completed_at = now(),
            model = $3,
            prompt_tokens = $4,
            completion_tokens = $5
      WHERE org_id = $1 AND id = $2 AND status = 'pending'`,
    [orgId, comparisonId, model, promptTokens, completionTokens]
  );
  return rowCount === 1;
}
