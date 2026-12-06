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
