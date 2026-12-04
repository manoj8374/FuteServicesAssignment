-- Records when the latest AI attempt started. If the server dies mid-run the
-- comparison would stay 'pending' forever; with this column a stale pending
-- run can be retried safely.
ALTER TABLE comparisons ADD COLUMN last_attempt_at timestamptz;
