import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import type { State } from "@/domain/types";
import { createSeed, SEED_VERSION } from "@/domain/seed";
import { DomainError, emptyAgenda } from "@/domain/operations";

/** Sesión usada por los tests y scripts que no pasan una cookie. */
export const LOCAL_SID = "local";
const HOUR = 60 * 60 * 1000;
const number = (value: string | undefined, fallback: number) =>
  Number.isFinite(Number(value)) && value !== "" && value !== undefined
    ? Number(value)
    : fallback;
export const LIMITS = {
  /** Horas que vive una sesión de demo sin actividad. */
  ttlMs: number(process.env.DEMO_SESSION_TTL_HOURS, 24) * HOUR,
  /** Reservas nuevas máximas por sesión. */
  bookingsPerSession: number(process.env.DEMO_MAX_BOOKINGS, 30),
  /** Sesiones nuevas máximas por IP y hora. */
  sessionsPerIpHour: number(process.env.DEMO_SESSIONS_PER_IP_HOUR, 20),
};

type SessionRow = { state: string; base_bookings: number };

/**
 * Cada visitante de la demo tiene su propio estado (JSON) en la tabla
 * `sessions`. Así nadie ve ni modifica las reservas de otro.
 */
export class Store {
  db: Database.Database;
  private calls = 0;
  constructor(filename: string) {
    if (filename !== ":memory:")
      fs.mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new Database(filename);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("busy_timeout = 5000");
    this.db.exec(
      fs.readFileSync(
        path.join(process.cwd(), "src/server/migrations/002_sessions.sql"),
        "utf8",
      ),
    );
    this.cleanup();
  }
  /** Borra las sesiones sin actividad desde hace más de 24 h. */
  cleanup(now = Date.now()) {
    return this.db
      .prepare("DELETE FROM sessions WHERE updated_at < ?")
      .run(now - LIMITS.ttlMs).changes;
  }
  private tick() {
    if (++this.calls % 200 === 0) this.cleanup();
  }
  private row(sid: string) {
    const row = this.db
      .prepare("SELECT state, base_bookings FROM sessions WHERE sid = ?")
      .get(sid) as SessionRow | undefined;
    if (!row) return row;
    // Sesiones creadas con una versión anterior de los datos de ejemplo
    // (sin conversaciones ni lista de espera): se regeneran.
    const state = JSON.parse(row.state) as State;
    if (state.meta.seedVersion === SEED_VERSION) return row;
    const seed = createSeed(new Date(state.meta.now), state.meta.sector);
    seed.meta.revision = state.meta.revision + 1;
    seed.meta.onboarded = state.meta.onboarded;
    if (state.meta.onboarded) seed.business.name = state.business.name;
    if (state.meta.empty) emptyAgenda(seed);
    const fresh = JSON.stringify(seed);
    this.db
      .prepare(
        "UPDATE sessions SET state = ?, base_bookings = ? WHERE sid = ?",
      )
      .run(fresh, seed.bookings.length, sid);
    return { state: fresh, base_bookings: seed.bookings.length };
  }
  private create(sid: string, ip: string, reference?: Date): State {
    const now = Date.now();
    if (ip) {
      const recent = (
        this.db
          .prepare(
            "SELECT COUNT(*) AS n FROM sessions WHERE ip = ? AND created_at > ?",
          )
          .get(ip, now - HOUR) as { n: number }
      ).n;
      if (recent >= LIMITS.sessionsPerIpHour)
        throw new DomainError(
          "Se han abierto demasiadas demos desde esta conexión. Espera un rato y vuelve a probar.",
          429,
        );
    }
    const seed = createSeed(reference);
    this.db
      .prepare(
        "INSERT INTO sessions (sid, state, ip, base_bookings, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(sid, JSON.stringify(seed), ip, seed.bookings.length, now, now);
    return seed;
  }
  private write(sid: string, state: State) {
    this.db
      .prepare("UPDATE sessions SET state = ?, updated_at = ? WHERE sid = ?")
      .run(JSON.stringify(state), Date.now(), sid);
  }
  /** Estado de la sesión; si no existe, se crea desde el seed. */
  read(sid = LOCAL_SID, ip = ""): State {
    this.tick();
    const row = this.row(sid);
    return row
      ? (JSON.parse(row.state) as State)
      : this.db.transaction(() => this.create(sid, ip)).immediate();
  }
  mutate<T>(action: (state: State) => T, sid = LOCAL_SID, ip = ""): T {
    this.tick();
    return this.db
      .transaction(() => {
        const row = this.row(sid);
        const state = row
          ? (JSON.parse(row.state) as State)
          : this.create(sid, ip);
        const base = row?.base_bookings ?? state.bookings.length;
        const result = action(state);
        if (state.bookings.length - base > LIMITS.bookingsPerSession)
          throw new DomainError(
            "Has llegado al máximo de reservas de esta demo. Restablécela desde Configuración para seguir probando.",
            429,
          );
        state.meta.revision++;
        this.write(sid, state);
        return result;
      })
      .immediate();
  }
  /**
   * Cambia de golpe los datos de la sesión (vaciar la agenda, cargar los de
   * ejemplo, personalizar). El límite de reservas nuevas cuenta desde aquí.
   */
  replace<T>(action: (state: State) => T, sid = LOCAL_SID, ip = ""): T {
    this.tick();
    return this.db
      .transaction(() => {
        const row = this.row(sid);
        const state = row
          ? (JSON.parse(row.state) as State)
          : this.create(sid, ip);
        const result = action(state);
        state.meta.revision++;
        this.db
          .prepare(
            "UPDATE sessions SET state = ?, base_bookings = ?, updated_at = ? WHERE sid = ?",
          )
          .run(JSON.stringify(state), state.bookings.length, Date.now(), sid);
        return result;
      })
      .immediate();
  }
  /** Vuelve a los datos iniciales solo en esta sesión. */
  reset(reference?: Date, sid = LOCAL_SID, ip = ""): State {
    return this.db
      .transaction(() => {
        const row = this.row(sid);
        const revision = row
          ? (JSON.parse(row.state) as State).meta.revision
          : 0;
        if (!row) this.create(sid, ip, reference);
        const seed = createSeed(reference);
        seed.meta.revision = revision + 1;
        this.db
          .prepare(
            "UPDATE sessions SET state = ?, base_bookings = ?, updated_at = ? WHERE sid = ?",
          )
          .run(JSON.stringify(seed), seed.bookings.length, Date.now(), sid);
        return seed;
      })
      .immediate();
  }
  close() {
    this.db.close();
  }
}
const globalDb = globalThis as unknown as { armoniaStore?: Store };
export function getStore() {
  return (globalDb.armoniaStore ??= new Store(
    process.env.DEMO_DB_PATH || path.join(process.cwd(), "data", "armonia.db"),
  ));
}
