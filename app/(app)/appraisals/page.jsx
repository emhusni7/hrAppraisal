import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listAppraisals } from "@/lib/db";
import { STATES, perilakuClass, prestasiClass } from "@/lib/appraisal";
import { formatDate } from "@/lib/format";
import StatusBadge, { ClassBadge } from "@/components/StatusBadge";

export const metadata = { title: "Penilaian Karyawan" };

export default async function AppraisalListPage({ searchParams }) {
  const { q = "", state = "" } = await searchParams;
  const user = await requireUser();
  // Satu query; daftar per status difilter dari hasil yang sama (hitungan tombol filter tetap benar)
  const all = await listAppraisals({ q }, user);
  const records = state ? all.filter((r) => r.state === state) : all;

  // Filter ikut dibawa ke form, agar Prev / Next di form mengikuti urutan daftar ini
  const recordQs = new URLSearchParams({ ...(q && { q }), ...(state && { state }) }).toString();

  const filterHref = (value) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (value) params.set("state", value);
    const qs = params.toString();
    return qs ? `/appraisals?${qs}` : "/appraisals";
  };

  return (
    <div className="space-y-3">
      {/* Control panel */}
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-white px-4 py-3 shadow-sm">
        <h1 className="text-lg font-semibold text-gray-800">Penilaian Karyawan</h1>

        <form className="ml-auto flex w-full max-w-md items-center gap-2 sm:w-auto" action="/appraisals">
          {state && <input type="hidden" name="state" value={state} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nomor, karyawan, atau kontrak..."
            className="input sm:w-80"
          />
          <button type="submit" className="btn-secondary">
            Cari
          </button>
        </form>
      </div>

      {/* Filter status */}
      <div className="flex flex-wrap gap-2">
        {[{ value: "", label: "Semua" }, ...STATES].map((s) => {
          const count = s.value ? all.filter((r) => r.state === s.value).length : all.length;
          const active = state === s.value;
          return (
            <Link
              key={s.value || "all"}
              href={filterHref(s.value)}
              className={`rounded-full border px-3 py-1 text-sm ${
                active
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {s.label} <span className={active ? "text-white/80" : "text-gray-400"}>({count})</span>
            </Link>
          );
        })}
      </div>

      {/* Tree view */}
      <div className="overflow-x-auto rounded-md bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-2.5">Nomor Pengajuan</th>
              <th className="px-4 py-2.5">Tanggal Pengajuan</th>
              <th className="px-4 py-2.5">Kontrak</th>
              <th className="px-4 py-2.5">Karyawan</th>
              <th className="px-4 py-2.5 text-right">Skor Prestasi</th>
              <th className="px-4 py-2.5 text-right">Total Perilaku</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {records.map((rec) => {
              const pc = prestasiClass(rec.totals.prestasi);
              const bc = perilakuClass(rec.totals.perilaku);
              return (
                <tr key={rec.id} className="relative hover:bg-brand-50">
                  <td className="px-4 py-2.5 font-medium">
                    <Link
                      href={`/appraisals/${rec.id}${recordQs ? `?${recordQs}` : ""}`}
                      className="after:absolute after:inset-0"
                    >
                      {rec.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{formatDate(rec.date_submit)}</td>
                  <td className="px-4 py-2.5">{rec.contract_name}</td>
                  <td className="px-4 py-2.5">{rec.employee_name}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="font-medium">{rec.totals.prestasi}</div>
                    <ClassBadge label={pc.label.split(" (")[0]} tone={pc.tone} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="font-medium">{rec.totals.perilaku}</div>
                    <ClassBadge {...bc} />
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge state={rec.state} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {records.length === 0 && (
          <div className="px-4 py-16 text-center">
            <p className="text-base font-medium text-gray-700">
              {q || state ? "Tidak ada penilaian yang cocok" : "Belum ada penilaian karyawan"}
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Penilaian dibuat dari Odoo. Yang tampil di sini hanya penilaian dengan atasan {user.name}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
