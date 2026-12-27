-- Apply to a fresh PostgreSQL database. Do not store API keys in these tables.
CREATE TABLE IF NOT EXISTS shipments (
  id text PRIMARY KEY,
  awb text NOT NULL,
  brand text,
  reason_code text NOT NULL,
  attempted_at timestamptz,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipments_awb_idx ON shipments (awb);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS contact_hash text;

CREATE TABLE IF NOT EXISTS contact_opt_outs (
  contact_hash text PRIMARY KEY,
  opted_out_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY,
  shipment_id text NOT NULL REFERENCES shipments(id),
  language text,
  status text NOT NULL DEFAULT 'active',
  human_takeover boolean NOT NULL DEFAULT false,
  opted_out boolean NOT NULL DEFAULT false,
  reminder_due_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_shipment_idx ON conversations (shipment_id);
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS eval_credential text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS opt_out_operation_id uuid;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS pending_outcome jsonb;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS pending_operation_id uuid;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS customer_token_hash text UNIQUE;

CREATE TABLE IF NOT EXISTS messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES conversations(id),
  sender text NOT NULL CHECK (sender IN ('customer','agent','operator','system')),
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id, id);

CREATE TABLE IF NOT EXISTS timeline_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shipment_id text NOT NULL REFERENCES shipments(id),
  event_type text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tms_operations (
  id uuid PRIMARY KEY,
  shipment_id text NOT NULL REFERENCES shipments(id),
  operation text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE tms_operations ADD COLUMN IF NOT EXISTS payload_hash text;

-- Slot reservation is atomic and shared by all serverless instances.
CREATE TABLE IF NOT EXISTS tms_rate_slots (
  key_hash text PRIMARY KEY,
  next_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_state (
  name text PRIMARY KEY,
  next_page integer NOT NULL DEFAULT 1,
  lease_id uuid,
  lease_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shipment_write_leases (
  shipment_id text PRIMARY KEY REFERENCES shipments(id),
  lease_id uuid NOT NULL,
  lease_until timestamptz NOT NULL
);
