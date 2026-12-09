"use client";

export default function AppError({ error, reset }) {
  return (
    <div className="mx-auto max-w-2xl rounded-md border border-red-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-red-700">Gagal memuat data</h1>
      <p className="mt-2 text-sm text-gray-700">{error?.message || "Terjadi kesalahan pada server."}</p>
      <p className="mt-2 text-sm text-gray-500">
        Jika memakai Firestore (DB_DRIVER=firestore), periksa kredensial di .env.local dan pastikan database
        Firestore sudah dibuat. Detail lengkap ada di log server.
      </p>
      <button type="button" className="btn-secondary mt-4" onClick={() => reset()}>
        Coba lagi
      </button>
    </div>
  );
}
