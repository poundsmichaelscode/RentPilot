alter table public.notification_deliveries
  add column if not exists automatic_retry_suppressed_at timestamptz;

create index if not exists
  notification_deliveries_reconciliation_idx
on public.notification_deliveries (
  status,
  created_at
)
where automatic_retry_suppressed_at is null;
