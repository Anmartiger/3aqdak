import pg from "pg";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Review } from "./review.ts";

// Replit's PostgreSQL sets DATABASE_URL. The deployment's own disk is not kept between deploys, so nothing is stored there.
pg.types.setTypeParser(1082, (v) => v); // DATE stays "YYYY-MM-DD", no timezone shift
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
let ready: Promise<unknown> | null = null;

async function q<T = any>(sql: string, args: unknown[] = []): Promise<T[]> {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, pass TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INT NOT NULL REFERENCES users ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
    CREATE TABLE IF NOT EXISTS contracts (
      id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users ON DELETE CASCADE, title TEXT NOT NULL, end_date DATE,
      review JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS contracts_user ON contracts (user_id);
  `).catch((e) => { ready = null; throw e; });
  await ready;
  return (await pool.query(sql, args)).rows;
}

export type User = { id: number; username: string };
export type ContractRow = { id: number; title: string; endDate: string | null; createdAt: string };

const hash = (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
function verify(password: string, stored: string) {
  const [salt, h] = stored.split(":");
  return timingSafeEqual(Buffer.from(h, "hex"), scryptSync(password, salt, 64));
}

export async function signup(username: string, password: string): Promise<User | null> {
  const rows = await q<User>("INSERT INTO users (username, pass) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING id, username", [username, hash(password)]);
  return rows[0] ?? null;
}
export async function login(username: string, password: string): Promise<User | null> {
  const [r] = await q("SELECT id, username, pass FROM users WHERE username = $1", [username]);
  return r && verify(password, r.pass) ? { id: r.id, username: r.username } : null;
}

export const SESSION_DAYS = 30;
export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await q("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [token, userId, SESSION_DAYS]);
  return token;
}
export async function sessionUser(token: string): Promise<User | null> {
  const [r] = await q<User>("SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = $1 AND s.expires_at > now()", [token]);
  return r ?? null;
}
export const endSession = (token: string) => q("DELETE FROM sessions WHERE token = $1", [token]);

const row = (r: any): ContractRow => ({ id: r.id, title: r.title, endDate: r.end_date, createdAt: r.created_at.toISOString() });

export const validDate = (d: unknown): d is string | null => d === null || (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)));

export async function saveContract(userId: number, title: string, endDate: string | null, review: Review): Promise<number> {
  const [r] = await q("INSERT INTO contracts (user_id, title, end_date, review) VALUES ($1, $2, $3, $4) RETURNING id", [userId, title, endDate, review]);
  return r.id;
}
export async function listContracts(userId: number): Promise<ContractRow[]> {
  return (await q("SELECT id, title, end_date, created_at FROM contracts WHERE user_id = $1 ORDER BY end_date ASC NULLS LAST, id DESC", [userId])).map(row);
}
/** Owner-only: another user's id reads as not found. */
export async function getContract(userId: number, id: number): Promise<(ContractRow & { review: Review }) | null> {
  const [r] = await q("SELECT * FROM contracts WHERE id = $1 AND user_id = $2", [id, userId]);
  return r ? { ...row(r), review: r.review } : null;
}
export async function setEndDate(userId: number, id: number, endDate: string | null) {
  return (await q("UPDATE contracts SET end_date = $3 WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId, endDate])).length > 0;
}
export async function deleteContract(userId: number, id: number) {
  return (await q("DELETE FROM contracts WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId])).length > 0;
}
/** In-app follow-up: saved contracts ending within 30 days (or already ended in the last 30). */
export async function dueSoon(userId: number): Promise<number> {
  const [r] = await q("SELECT count(*)::int AS n FROM contracts WHERE user_id = $1 AND end_date BETWEEN current_date - 30 AND current_date + 30", [userId]);
  return r.n;
}
