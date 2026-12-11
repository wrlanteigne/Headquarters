-- v159 security review: the shift trigger function is only meant to run as a trigger; nobody should call it over the API.
-- (Postgres checks EXECUTE when a trigger is created, not when it fires, so the trigger keeps working.)
revoke execute on function public.notify_shift_change() from public, anon, authenticated;
