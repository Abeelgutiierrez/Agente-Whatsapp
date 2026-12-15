import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

// Métricas del embudo de /diagnostico. Cada visitante lleva un identificador
// anónimo (aleatorio, en su navegador): aquí no se guardan nombres, teléfonos
// ni IP. Las respuestas del diagnóstico son rangos («entre 5 y 15»).
export type FunnelEvent = {
  visitor: string;
  event: string;
  detail?: Record<string, string | number> | null;
  campaign?: string | null;
  source?: string | null;
};
export type StoredEvent = {
  visitor: string;
  event: string;
  detail: Record<string, string | number> | null;
  campaign: string | null;
  source: string | null;
  at: number;
};

/** Días que se guardan los eventos. */
const KEEP_DAYS = 400;

export class Metrics {
  db: Database.Database;
  private inserts = 0;
  constructor(filename: string) {
    if (filename !== ":memory:")
      fs.mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new Database(filename);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("busy_timeout = 5000");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS funnel_events (
        id INTEGER PRIMARY KEY,
        visitor TEXT NOT NULL,
        event TEXT NOT NULL,
        detail TEXT,
        campaign TEXT,
        source TEXT,
        at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS funnel_events_at ON funnel_events (at);
    `);
  }
  record(e: FunnelEvent, at = Date.now()) {
    this.db
      .prepare(
        "INSERT INTO funnel_events (visitor, event, detail, campaign, source, at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        e.visitor,
        e.event,
        e.detail ? JSON.stringify(e.detail) : null,
        e.campaign || null,
        e.source || null,
        at,
      );
    if (++this.inserts % 500 === 0)
      this.db
        .prepare("DELETE FROM funnel_events WHERE at < ?")
        .run(at - KEEP_DAYS * 86400000);
  }
  /** Eventos desde `from` (ms), en orden. */
  since(from: number): StoredEvent[] {
    return this.between(from, Number.MAX_SAFE_INTEGER);
  }
  /** Eventos entre `from` y `to` (ms, ambos incluidos), en orden. */
  between(from: number, to: number): StoredEvent[] {
    return (
      this.db
        .prepare(
          "SELECT visitor, event, detail, campaign, source, at FROM funnel_events WHERE at >= ? AND at <= ? ORDER BY at",
        )
        .all(from, to) as (Omit<StoredEvent, "detail"> & {
        detail: string | null;
      })[]
    ).map((r) => ({ ...r, detail: r.detail ? JSON.parse(r.detail) : null }));
  }
  close() {
    this.db.close();
  }
}

const globalMetrics = globalThis as unknown as { anaxMetrics?: Metrics };
export function getMetrics() {
  const demo =
    process.env.DEMO_DB_PATH || path.join(process.cwd(), "data", "armonia.db");
  return (globalMetrics.anaxMetrics ??= new Metrics(
    process.env.METRICS_DB_PATH || path.join(path.dirname(demo), "metrics.db"),
  ));
}
