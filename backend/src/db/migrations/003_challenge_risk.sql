-- GIFTQUEST migration 003: per-challenge risk (clock / hearts), owner instruction 2026-12-04 (FIX-04).
-- Additive: existing challenges get no risk ({}), i.e. unchanged behaviour until configured in the Creator.
ALTER TABLE challenges ADD COLUMN risk TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(risk));
