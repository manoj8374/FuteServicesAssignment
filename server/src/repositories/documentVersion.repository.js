import { pool } from '../db/pool.js';

// This table is insert-only: there are deliberately no update or delete
// functions here.

const SUMMARY_COLUMNS = `
  v.id,
  v.project_id        AS "projectId",
  v.version_number    AS "versionNumber",
  v.filename,
  v.mime_type         AS "mimeType",
  length(v.content_text) AS "charCount",
  v.uploaded_at       AS "uploadedAt",
  (v.storage_key IS NOT NULL) AS "hasOriginalFile",
  u.full_name         AS "uploadedByName"`;

const FROM = `
  FROM document_versions v
  JOIN users u ON u.id = v.uploaded_by AND u.org_id = v.org_id`;

export async function listByProject(orgId, projectId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${SUMMARY_COLUMNS} ${FROM}
      WHERE v.org_id = $1 AND v.project_id = $2
      ORDER BY v.version_number DESC`,
    [orgId, projectId]
  );
  return rows;
}

// Includes the stored text.
export async function findById(orgId, versionId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${SUMMARY_COLUMNS}, v.content_text AS "contentText" ${FROM}
      WHERE v.org_id = $1 AND v.id = $2`,
    [orgId, versionId]
  );
  return rows[0] ?? null;
}

// Where the original file is stored. The storage key stays on the server;
// it is never included in API responses.
export async function findFileLocation(orgId, versionId, db = pool) {
  const { rows } = await db.query(
    `SELECT storage_key AS "storageKey", filename, mime_type AS "mimeType"
       FROM document_versions
      WHERE org_id = $1 AND id = $2`,
    [orgId, versionId]
  );
  return rows[0] ?? null;
}

// The next version number is computed by the database in the same statement.
// Call inside a transaction that holds the project lock (see project.repository).
export async function insert(
  orgId,
  { projectId, filename, mimeType, contentText, storageKey, uploadedBy },
  db
) {
  const { rows } = await db.query(
    `INSERT INTO document_versions
       (org_id, project_id, version_number, filename, mime_type,
        content_text, storage_key, uploaded_by)
     SELECT $1::integer, $2::integer, COALESCE(MAX(version_number), 0) + 1,
            $3::text, $4::text, $5::text, $6::text, $7::integer
       FROM document_versions
      WHERE org_id = $1::integer AND project_id = $2::integer
     RETURNING id`,
    [orgId, projectId, filename, mimeType, contentText, storageKey, uploadedBy]
  );
  return rows[0].id;
}
