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
     OR kind IN ('fall','damage','stage' || level || '_fall','stage' || level || '_damage')
  GROUP BY version, cohort, level, zone
),
tap_windows AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY run_id, level, attempt, cause ORDER BY seq) AS tap_rank
  FROM observations WHERE kind = 'stage' || level || '_tap'
),
slots(n) AS (VALUES (0), (1), (2)),
classified AS (
  SELECT o.*,
         CASE
           WHEN n=0 AND o.kind='visit' THEN 'page_opens'
           WHEN n=0 AND o.kind='start' THEN 'runs_started'
           WHEN n=1 AND o.kind='start' AND r.run_id IS NULL THEN 'runs_without_result'
           WHEN (n=2 AND o.kind='start') OR (n=0 AND o.kind='stage' || o.level || '_start') THEN 'level_entered'
           WHEN n=0 AND o.kind IN ('clear','stage' || o.level || '_clear') THEN 'level_cleared'
           WHEN n=0 AND o.kind IN ('continue','stage' || o.level || '_continue') THEN 'continues'
           WHEN n=0 AND r.seq=o.seq THEN 'average_score'
           WHEN n=1 AND r.seq=o.seq THEN 'outcomes'
           WHEN n=0 AND t.seq=o.seq THEN CASE o.value WHEN 1 THEN 'tap_success' WHEN 2 THEN 'tap_cooldown' ELSE 'tap_missed' END
           WHEN n=0 AND o.kind IN ('death','stage' || o.level || '_death') THEN 'deaths'
           WHEN n=0 AND o.kind IN ('fall','stage' || o.level || '_fall') THEN 'falls'
           WHEN n=0 AND o.kind IN ('damage','stage' || o.level || '_damage') THEN 'damage'
         END AS metric,
         s.reached_runs, h.amount AS lost, h.unit AS health_unit, h.fatal
  FROM observations o LEFT JOIN health_losses h ON h.run_id=o.run_id AND h.seq=o.seq
  LEFT JOIN sections s
    ON s.version = o.version AND s.cohort = o.cohort AND s.level = o.level AND s.zone = o.zone
  LEFT JOIN results r ON r.run_id=o.run_id AND r.rank=1
  LEFT JOIN tap_windows t ON t.run_id=o.run_id AND t.seq=o.seq AND t.tap_rank=1
  CROSS JOIN slots
),
measurements AS (
  SELECT version, cohort, run_id, attempt, metric, lost, health_unit, fatal,
    CASE WHEN metric IN ('page_opens','runs_started','runs_without_result','average_score') THEN 0 ELSE level END AS level,
    CASE WHEN metric LIKE 'tap_%' OR metric IN ('deaths','falls','damage') THEN zone END AS section,
    CASE WHEN metric LIKE 'tap_%' OR metric IN ('deaths','falls','damage','outcomes') THEN cause END AS cause,
    CASE WHEN metric='average_score' THEN value WHEN metric LIKE 'tap_%' THEN at_ms END AS value,
    CASE WHEN metric IN ('deaths','falls','damage') THEN reached_runs END AS reached_runs
  FROM classified WHERE metric IS NOT NULL
)
SELECT version, cohort, level, section, metric, cause,
       CASE WHEN metric IN ('page_opens','runs_started','runs_without_result','level_entered','level_cleared')
            THEN COUNT(DISTINCT run_id) ELSE COUNT(*) END AS count,
       ROUND(AVG(value),1) AS value,
       CASE WHEN metric LIKE 'tap_%' OR metric IN ('continues','deaths','falls','damage')
            THEN COUNT(DISTINCT run_id) END AS affected_runs,
       MAX(reached_runs) AS reached_runs,
       SUM(lost) AS total_lost,
       MAX(health_unit) AS health_unit,
       SUM(fatal) AS fatal_losses,
       COUNT(DISTINCT CASE WHEN lost IS NOT NULL THEN run_id || ':' || attempt END) AS affected_attempts
FROM measurements
GROUP BY version, cohort, level, section, metric, cause
ORDER BY version, cohort, level, metric, count DESC, section, cause;
