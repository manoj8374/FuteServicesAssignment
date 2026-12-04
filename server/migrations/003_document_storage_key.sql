-- Where the original uploaded file is kept in file storage (an S3 object key,
-- or a path under the local uploads folder in development).
-- The extracted text stays in content_text; the raw bytes now live in storage,
-- so original_file is no longer written for new uploads.
ALTER TABLE document_versions ADD COLUMN storage_key text;
