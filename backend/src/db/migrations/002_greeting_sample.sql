-- GIFTQUEST migration 002: mark greetings that are sample/placeholder text (owner instruction 2026-12-04, CNT-06).
-- Additive: existing greetings default to "not a sample". Project schema version stays 1 (field has a default).
ALTER TABLE greetings ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1));
