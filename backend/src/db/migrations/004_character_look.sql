-- GIFTQUEST migration 004: per-character appearance for the generated figure (skin, hair, eyes, hair style, earrings).
-- Additive: existing characters get '{}' = automatic look (unchanged). Owner request 2026-12-04 (FIX-10).
ALTER TABLE characters ADD COLUMN look TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(look));
