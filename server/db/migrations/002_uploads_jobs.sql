-- Files sent by the browser straight to S3, and background jobs (imports and exports).

CREATE TABLE uploads (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name    text NOT NULL,
  content_type text NOT NULL,
  size_bytes   bigint NOT NULL,
  s3_key       text NOT NULL UNIQUE,
  s3_upload_id text NOT NULL,
  part_count   integer NOT NULL,
  status       text NOT NULL CHECK (status IN ('pending', 'ready', 'aborted')),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type           text NOT NULL,
  title          text NOT NULL,
  status         text NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
  params         jsonb NOT NULL DEFAULT '{}'::jsonb,
  rows_done      integer NOT NULL DEFAULT 0,
  result         jsonb,
  error_code     text,
  error_detail   text,
  file_key       text,
  file_name      text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  started_at     timestamptz,
  finished_at    timestamptz,
  expires_at     timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX jobs_created_idx ON jobs (created_at DESC);
