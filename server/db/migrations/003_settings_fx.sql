-- Account-level settings (shared by everyone using the workspace) and cached exchange rates.

CREATE TABLE app_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fx_rates (
  base       text PRIMARY KEY,
  rates      jsonb NOT NULL,
  source     text NOT NULL,
  rates_date date NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
