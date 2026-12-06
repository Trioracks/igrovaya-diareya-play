DROP VIEW IF EXISTS run_summary;

CREATE VIEW IF NOT EXISTS run_summary AS
WITH per_run AS (
  SELECT run_id,
         MAX(received_at) AS last_seen,
         MAX(kind = 'visit') AS page_opened,
         MAX(kind = 'start') AS started,
         MAX(kind = 'clear') AS cleared_level_one,
         MAX(kind = 'stage2_start') AS started_level_two,
         MAX(kind = 'stage2_clear') AS cleared_level_two,
         MAX(kind = 'stage3_start') AS started_level_three,
         MAX(kind = 'campaign_clear') AS completed,
         MAX(kind = 'game_over') AS game_over,
         MAX(kind IN ('quit', 'stage2_exit', 'stage3_exit')) AS quit,
         SUM(kind = 'continue') AS continues,
         MAX(CASE WHEN kind = 'continue' THEN seq ELSE 0 END) AS last_continue,
         MAX(CASE WHEN kind = 'death' THEN seq ELSE 0 END) AS last_death,
         MAX(CASE WHEN kind = 'exit' THEN seq ELSE 0 END) AS last_exit
  FROM events
  GROUP BY run_id
),
classified AS (
  SELECT *,
    CASE
      WHEN started = 0 THEN NULL
      WHEN completed THEN 'completed'
      WHEN game_over THEN 'game_over'
      WHEN quit THEN 'quit'
      WHEN NOT cleared_level_one AND last_exit > last_death AND last_death > last_continue
        THEN CASE WHEN continues >= 3 THEN 'game_over' ELSE 'quit' END
      WHEN last_seen >= unixepoch() - 1800 THEN 'recent_no_result'
      ELSE 'no_result'
    END AS outcome
  FROM per_run
)
SELECT COALESCE(SUM(page_opened), 0) AS page_opens,
       COALESCE(SUM(started), 0) AS runs_started,
       COALESCE(SUM(started * cleared_level_one), 0) AS level_one_clears,
       COALESCE(SUM(started * started_level_two), 0) AS level_two_starts,
       COALESCE(SUM(started * cleared_level_two), 0) AS level_two_clears,
       COALESCE(SUM(started * started_level_three), 0) AS level_three_starts,
       COUNT(CASE WHEN outcome = 'completed' THEN 1 END) AS campaigns_completed,
       COUNT(CASE WHEN outcome = 'game_over' THEN 1 END) AS game_overs,
       COUNT(CASE WHEN outcome = 'quit' THEN 1 END) AS explicit_exits,
       COUNT(CASE WHEN outcome = 'recent_no_result' THEN 1 END) AS recent_runs_without_result,
       COUNT(CASE WHEN outcome = 'no_result' THEN 1 END) AS inactive_runs_without_result
FROM classified;
