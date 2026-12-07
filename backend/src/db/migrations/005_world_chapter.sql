-- Optional cinematic investigation/choice/puzzle configuration for a world.
-- NULL keeps the original Phaser challenge and preserves existing projects.
ALTER TABLE worlds ADD COLUMN chapter TEXT NULL CHECK (chapter IS NULL OR json_valid(chapter));
