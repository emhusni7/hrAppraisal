import "server-only";
import postgres from "postgres";
import { postgresOptions } from "./postgres-options.js";

// Satu pool koneksi ke database PostgreSQL (Supabase atau server langsung) untuk seluruh server.
// Disimpan di globalThis agar hot reload `next dev` tidak membuka pool baru setiap kali;
// pool dibuat ulang bila DATABASE_URL di .env.local diganti.
export function db() {
  const [url, options] = postgresOptions();
  const cached = globalThis.__appraisalDb;
  if (cached?.url === url) return cached.sql;

  cached?.sql.end({ timeout: 5 }).catch(() => {});
  const sql = postgres(url, options);
  globalThis.__appraisalDb = { url, sql };
  return sql;
}
