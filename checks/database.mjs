import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
// Run the same migration and statements as the hosted Worker on a disposable database.
export function testDatabase() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("drizzle/" + file, "utf8"));
  return {
    db,
    prepare(sql) {
      const stmt = db.prepare(sql);
      const query = (args = []) => ({
        bind(...values) {
          return query(values);
        },
        async first() {
          return stmt.get(...args) || null;
        },
        async all() {
          return { results: stmt.all(...args) };
        },
        async run() {
          if (stmt.columns().length) return { results: stmt.all(...args) };
          return { meta: stmt.run(...args) };
        },
      });
      return query();
    },
    async batch(stmts) {
      db.exec("BEGIN");
      try {
        const rows = [];
        for (const stmt of stmts) rows.push(await stmt.run());
        db.exec("COMMIT");
        return rows;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
