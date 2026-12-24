ALTER TABLE public.listings
ADD COLUMN IF NOT EXISTS thumbnail_images text[] NOT NULL DEFAULT '{}';