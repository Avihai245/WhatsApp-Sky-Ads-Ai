-- Each person's own language. NULL: never chosen, follow the browser.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS locale TEXT CHECK (locale IN ('he', 'en'));
