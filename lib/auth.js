import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { userExists } from "./db";

const COOKIE_NAME = "session";
const MAX_AGE = 60 * 60 * 8; // 8 jam

function secret() {
  return process.env.AUTH_SECRET || "dev-only-secret-ganti-di-env";
}

function sign(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function encode(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function decode(token) {
  if (!token || !token.includes(".")) return null;
  const [body, signature] = token.split(".");
  const expected = sign(body);
  if (
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createSession(user) {
  const store = await cookies();
  store.set(COOKIE_NAME, encode({ uid: user.id, exp: Date.now() + MAX_AGE * 1000 }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

// User login = atasan dengan ID yang terdaftar di tabel users. Login cukup dengan ID, tanpa password.
export async function findUser(id) {
  const value = String(id ?? "").trim();
  if (!(await userExists(value))) return null;
  const n = Number(value);
  return { id: n, name: `ID ${n}` };
}

// Dicek ulang ke database (sekali per request), jadi ID yang dihapus dari tabel users langsung tidak bisa masuk.
export const getCurrentUser = cache(async () => {
  const store = await cookies();
  const payload = decode(store.get(COOKIE_NAME)?.value);
  return payload ? findUser(payload.uid) : null;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
