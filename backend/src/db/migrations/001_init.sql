-- GIFTQUEST local database, migration 001 (DEV-015).
-- Note: references to assets/characters/rewards use the default NO ACTION (checked at end of statement),
-- so deleting an in-use asset fails while whole-project cascades still succeed.
-- All content entities are namespaced by project: PRIMARY KEY (project_id, id).
-- References cannot cross project boundaries (composite foreign keys).
-- Large media files live on disk (data/media); only metadata + relative paths are stored here.

CREATE TABLE projects (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL CHECK (length(trim(title)) > 0),
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  schema_version INTEGER NOT NULL,
  revision       INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  meta           TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(meta)),   -- subtitle, edition, tagline, settings
  owner_id       TEXT NULL,                                              -- future multi-tenant use (C)
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE celebrant_profiles (
  project_id     TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  celebrant_name TEXT NOT NULL DEFAULT '',
  nickname       TEXT NOT NULL DEFAULT '',
  age            INTEGER NULL CHECK (age IS NULL OR age BETWEEN 0 AND 150),
  occasion       TEXT NOT NULL DEFAULT '',
  birthday       TEXT NULL,
  delivery_date  TEXT NULL,
  dna            TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(dna))
);

CREATE TABLE assets (
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id            TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('image', 'audio', 'video')),
  mime          TEXT NOT NULL,
  bytes         INTEGER NOT NULL CHECK (bytes >= 0),
  sha256        TEXT NOT NULL,
  storage_path  TEXT NOT NULL,          -- relative to the media root, e.g. <projectId>/<assetId>.png
  original_name TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'submitted'
                CHECK (status IN ('placeholder', 'submitted', 'generated', 'approved', 'integrated')),
  rights        TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  PRIMARY KEY (project_id, id)
);

CREATE TABLE characters (
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  species      TEXT NOT NULL CHECK (species IN ('human', 'dog', 'cat', 'fictional', 'other')),
  relationship TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  permission   TEXT NOT NULL DEFAULT 'pending' CHECK (permission IN ('pending', 'granted', 'declined', 'not_required')),
  is_hero      INTEGER NOT NULL DEFAULT 0 CHECK (is_hero IN (0, 1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  color        TEXT NULL,
  PRIMARY KEY (project_id, id)
);

CREATE TABLE character_assets (
  project_id   TEXT NOT NULL,
  character_id TEXT NOT NULL,
  slot         TEXT NOT NULL CHECK (slot IN ('photo', 'portrait', 'sprite', 'voice', 'video')),
  asset_id     TEXT NOT NULL,
  PRIMARY KEY (project_id, character_id, slot),
  FOREIGN KEY (project_id, character_id) REFERENCES characters(project_id, id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, asset_id) REFERENCES assets(project_id, id)
);

CREATE TABLE rewards (
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id            TEXT NOT NULL,
  label         TEXT NOT NULL CHECK (length(trim(label)) > 0),
  quality       TEXT NOT NULL DEFAULT '',
  is_key        INTEGER NOT NULL DEFAULT 1 CHECK (is_key IN (0, 1)),
  color         TEXT NOT NULL DEFAULT '#FFDC96',
  icon_asset_id TEXT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, id),
  FOREIGN KEY (project_id, icon_asset_id) REFERENCES assets(project_id, id)
);

CREATE TABLE worlds (
  project_id          TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id                  TEXT NOT NULL,
  sort_order          INTEGER NOT NULL,
  title               TEXT NOT NULL CHECK (length(trim(title)) > 0),
  subtitle            TEXT NOT NULL DEFAULT '',
  dna_link            TEXT NOT NULL DEFAULT '',
  theme               TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(theme)),
  background_asset_id TEXT NULL,
  music_asset_id      TEXT NULL,
  cast_members        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(cast_members)),
  PRIMARY KEY (project_id, id),
  UNIQUE (project_id, sort_order),
  FOREIGN KEY (project_id, background_asset_id) REFERENCES assets(project_id, id),
  FOREIGN KEY (project_id, music_asset_id) REFERENCES assets(project_id, id)
);

CREATE TABLE challenges (
  project_id TEXT NOT NULL,
  id         TEXT NOT NULL,
  world_id   TEXT NOT NULL,
  title      TEXT NOT NULL CHECK (length(trim(title)) > 0),
  objective  TEXT NOT NULL DEFAULT '',
  mechanic   TEXT NOT NULL CHECK (mechanic IN ('collect', 'rescue', 'catch', 'match', 'order', 'dialogue')),
  target     INTEGER NOT NULL CHECK (target > 0),
  config     TEXT NOT NULL CHECK (json_valid(config)),
  reward_id  TEXT NULL,
  PRIMARY KEY (project_id, id),
  UNIQUE (project_id, world_id),
  FOREIGN KEY (project_id, world_id) REFERENCES worlds(project_id, id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, reward_id) REFERENCES rewards(project_id, id)
);

CREATE TABLE scenes (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  title      TEXT NOT NULL DEFAULT '',
  placement  TEXT NOT NULL CHECK (placement IN ('prologue', 'world-intro', 'world-outro', 'finale')),
  world_id   TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, id),
  FOREIGN KEY (project_id, world_id) REFERENCES worlds(project_id, id) ON DELETE CASCADE
);

CREATE TABLE dialogues (
  project_id     TEXT NOT NULL,
  id             TEXT NOT NULL,
  scene_id       TEXT NOT NULL,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  speaker_id     TEXT NULL,                -- NULL = narrator
  text           TEXT NOT NULL CHECK (length(trim(text)) > 0),
  kind           TEXT NOT NULL DEFAULT 'fiction' CHECK (kind IN ('fiction', 'authentic')),
  approved       INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  audio_asset_id TEXT NULL,
  PRIMARY KEY (project_id, id),
  FOREIGN KEY (project_id, scene_id) REFERENCES scenes(project_id, id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, speaker_id) REFERENCES characters(project_id, id),
  FOREIGN KEY (project_id, audio_asset_id) REFERENCES assets(project_id, id)
);

CREATE TABLE greetings (
  project_id        TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  id                TEXT NOT NULL,
  from_character_id TEXT NULL,
  from_name         TEXT NOT NULL DEFAULT '',
  text              TEXT NOT NULL DEFAULT '',
  media_asset_id    TEXT NULL,
  approved          INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, id),
  FOREIGN KEY (project_id, from_character_id) REFERENCES characters(project_id, id),
  FOREIGN KEY (project_id, media_asset_id) REFERENCES assets(project_id, id)
);

CREATE TABLE finales (
  project_id       TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  title            TEXT NOT NULL DEFAULT '',
  narrator_line    TEXT NOT NULL DEFAULT '',
  birthday_message TEXT NOT NULL DEFAULT '',
  config           TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(config))   -- reasons, gift reveal, required rewards, media
);

CREATE TABLE progress (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  player_id  TEXT NOT NULL,
  data       TEXT NOT NULL CHECK (json_valid(data)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_id, player_id)
);

CREATE TABLE app_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL CHECK (json_valid(value))
);

CREATE INDEX idx_assets_project ON assets(project_id);
CREATE INDEX idx_characters_project ON characters(project_id, sort_order);
CREATE INDEX idx_worlds_project ON worlds(project_id, sort_order);
CREATE INDEX idx_scenes_project ON scenes(project_id, placement, sort_order);
CREATE INDEX idx_dialogues_scene ON dialogues(project_id, scene_id, sort_order);
CREATE INDEX idx_greetings_project ON greetings(project_id, sort_order);
