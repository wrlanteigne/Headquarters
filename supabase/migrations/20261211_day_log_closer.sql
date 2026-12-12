-- v163: the check-in's optional reflection ("What did I do today that brought me closer to the life I want?").
alter table public.day_log add column if not exists closer text check (closer is null or char_length(closer) <= 500);
