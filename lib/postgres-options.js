// Opsi koneksi PostgreSQL (Supabase), dipakai server Next.js dan scripts/setup-supabase.mjs.
export function postgresOptions(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi DATABASE_URL di .env.local dengan connection string dari Supabase (tombol Connect > Transaction pooler).",
    );
  }

  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error(
      "DATABASE_URL tidak valid. Pastikan formatnya postgresql://user:password@host:port/postgres dan karakter khusus pada password sudah di-encode (mis. @ menjadi %40).",
    );
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(host);

  return [
    url,
    {
      ssl: local ? false : "require",
      // Pooler Supabase mode transaction (port 6543) tidak mendukung prepared statement.
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {},
    },
  ];
}
