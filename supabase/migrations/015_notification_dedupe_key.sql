begin;

alter table public.notifications
  add column if not exists dedupe_key text;

alter table public.notifications
  drop constraint if exists notifications_dedupe_key_length_check;

alter table public.notifications
  add constraint notifications_dedupe_key_length_check
  check (
    dedupe_key is null
    or char_length(dedupe_key) between 1 and 250
  );

create unique index
if not exists notifications_dedupe_key_uidx
on public.notifications(dedupe_key)
where dedupe_key is not null;

comment on column
public.notifications.dedupe_key
is
'Optional deterministic key used to prevent duplicate notification events during retries.';

commit;
