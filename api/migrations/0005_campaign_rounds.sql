ALTER TABLE scores ADD COLUMN campaign_round INTEGER NOT NULL DEFAULT 1 CHECK (campaign_round >= 1);
ALTER TABLE scores ADD COLUMN previous_run_id TEXT REFERENCES scores(run_id);
CREATE UNIQUE INDEX scores_previous_run ON scores(previous_run_id) WHERE previous_run_id IS NOT NULL;