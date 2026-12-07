ALTER TABLE events ADD COLUMN campaign_round INTEGER CHECK (campaign_round >= 1);
ALTER TABLE events ADD COLUMN health_after INTEGER CHECK (health_after BETWEEN 0 AND 100);
ALTER TABLE events ADD COLUMN damage_detail TEXT;

CREATE INDEX events_health_lookup ON events(level, zone, cause, at_ms)
WHERE kind IN ('damage','fall','stage2_damage','stage2_fall','stage3_damage','stage3_fall','stage4_damage','stage4_fall');

CREATE VIEW health_losses AS
SELECT e.run_id, e.seq, e.version, e.level, e.zone, e.attempt,
       COALESCE(e.campaign_round, s.campaign_round) AS campaign_round,
       e.at_ms, e.received_at, e.kind, e.cause, e.value AS amount, e.health_after, e.damage_detail,
       CASE WHEN e.level=2 OR (e.level=3 AND e.zone IN ('bulldog','doberman','efim')) THEN 'hp' ELSE 'heart' END AS unit,
       CASE WHEN e.health_after IS NOT NULL THEN e.health_after=0
            WHEN EXISTS (
              SELECT 1 FROM events d
              WHERE d.run_id=e.run_id AND d.level=e.level AND d.attempt=e.attempt
                AND d.seq>e.seq AND d.at_ms=e.at_ms AND d.cause IS e.cause
                AND d.kind IN ('death','stage' || e.level || '_death')
            ) THEN 1 END AS fatal
FROM events e LEFT JOIN scores s ON s.run_id=e.run_id
WHERE e.kind IN ('damage','fall','stage2_damage','stage2_fall','stage3_damage','stage3_fall','stage4_damage','stage4_fall') AND e.value>0;

DROP VIEW IF EXISTS run_summary;
CREATE VIEW run_summary AS
WITH per_run AS (
  SELECT run_id,
         MAX(received_at) AS last_seen,
         MAX(kind='visit') AS page_opened,
         MAX(kind='start') AS started,
         MAX(kind='clear') AS cleared_level_one,
         MAX(kind='stage2_start') AS started_level_two,
         MAX(kind='stage2_clear') AS cleared_level_two,
         MAX(kind='stage3_start') AS started_level_three,
         MAX(kind='stage3_clear') AS cleared_level_three,
         MAX(kind='stage4_start') AS started_level_four,
         MAX(kind='stage4_clear') AS cleared_level_four,
         MAX(kind IN ('campaign_clear','stage4_campaign_clear') OR kind GLOB 'stage?_result' AND cause='completed') AS completed,
         MAX(kind='game_over' OR kind GLOB 'stage?_result' AND cause='game_over') AS game_over,
         MAX(kind IN ('quit','stage2_exit','stage3_exit','stage4_exit') OR kind GLOB 'stage?_result' AND cause='exit') AS quit,
         SUM(kind IN ('continue','stage2_continue','stage3_continue','stage4_continue')) AS continues,
         SUM(kind='continue') AS level_one_continues,
         MAX(CASE WHEN kind='continue' THEN seq ELSE 0 END) AS last_continue,
         MAX(CASE WHEN kind='death' THEN seq ELSE 0 END) AS last_death,
         MAX(CASE WHEN kind='exit' THEN seq ELSE 0 END) AS last_exit
  FROM events GROUP BY run_id
),
classified AS (
  SELECT *, CASE
    WHEN NOT started THEN NULL
    WHEN completed THEN 'completed'
    WHEN game_over THEN 'game_over'
    WHEN quit THEN 'quit'
    WHEN NOT cleared_level_one AND last_exit>last_death AND last_death>last_continue
      THEN CASE WHEN level_one_continues>=3 THEN 'game_over' ELSE 'quit' END
    WHEN last_seen>=unixepoch()-1800 THEN 'recent_no_result'
    ELSE 'no_result' END AS outcome
  FROM per_run
)
SELECT COALESCE(SUM(page_opened),0) AS page_opens,
       COALESCE(SUM(started),0) AS runs_started,
       COALESCE(SUM(started*cleared_level_one),0) AS level_one_clears,
       COALESCE(SUM(started*started_level_two),0) AS level_two_starts,
       COALESCE(SUM(started*cleared_level_two),0) AS level_two_clears,
       COALESCE(SUM(started*started_level_three),0) AS level_three_starts,
       COUNT(CASE WHEN outcome='completed' THEN 1 END) AS campaigns_completed,
       COUNT(CASE WHEN outcome='game_over' THEN 1 END) AS game_overs,
       COUNT(CASE WHEN outcome='quit' THEN 1 END) AS explicit_exits,
       COUNT(CASE WHEN outcome='recent_no_result' THEN 1 END) AS recent_runs_without_result,
       COUNT(CASE WHEN outcome='no_result' THEN 1 END) AS inactive_runs_without_result,
       COALESCE(SUM(started*cleared_level_three),0) AS level_three_clears,
       COALESCE(SUM(started*started_level_four),0) AS level_four_starts,
       COALESCE(SUM(started*cleared_level_four),0) AS level_four_clears,
       COALESCE(SUM(started*continues),0) AS continues
FROM classified;
