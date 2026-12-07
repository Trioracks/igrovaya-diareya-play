import { readFileSync } from "node:fs";

export function prepareLocalDatabase(sql) {
  const migration = name => readFileSync(new URL("./migrations/" + name, import.meta.url), "utf8");
  sql.exec(migration("0001.sql"));
  sql.exec("BEGIN IMMEDIATE");
  try {
    if (!sql.prepare("SELECT 1 FROM pragma_table_info('scores') WHERE name = 'duration_ms'").get()) {
      sql.exec(migration("0004_score_run_details.sql"));
    }
    if (!sql.prepare("SELECT 1 FROM pragma_table_info('scores') WHERE name = 'campaign_round'").get()) {
      sql.exec(migration("0005_campaign_rounds.sql"));
    }
    if (!sql.prepare("SELECT 1 FROM pragma_table_info('events') WHERE name = 'campaign_round'").get()) {
      sql.exec(migration("0006_health_telemetry.sql"));
    }
    sql.exec("COMMIT");
  } catch (error) {
    sql.exec("ROLLBACK");
    throw error;
  }
}

export function openDatabase(sql) {
  function statement(query, values = []) {
    const prepared = sql.prepare(query);
    return {
      bind: (...parameters) => statement(query, parameters),
      all: () => ({ results: prepared.all(...values) }),
      run: () => prepared.columns().length
        ? { results: prepared.all(...values) }
        : prepared.run(...values),
    };
  }
  return {
    prepare: statement,
    batch(statements) {
      sql.exec("BEGIN");
      try {
        const results = statements.map(query => query.run());
        sql.exec("COMMIT");
        return results;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
