import Link from "next/link";
import { listContracts } from "@/lib/db";
import { createFromContractAction } from "@/app/actions";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Kontrak" };

const CONTRACT_STATES = {
  draft: { label: "New", cls: "bg-gray-100 text-gray-700" },
  open: { label: "Running", cls: "bg-emerald-100 text-emerald-800" },
  close: { label: "Expired", cls: "bg-amber-100 text-amber-800" },
  cancel: { label: "Cancelled", cls: "bg-red-100 text-red-700" },
};

export default async function ContractsPage() {
  const contracts = await listContracts();

  return (
    <div className="space-y-3">
      <div className="rounded-md bg-white px-4 py-3 shadow-sm">
        <h1 className="text-lg font-semibold text-gray-800">Kontrak Karyawan</h1>
        <p className="text-sm text-gray-500">
          Klik &quot;Buat Penilaian&quot; untuk membuat penilaian dengan 10 aspek prestasi dan 4 faktor perilaku.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-2.5">Referensi Kontrak</th>
              <th className="px-4 py-2.5">Karyawan</th>
              <th className="px-4 py-2.5">Jabatan</th>
              <th className="px-4 py-2.5">Departemen</th>
              <th className="px-4 py-2.5">Mulai</th>
              <th className="px-4 py-2.5">Berakhir</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-center">Penilaian</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {contracts.map((c) => {
              const st = CONTRACT_STATES[c.state] ?? CONTRACT_STATES.draft;
              return (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2.5 font-medium">{c.name}</td>
                  <td className="px-4 py-2.5">{c.employee?.name}</td>
                  <td className="px-4 py-2.5">{c.employee?.job}</td>
                  <td className="px-4 py-2.5">{c.employee?.department}</td>
                  <td className="px-4 py-2.5">{formatDate(c.date_start)}</td>
                  <td className="px-4 py-2.5">{formatDate(c.date_end)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {c.appraisal_count > 0 ? (
                      <Link href={`/appraisals?q=${encodeURIComponent(c.name)}`} className="text-accent-600 underline">
                        {c.appraisal_count}
                      </Link>
                    ) : (
                      <span className="text-gray-400">0</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <form action={createFromContractAction}>
                      <input type="hidden" name="contract_id" value={c.id} />
                      <button type="submit" className="btn-secondary whitespace-nowrap">
                        Buat Penilaian
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
