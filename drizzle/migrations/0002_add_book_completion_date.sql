ALTER TABLE public.books ADD COLUMN completed_on date;

COMMENT ON COLUMN public.books.completed_on IS 'Book-level completion date. NULL means not completed; independent of archived and reading_logs.';