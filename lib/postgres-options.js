// Opsi koneksi PostgreSQL, dipakai server Next.js dan scripts/setup-supabase.mjs.
// DATABASE_URL bisa berupa:
//   - Supabase Transaction pooler: postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
//   - PostgreSQL langsung (server sendiri / jaringan kantor): postgresql://user:password@192.168.1.10:5432/nama_db
//
// SSL: ikut ?sslmode= di URL bila ada (disable, prefer, require, verify-full).
//      Tanpa sslmode: Supabase = require, localhost = tanpa SSL, host lain = prefer
//      (pakai SSL bila server mendukung, bila tidak tetap terhubung tanpa SSL).
// Prepared statement dimatikan hanya untuk pooler mode transaction (port 6543 / host pooler Supabase);
// koneksi langsung tetap memakai prepared statement (lebih cepat).

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]", "::1"];

export function describeDatabaseUrl(url) {
  const parsed = new URL(url);
  const host = parsed.hostname.toLowerCase();
  const port = parsed.port || "5432";
  const sslmode = parsed.searchParams.get("sslmode") || parsed.searchParams.get("ssl");
  const supabase = host.endsWith(".supabase.com") || host.endsWith(".supabase.co");
  const pooler = port === "6543" || host.includes("pooler.supabase.com");
  return { host, port, sslmode, supabase, pooler, local: LOCAL_HOSTS.includes(host) };
}

export function postgresOptions(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error(
      "Database belum dikonfigurasi. Isi DATABASE_URL di .env.local dengan URL PostgreSQL " +
        "(Supabase: tombol Connect > Transaction pooler, atau postgresql://user:password@host:5432/nama_db).",
    );
  }

  let info;
  try {
    info = describeDatabaseUrl(url);
  } catch {
    throw new Error(
      "DATABASE_URL tidak valid. Pastikan formatnya postgresql://user:password@host:port/nama_db dan karakter khusus pada password sudah di-encode (mis. @ menjadi %40).",
    );
  }

  // Bila sslmode ada di URL, opsi ssl tidak diisi agar postgres.js memakai nilai dari URL.
  const ssl = info.sslmode ? undefined : info.supabase ? "require" : info.local ? false : "prefer";

  return [
    url,
    {
      ...(ssl === undefined ? {} : { ssl }),
      prepare: !info.pooler,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {},
    },
  ];
}
