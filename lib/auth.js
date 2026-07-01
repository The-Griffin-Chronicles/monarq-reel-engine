// ============================================================================
//  AUTH  —  ONE DOOR LOCK, TWO KEYS
// ============================================================================
//
//  WEB  : you log in once with APP_PASSWORD; we set a signed httpOnly cookie.
//  CLI / MCP / agents : send  Authorization: Bearer <API_TOKEN>
//
//  Both are checked server-side only. The fal key is NEVER sent to the browser
//  or to any agent — surfaces only ever hold these front-door secrets.
// ============================================================================

import crypto from "crypto";

const APP_PASSWORD = process.env.APP_PASSWORD || "";
const API_TOKEN = process.env.API_TOKEN || "";
const COOKIE_NAME = "reel_session";

// Derive a stable session value from the password so we don't need a DB.
function sessionValue() {
  return crypto
    .createHash("sha256")
    .update(`monarq:${APP_PASSWORD}`)
    .digest("hex");
}

export function buildSessionCookie() {
  const val = sessionValue();
  // 30 days, httpOnly, lax. Secure flag added automatically by Vercel (https).
  return `${COOKIE_NAME}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

export function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function checkPassword(password) {
  if (!APP_PASSWORD) return false;
  // constant-time compare
  const a = Buffer.from(password || "");
  const b = Buffer.from(APP_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hasValidCookie(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  const val = match.split("=")[1];
  const expected = sessionValue();
  const a = Buffer.from(val || "");
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hasValidBearer(req) {
  if (!API_TOKEN) return false;
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return false;
  const token = auth.slice(7);
  const a = Buffer.from(token);
  const b = Buffer.from(API_TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Use at the top of every protected API route.
export function isAuthed(req) {
  return hasValidCookie(req) || hasValidBearer(req);
}
