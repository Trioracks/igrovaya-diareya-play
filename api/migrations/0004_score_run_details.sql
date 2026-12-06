ALTER TABLE scores ADD COLUMN duration_ms INTEGER CHECK (duration_ms >= 0);
ALTER TABLE scores ADD COLUMN finish_level INTEGER CHECK (finish_level BETWEEN 1 AND 4);
ALTER TABLE scores ADD COLUMN finish_progress INTEGER CHECK (finish_progress BETWEEN 0 AND 100);
