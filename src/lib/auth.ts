import { queryOne, run } from "./db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

const SESSION_SECRET = process.env.SESSION_SECRET || "dev-only-insecure-secret";
const COOKIE_NAME = "cbh_session";
const SESSION_DAYS = 30;

export interface AdminRow {
  id: number;
  email: string;
  password_hash: string;
  created_at: string;
}

export async function getAdmin(): Promise<AdminRow | undefined> {
  return queryOne<AdminRow>("SELECT * FROM admin WHERE id = 1");
}

export async function hasAdmin(): Promise<boolean> {
  return !!(await getAdmin());
}

export async function createAdmin(email: string, password: string) {
  const hash = bcrypt.hashSync(password, 10);
  await run(
    "INSERT INTO admin (id, email, password_hash) VALUES (1, $1, $2) ON CONFLICT (id) DO UPDATE SET email = excluded.email, password_hash = excluded.password_hash",
    [email, hash]
  );
}

export async function verifyPassword(email: string, password: string): Promise<boolean> {
  const admin = await getAdmin();
  if (!admin) return false;
  if (admin.email.toLowerCase() !== email.toLowerCase()) return false;
  return bcrypt.compareSync(password, admin.password_hash);
}

export function createSessionToken(): string {
  return jwt.sign({ role: "admin" }, SESSION_SECRET, { expiresIn: `${SESSION_DAYS}d` });
}

export function verifySessionToken(token: string): boolean {
  try {
    jwt.verify(token, SESSION_SECRET);
    return true;
  } catch {
    return false;
  }
}

export async function setSessionCookie() {
  const store = await cookies();
  store.set(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return false;
  return verifySessionToken(token);
}
