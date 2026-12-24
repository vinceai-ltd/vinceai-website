CREATE TABLE IF NOT EXISTS knowledge_base (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  keywords TEXT NOT NULL,
  content TEXT NOT NULL,
  url TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL UNIQUE,
  submitted_at TEXT NOT NULL,
  full_name TEXT NOT NULL,
  business_email TEXT NOT NULL,
  company_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  industry TEXT DEFAULT '',
  service_interest TEXT DEFAULT '',
  business_problem TEXT NOT NULL,
  budget TEXT DEFAULT '',
  landing_page TEXT DEFAULT '/',
  referrer TEXT DEFAULT '',
  utm_source TEXT DEFAULT '',
  utm_medium TEXT DEFAULT '',
  utm_campaign TEXT DEFAULT '',
  consent_granted INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'New Enquiry'
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  user_message TEXT NOT NULL,
  assistant_reply TEXT NOT NULL,
  matched_slugs TEXT DEFAULT '',
  model_used TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================================
-- Vince AI Enterprise Operating System (Persistent Memory, Queues & Governance)
-- ============================================================================

CREATE TABLE IF NOT EXISTS agent_memory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  namespace TEXT NOT NULL,
  mem_key TEXT NOT NULL,
  mem_value_json TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(namespace, mem_key)
);

CREATE TABLE IF NOT EXISTS agent_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT DEFAULT '',
  parent_task_id TEXT DEFAULT '',
  assigned_agent TEXT NOT NULL,
  task_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  priority INTEGER NOT NULL DEFAULT 5,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_run_at TEXT NOT NULL DEFAULT (datetime('now')),
  payload_json TEXT NOT NULL DEFAULT '{}',
  result_json TEXT DEFAULT '',
  error_message TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_tasks_idempotency
  ON agent_tasks(idempotency_key) WHERE idempotency_key != '';

CREATE TABLE IF NOT EXISTS dead_letter_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL UNIQUE,
  assigned_agent TEXT NOT NULL,
  task_type TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  error_message TEXT NOT NULL,
  attempts INTEGER NOT NULL,
  moved_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS worker_locks (
  lock_name TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discovered_prospects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id TEXT NOT NULL UNIQUE,
  company_name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  sector TEXT DEFAULT '',
  source TEXT NOT NULL,
  fit_score INTEGER NOT NULL DEFAULT 0,
  fit_tier TEXT NOT NULL DEFAULT 'low',
  outreach_status TEXT NOT NULL DEFAULT 'draft_pending_approval',
  follow_up_at TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS revenue_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id TEXT NOT NULL UNIQUE,
  lead_id TEXT DEFAULT '',
  package_id TEXT NOT NULL,
  amount_gbp REAL NOT NULL DEFAULT 0,
  vat_gbp REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pipeline',
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS daily_executive_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_date TEXT NOT NULL UNIQUE,
  summary_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS human_workforce (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  department TEXT NOT NULL,
  employment_status TEXT NOT NULL DEFAULT 'pending_verification',
  weekly_capacity_hours REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS human_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id TEXT NOT NULL UNIQUE,
  member_id TEXT NOT NULL,
  lead_id TEXT DEFAULT '',
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  due_date TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS agent_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  msg_id TEXT NOT NULL UNIQUE,
  from_agent TEXT NOT NULL,
  to_agent TEXT NOT NULL,
  task_id TEXT DEFAULT '',
  subject TEXT NOT NULL,
  body_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS approval_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  approval_id TEXT NOT NULL UNIQUE,
  task_id TEXT DEFAULT '',
  requested_by TEXT NOT NULL,
  action_type TEXT NOT NULL,
  target_ref TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT DEFAULT '',
  review_note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT DEFAULT '',
  status TEXT NOT NULL,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS system_controls (
  control_key TEXT PRIMARY KEY,
  control_value TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS prospect_qualifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL UNIQUE,
  company_name TEXT NOT NULL,
  domain TEXT DEFAULT '',
  fit_score INTEGER NOT NULL DEFAULT 0,
  fit_tier TEXT NOT NULL DEFAULT 'low',
  recommended_stage TEXT NOT NULL DEFAULT 'Stage 1',
  recommended_package TEXT NOT NULL DEFAULT 'discovery-consultation',
  research_summary TEXT NOT NULL DEFAULT '',
  qualification_status TEXT NOT NULL DEFAULT 'new',
  crm_synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO system_controls (control_key, control_value, updated_by) VALUES
  ('kill_switch', '0', 'system'),
  ('daily_run_limit', '50', 'system'),
  ('max_tokens_per_run', '1500', 'system'),
  ('max_tokens_per_day', '20000', 'system'),
  ('tokens_today', '0', 'system'),
  ('runs_today', '0', 'system'),
  ('runs_date', '1970-01-01', 'system');
