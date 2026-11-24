-- Reports people build in the report builder. The config is a validated, whitelisted description
-- (never SQL); the server turns it into a query each time the report runs.

CREATE TABLE reports (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text NOT NULL,
  description       text,
  config            jsonb NOT NULL,
  show_on_dashboard boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
