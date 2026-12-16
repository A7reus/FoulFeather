-- Public link to the event page, set by an admin under Settings. Empty hides it.
alter table public.settings add column event_url text not null default ''
  check (event_url = '' or (event_url ~ '^https?://[^[:space:]]+$' and length(event_url) <= 500));
