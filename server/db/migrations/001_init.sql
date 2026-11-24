-- Core schema. Values are rupees (numeric). Dates are plain dates; timestamps are timestamptz.

CREATE TABLE import_batches (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source        text NOT NULL,
  filename      text,
  status        text NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  rows_ok       integer NOT NULL DEFAULT 0,
  rows_rejected integer NOT NULL DEFAULT 0,
  errors        jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);

CREATE TABLE branches (
  id      text PRIMARY KEY,
  name    text NOT NULL,
  city    text NOT NULL,
  country text NOT NULL DEFAULT 'IN'
);

CREATE TABLE reps (
  id        text PRIMARY KEY,
  name      text NOT NULL,
  branch_id text NOT NULL REFERENCES branches (id),
  role      text NOT NULL CHECK (role IN ('branch_manager', 'sales_officer')),
  joined    date
);
CREATE INDEX reps_branch_idx ON reps (branch_id);

CREATE TABLE leads (
  id                 text PRIMARY KEY,
  customer_name      text NOT NULL,
  phone              text,
  source             text NOT NULL,
  model              text NOT NULL,
  status             text NOT NULL
                     CHECK (status IN ('new', 'contacted', 'test_drive', 'negotiation',
                                       'order_placed', 'delivered', 'lost')),
  rep_id             text NOT NULL REFERENCES reps (id),
  branch_id          text NOT NULL REFERENCES branches (id),
  created_at         timestamptz NOT NULL,
  last_activity_at   timestamptz NOT NULL,
  expected_close_date date,
  deal_value         numeric(14, 2) NOT NULL DEFAULT 0,
  lost_reason        text,
  batch_id           uuid REFERENCES import_batches (id) ON DELETE SET NULL
);
CREATE INDEX leads_branch_created_idx ON leads (branch_id, created_at);
CREATE INDEX leads_rep_idx ON leads (rep_id);
CREATE INDEX leads_status_idx ON leads (status);
CREATE INDEX leads_last_activity_idx ON leads (last_activity_at);

CREATE TABLE lead_events (
  id      bigserial PRIMARY KEY,
  lead_id text NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  status  text NOT NULL,
  ts      timestamptz NOT NULL,
  note    text,
  UNIQUE (lead_id, status, ts)
);
CREATE INDEX lead_events_lead_idx ON lead_events (lead_id, ts);

CREATE TABLE targets (
  branch_id      text NOT NULL REFERENCES branches (id),
  month          date NOT NULL CHECK (month = date_trunc('month', month)::date),
  target_units   integer NOT NULL,
  target_revenue numeric(16, 2) NOT NULL,
  PRIMARY KEY (branch_id, month)
);

CREATE TABLE deliveries (
  lead_id         text PRIMARY KEY REFERENCES leads (id) ON DELETE CASCADE,
  order_date      date NOT NULL,
  delivery_date   date NOT NULL,
  days_to_deliver integer NOT NULL,
  delay_reason    text
);
CREATE INDEX deliveries_date_idx ON deliveries (delivery_date);
