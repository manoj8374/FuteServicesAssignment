-- Project Change Desk: initial schema.
--
-- Conventions
--   * Every tenant table carries org_id, so every query can filter on it.
--   * Child tables use composite foreign keys (parent_id, org_id), so a row
--     can never reference a parent that belongs to another organisation.
--   * document_versions and decisions are insert-only (history is never edited).

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

-- Single source of truth for department codes. users, change_impacts and
-- alerts all reference this table, so an alert's department always matches
-- a value a user can actually have.
CREATE TABLE departments (
  code  text PRIMARY KEY,
  label text NOT NULL
);

INSERT INTO departments (code, label) VALUES
  ('design',    'Design'),
  ('marketing', 'Marketing'),
  ('sales',     'Sales');

-- ---------------------------------------------------------------------------
-- Tenancy and identity
-- ---------------------------------------------------------------------------

CREATE TABLE organisations (
  id                      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name                    text NOT NULL,
  slug                    text NOT NULL UNIQUE,
  brand_color             text NOT NULL DEFAULT '#157173',
  logo_text               text NOT NULL,
  require_reject_comment  boolean NOT NULL DEFAULT true,
  require_approve_comment boolean NOT NULL DEFAULT false,
  created_at              timestamptz NOT NULL DEFAULT now()
);

-- role       = what the user may do (permissions).
-- department = which alerts the user receives (audience). NULL = none.
CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id        integer NOT NULL REFERENCES organisations (id),
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  full_name     text NOT NULL,
  role          text NOT NULL
                CHECK (role IN ('designer', 'reviewer', 'marketing', 'sales')),
  department    text REFERENCES departments (code),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, org_id)
);

CREATE INDEX users_org_idx ON users (org_id);

-- ---------------------------------------------------------------------------
-- Projects and documents
-- ---------------------------------------------------------------------------

CREATE TABLE projects (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id     integer NOT NULL REFERENCES organisations (id),
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, org_id),
  UNIQUE (org_id, name)
);

-- Insert-only: a new upload is a new row with the next version_number.
CREATE TABLE document_versions (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         integer NOT NULL,
  project_id     integer NOT NULL,
  version_number integer NOT NULL CHECK (version_number >= 1),
  filename       text NOT NULL,
  mime_type      text NOT NULL
                 CHECK (mime_type IN ('text/plain', 'application/pdf')),
  content_text   text NOT NULL CHECK (length(btrim(content_text)) > 0),
  original_file  bytea,
  uploaded_by    integer NOT NULL,
  uploaded_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, org_id),
  UNIQUE (id, project_id, org_id),
  UNIQUE (project_id, version_number),
  FOREIGN KEY (project_id, org_id) REFERENCES projects (id, org_id),
  FOREIGN KEY (uploaded_by, org_id) REFERENCES users (id, org_id)
);

CREATE INDEX document_versions_org_project_idx
  ON document_versions (org_id, project_id);

-- ---------------------------------------------------------------------------
-- AI comparison
-- ---------------------------------------------------------------------------

-- One AI run between two versions of the same project. A failed run keeps
-- its row (status = 'failed') and is retried in place.
CREATE TABLE comparisons (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id            integer NOT NULL,
  project_id        integer NOT NULL,
  from_version_id   integer NOT NULL,
  to_version_id     integer NOT NULL,
  status            text NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'completed', 'failed')),
  error_message     text,
  attempt_count     integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  model             text,
  prompt_tokens     integer,
  completion_tokens integer,
  requested_by      integer NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  completed_at      timestamptz,
  UNIQUE (id, org_id),
  UNIQUE (from_version_id, to_version_id),
  CHECK (from_version_id <> to_version_id),
  FOREIGN KEY (project_id, org_id) REFERENCES projects (id, org_id),
  -- Both versions must belong to this comparison's project and organisation.
  FOREIGN KEY (from_version_id, project_id, org_id)
    REFERENCES document_versions (id, project_id, org_id),
  FOREIGN KEY (to_version_id, project_id, org_id)
    REFERENCES document_versions (id, project_id, org_id),
  FOREIGN KEY (requested_by, org_id) REFERENCES users (id, org_id)
);

CREATE INDEX comparisons_org_project_idx ON comparisons (org_id, project_id);

-- One changed fact found by the AI.
CREATE TABLE changes (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id            integer NOT NULL,
  comparison_id     integer NOT NULL,
  field_name        text NOT NULL,
  old_value         text,
  new_value         text,
  evidence_old      text,
  evidence_new      text,
  -- true only when the server found both evidence quotes in the stored text
  evidence_verified boolean NOT NULL DEFAULT false,
  status            text NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, org_id),
  FOREIGN KEY (comparison_id, org_id) REFERENCES comparisons (id, org_id)
);

CREATE INDEX changes_org_status_idx ON changes (org_id, status);
CREATE INDEX changes_comparison_idx ON changes (comparison_id);

-- Which departments a change affects, and what each should do about it.
CREATE TABLE change_impacts (
  id               integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id           integer NOT NULL,
  change_id        integer NOT NULL,
  department       text NOT NULL REFERENCES departments (code),
  suggested_action text NOT NULL,
  -- true = the AI inferred this impact; it is not stated in the documents
  is_inferred      boolean NOT NULL DEFAULT false,
  UNIQUE (change_id, department),
  FOREIGN KEY (change_id, org_id) REFERENCES changes (id, org_id)
);

CREATE INDEX change_impacts_org_idx ON change_impacts (org_id);

-- ---------------------------------------------------------------------------
-- Review and notification
-- ---------------------------------------------------------------------------

-- Insert-only audit trail. UNIQUE (change_id) means a change can be decided
-- exactly once, even if two requests race each other.
CREATE TABLE decisions (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      integer NOT NULL,
  change_id   integer NOT NULL UNIQUE,
  reviewer_id integer NOT NULL,
  decision    text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  comment     text NOT NULL DEFAULT '',
  decided_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (change_id, org_id) REFERENCES changes (id, org_id),
  FOREIGN KEY (reviewer_id, org_id) REFERENCES users (id, org_id)
);

CREATE INDEX decisions_org_idx ON decisions (org_id, decided_at DESC);

-- Created only inside the approval transaction: one per impacted department.
CREATE TABLE alerts (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id     integer NOT NULL,
  change_id  integer NOT NULL,
  department text NOT NULL REFERENCES departments (code),
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, org_id),
  UNIQUE (change_id, department),
  FOREIGN KEY (change_id, org_id) REFERENCES changes (id, org_id)
);

CREATE INDEX alerts_org_department_idx
  ON alerts (org_id, department, created_at DESC);

-- Per-user read state for an alert.
CREATE TABLE alert_reads (
  alert_id integer NOT NULL,
  user_id  integer NOT NULL,
  org_id   integer NOT NULL,
  read_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (alert_id, user_id),
  FOREIGN KEY (alert_id, org_id) REFERENCES alerts (id, org_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, org_id) REFERENCES users (id, org_id)
);
