"use client";

export default function AppError({ error, reset }) {
  return (
    <div className="mx-auto max-w-2xl rounded-md border border-red-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-red-700">Gagal memuat data</h1>
      <p className="mt-2 text-sm text-gray-700">{error?.message || "Terjadi kesalahan pada server."}</p>
      <p className="mt-2 text-sm text-gray-500">
        Jika memakai Supabase / PostgreSQL (DB_DRIVER=supabase atau postgres), periksa DATABASE_URL di .env.local dan pastikan tabel
        sudah dibuat dengan npm run db:setup. Detail lengkap ada di log server.
      </p>
      <button type="button" className="btn-secondary mt-4" onClick={() => reset()}>
        Coba lagi
      </button>
    </div>
  );
}
