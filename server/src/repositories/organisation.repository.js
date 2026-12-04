import { pool } from '../db/pool.js';

export async function findById(orgId, db = pool) {
  const { rows } = await db.query(
    `SELECT id,
            name,
            slug,
            brand_color             AS "brandColor",
            logo_text               AS "logoText",
            require_reject_comment  AS "requireRejectComment",
            require_approve_comment AS "requireApproveComment"
       FROM organisations
      WHERE id = $1`,
    [orgId]
  );
  return rows[0] ?? null;
}
