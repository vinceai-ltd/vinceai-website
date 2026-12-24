/**
 * Zero-dependency local Cloudflare D1 adapter backed by Node 24 `node:sqlite`.
 * Enables running the exact enterprise D1 SQL queries locally and in tests.
 */
import { DatabaseSync } from 'node:sqlite';

export function createLocalD1(filename = ':memory:') {
  const sqlite = new DatabaseSync(filename);

  return {
    async exec(sql) {
      sqlite.exec(sql);
      return { ok: true };
    },
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let bound = [];
      const api = {
        bind(...params) {
          bound = params;
          return api;
        },
        async all() {
          const results = stmt.all(...bound);
          return { results, success: true };
        },
        async first() {
          const row = stmt.get(...bound);
          return row === undefined ? null : row;
        },
        async run() {
          const info = stmt.run(...bound);
          return {
            success: true,
            meta: {
              changes: Number(info.changes || 0),
              last_row_id: Number(info.lastInsertRowid || 0)
            }
          };
        }
      };
      return api;
    },
    close() {
      sqlite.close();
    }
  };
}
