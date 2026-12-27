ALTER TABLE ranges ADD COLUMN storefront_pages TEXT NOT NULL DEFAULT '["padel"]';

UPDATE ranges
SET storefront_pages = CASE
  WHEN LOWER(TRIM(COALESCE(storefront_path, ''))) = 'pickle' THEN '["pickle"]'
  ELSE '["padel"]'
END;
