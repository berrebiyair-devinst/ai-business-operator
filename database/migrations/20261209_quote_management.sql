-- Run ONCE against both local and Render databases before deploying new code.
-- Idempotent changes; keeps all existing quotes and quote items.
BEGIN;
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.quotes
  DROP CONSTRAINT IF EXISTS quotes_status_check;
ALTER TABLE public.quotes
  ADD CONSTRAINT quotes_status_check
  CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'cancelled'));
COMMIT;
