WITH cohorts AS (
  SELECT run_id, MAX(cause) AS cohort FROM events WHERE kind = 'test_run' GROUP BY run_id
),
observations AS (
  SELECT e.*, COALESCE(c.cohort, CASE WHEN e.kind = 'visit' THEN e.cause END, 'public') AS cohort
  FROM events e LEFT JOIN cohorts c ON c.run_id = e.run_id
),
results AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY run_id ORDER BY seq DESC) AS rank
  FROM observations WHERE kind = 'stage' || level || '_result'
),
sections AS (
  SELECT version, cohort, level, zone, COUNT(DISTINCT run_id) AS reached_runs
  FROM observations WHERE kind IN ('zone', 'stage' || level || '_zone')
  GROUP BY version, cohort, level, zone
),
tap_windows AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY run_id, level, attempt, cause ORDER BY seq) AS tap_rank
  FROM observations WHERE kind = 'stage' || level || '_tap'
),
metrics AS (
  SELECT version, cohort, 0 AS level, NULL AS section, 'page_opens' AS metric, NULL AS cause,
         COUNT(DISTINCT run_id) AS count, NULL AS value, NULL AS affected_runs, NULL AS reached_runs
  FROM observations WHERE kind = 'visit' GROUP BY version, cohort
  UNION ALL
  SELECT version, cohort, 0, NULL, 'runs_started', NULL, COUNT(DISTINCT run_id), NULL, NULL, NULL
  FROM observations WHERE kind = 'start' GROUP BY version, cohort
  UNION ALL
  SELECT o.version, o.cohort, 0, NULL, 'runs_without_result', NULL, COUNT(DISTINCT o.run_id), NULL, NULL, NULL
  FROM observations o LEFT JOIN results r ON r.run_id = o.run_id AND r.rank = 1
  WHERE o.kind = 'start' AND r.run_id IS NULL
  GROUP BY o.version, o.cohort
  UNION ALL
  SELECT version, cohort, 0, NULL, 'average_score', NULL, COUNT(*), ROUND(AVG(value), 1), NULL, NULL
  FROM results WHERE rank = 1 GROUP BY version, cohort
  UNION ALL
  SELECT version, cohort, level, NULL, 'outcomes', cause, COUNT(*), NULL, NULL, NULL
  FROM results WHERE rank = 1 GROUP BY version, cohort, level, cause
  UNION ALL
  SELECT version, cohort, level, NULL, 'level_entered', NULL, COUNT(DISTINCT run_id), NULL, NULL, NULL
  FROM observations WHERE kind IN ('start', 'stage' || level || '_start')
  GROUP BY version, cohort, level
  UNION ALL
  SELECT version, cohort, level, NULL, 'level_cleared', NULL, COUNT(DISTINCT run_id), NULL, NULL, NULL
  FROM observations WHERE kind IN ('clear','stage' || level || '_clear')
  GROUP BY version, cohort, level
  UNION ALL
  SELECT version, cohort, level, NULL, 'continues', NULL, COUNT(*), NULL, COUNT(DISTINCT run_id), NULL
  FROM observations WHERE kind IN ('continue','stage' || level || '_continue')
  GROUP BY version, cohort, level
  UNION ALL
  SELECT version, cohort, level, zone,
         CASE value WHEN 1 THEN 'tap_success' WHEN 2 THEN 'tap_cooldown' ELSE 'tap_missed' END,
         cause, COUNT(*), ROUND(AVG(at_ms)), COUNT(DISTINCT run_id), NULL
  FROM tap_windows WHERE tap_rank = 1
  GROUP BY version, cohort, level, zone, cause, value
  UNION ALL
  SELECT o.version, o.cohort, o.level, o.zone,
         CASE WHEN o.kind IN ('death','stage' || o.level || '_death') THEN 'deaths'
              WHEN o.kind IN ('fall','stage' || o.level || '_fall') THEN 'falls' ELSE 'damage' END,
         o.cause, COUNT(*), NULL, COUNT(DISTINCT o.run_id), s.reached_runs
  FROM observations o LEFT JOIN sections s
    ON s.version = o.version AND s.cohort = o.cohort AND s.level = o.level AND s.zone = o.zone
  WHERE o.kind IN ('death','damage','fall','stage' || o.level || '_death',
                   'stage' || o.level || '_damage','stage' || o.level || '_fall')
  GROUP BY o.version, o.cohort, o.level, o.zone, o.kind, o.cause, s.reached_runs
)
SELECT * FROM metrics ORDER BY version, cohort, level, metric, count DESC, section, cause;
