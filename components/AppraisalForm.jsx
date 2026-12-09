"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { changeStateAction, deleteAppraisalAction, saveAppraisalAction } from "@/app/actions";
import {
  LIMITS,
  STATES,
  bobotNilai,
  perilakuClass,
  prestasiClass,
  totals,
  validateLine,
} from "@/lib/appraisal";
import { formatDate, formatDateTime } from "@/lib/format";
import { ClassBadge } from "./StatusBadge";

function snapshot(contractId, dateSubmit, lines) {
  return JSON.stringify({
    contractId: String(contractId ?? ""),
    dateSubmit,
    lines: lines.map((l) => [l.name, l.name_cn, String(l.nilai), String(l.bobot), l.catatan]),
  });
}

function isFieldInvalid(line, field) {
  const range = LIMITS[line.line_type]?.[field];
  const raw = line[field];
  if (!range || raw === "" || raw === null || raw === undefined) return false;
  const n = Number(raw);
  return !Number.isInteger(n) || n < range[0] || n > range[1];
}

export default function AppraisalForm({ record, contracts }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const isNew = !record.id;
  const readonly = record.state === "done";

  const [contractId, setContractId] = useState(String(record.contract_id ?? ""));
  const [dateSubmit, setDateSubmit] = useState(record.date_submit);
  const [lines, setLines] = useState(() => record.lines.map((l) => ({ ...l, catatan: l.catatan ?? "" })));
  const [tab, setTab] = useState("prestasi");
  const [showCn, setShowCn] = useState(true);
  const [error, setError] = useState("");
  const [initial] = useState(() => snapshot(record.contract_id, record.date_submit, record.lines));

  const dirty = snapshot(contractId, dateSubmit, lines) !== initial;
  const contract = contracts.find((c) => String(c.id) === contractId);
  const sums = useMemo(() => totals(lines), [lines]);
  const pClass = prestasiClass(sums.prestasi);
  const bClass = perilakuClass(sums.perilaku);

  // Peringatan saat meninggalkan halaman dengan perubahan yang belum disimpan
  useEffect(() => {
    if (!dirty) return;
    const handler = (e) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function updateLine(index, field, value) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  }

  function validate() {
    if (!contractId) return "Kontrak wajib diisi.";
    if (!dateSubmit) return "Tanggal Pengajuan wajib diisi.";
    for (const line of lines) {
      const msg = validateLine(line);
      if (msg) return msg;
    }
    return "";
  }

  function save(transition) {
    const msg = validate();
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await saveAppraisalAction(
        { id: record.id, contract_id: contractId, date_submit: dateSubmit, lines },
        transition,
      );
      if (res?.error) return setError(res.error);
      if (isNew) router.replace(`/appraisals/${res.id}`);
      else router.refresh();
    });
  }

  function runAction(transition) {
    // Record Done bersifat readonly: cukup ubah status tanpa menyimpan baris.
    if (readonly) {
      setError("");
      startTransition(async () => {
        const res = await changeStateAction(record.id, transition);
        if (res?.error) return setError(res.error);
        router.refresh();
      });
      return;
    }
    save(transition);
  }

  function discard() {
    if (isNew) return router.push("/appraisals");
    setContractId(String(record.contract_id ?? ""));
    setDateSubmit(record.date_submit);
    setLines(record.lines.map((l) => ({ ...l, catatan: l.catatan ?? "" })));
    setError("");
  }

  function remove() {
    if (!confirm(`Hapus penilaian ${record.name}?`)) return;
    startTransition(async () => {
      const res = await deleteAppraisalAction(record.id);
      if (res?.error) setError(res.error);
    });
  }

  const indexed = lines.map((line, index) => ({ line, index }));
  const prestasi = indexed.filter(({ line }) => line.line_type === "prestasi");
  const perilaku = indexed.filter(({ line }) => line.line_type === "perilaku");

  return (
    <div className="space-y-3">
      {/* Control panel */}
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-white px-4 py-3 shadow-sm">
        <nav className="text-lg">
          <Link href="/appraisals" className="text-accent-600 hover:underline">
            Penilaian Karyawan
          </Link>
          <span className="mx-2 text-gray-400">/</span>
          <span className="font-semibold text-gray-800">{isNew ? "Baru" : record.name}</span>
        </nav>
        {dirty && !readonly && <span className="text-xs italic text-amber-600">Belum disimpan</span>}
        <div className="ml-auto flex gap-2">
          {!readonly && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => save()}
              disabled={pending || (!dirty && !isNew)}
            >
              {pending ? "Menyimpan..." : "Simpan"}
            </button>
          )}
          {!readonly && (dirty || isNew) && (
            <button type="button" className="btn-secondary" onClick={discard} disabled={pending}>
              Buang
            </button>
          )}
          {!isNew && !readonly && (
            <button type="button" className="btn-danger" onClick={remove} disabled={pending}>
              Hapus
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      <div className="rounded-md bg-white shadow-sm">
        {/* Header: tombol aksi + statusbar */}
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
          {record.state === "new" && (
            <button type="button" className="btn-primary" onClick={() => runAction("submit")} disabled={pending}>
              Submit
            </button>
          )}
          {record.state === "submitted" && (
            <button type="button" className="btn-primary" onClick={() => runAction("done")} disabled={pending}>
              Done
            </button>
          )}
          {!isNew && ["submitted", "done"].includes(record.state) && (
            <button type="button" className="btn-secondary" onClick={() => runAction("reset")} disabled={pending}>
              Kembalikan ke New
            </button>
          )}
          <StatusBar state={record.state} />
        </div>

        {/* Sheet */}
        <div className="p-6">
          <div className="mb-6">
            <div className="text-sm text-gray-500">Nomor Pengajuan</div>
            <h2 className="text-3xl font-semibold text-gray-900">{isNew ? "/" : record.name}</h2>
          </div>

          <div className="grid gap-x-12 gap-y-3 md:grid-cols-2">
            <div className="space-y-3">
              <Field label="Kontrak" htmlFor="contract_id" required>
                <select
                  id="contract_id"
                  className="input"
                  value={contractId}
                  onChange={(e) => setContractId(e.target.value)}
                  disabled={readonly}
                >
                  <option value="">-- Pilih kontrak --</option>
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Karyawan">
                <div className="px-2 py-1.5 text-sm">
                  {contract?.employee ? (
                    <>
                      <div className="font-medium">{contract.employee.name}</div>
                      <div className="text-xs text-gray-500">
                        {contract.employee.job} · {contract.employee.department}
                      </div>
                    </>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </div>
              </Field>
            </div>
            <div className="space-y-3">
              <Field label="Tanggal Pengajuan" htmlFor="date_submit" required>
                <input
                  id="date_submit"
                  type="date"
                  className="input"
                  value={dateSubmit}
                  onChange={(e) => setDateSubmit(e.target.value)}
                  disabled={readonly}
                />
              </Field>
              {contract && (
                <Field label="Periode Kontrak">
                  <div className="px-2 py-1.5 text-sm">
                    {formatDate(contract.date_start)} s/d {formatDate(contract.date_end)}
                  </div>
                </Field>
              )}
            </div>
          </div>

          {/* Ringkasan nilai */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <SummaryCard
              title="Penilaian Prestasi Kerja"
              value={sums.prestasi}
              suffix="/ 100"
              klass={pClass}
              onClick={() => setTab("prestasi")}
            />
            <SummaryCard
              title="Evaluasi Perilaku (Bobot x Nilai)"
              value={sums.perilaku}
              klass={bClass}
              onClick={() => setTab("perilaku")}
            />
          </div>

          {/* Notebook */}
          <div className="mt-6">
            <div className="flex gap-1 border-b">
              {[
                ["prestasi", "Penilaian Prestasi Kerja"],
                ["perilaku", "Evaluasi Perilaku"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`-mb-px rounded-t border px-4 py-2 text-sm ${
                    tab === key
                      ? "border-gray-200 border-b-white bg-white font-semibold text-gray-900"
                      : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "prestasi" ? (
              <div className="pt-3">
                <div className="mb-2 flex justify-end">
                  <label className="flex items-center gap-2 text-xs text-gray-500">
                    <input type="checkbox" checked={showCn} onChange={(e) => setShowCn(e.target.checked)} />
                    Tampilkan Keterangan (CN)
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="w-12 px-2 py-2">No.</th>
                        <th className="px-2 py-2">Aspek Penilaian</th>
                        {showCn && <th className="px-2 py-2">Keterangan (CN)</th>}
                        <th className="w-32 px-2 py-2 text-right">Skor (1 - 10)</th>
                        <th className="px-2 py-2">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {prestasi.map(({ line, index }) => (
                        <tr key={line.id ?? `p-${index}`}>
                          <td className="px-2 py-1 text-gray-500">{line.sequence}</td>
                          <td className="px-1 py-1">
                            <input
                              className="input-cell min-w-64"
                              value={line.name}
                              onChange={(e) => updateLine(index, "name", e.target.value)}
                              disabled={readonly}
                            />
                          </td>
                          {showCn && (
                            <td className="px-1 py-1">
                              <input
                                className="input-cell min-w-40"
                                value={line.name_cn}
                                onChange={(e) => updateLine(index, "name_cn", e.target.value)}
                                disabled={readonly}
                              />
                            </td>
                          )}
                          <td className="px-1 py-1">
                            <NumberCell
                              line={line}
                              field="nilai"
                              onChange={(v) => updateLine(index, "nilai", v)}
                              disabled={readonly}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <input
                              className="input-cell min-w-48"
                              value={line.catatan}
                              onChange={(e) => updateLine(index, "catatan", e.target.value)}
                              disabled={readonly}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 font-semibold">
                      <tr>
                        <td className="px-2 py-2" colSpan={showCn ? 3 : 2}>
                          Total Nilai
                        </td>
                        <td className="px-3 py-2 text-right">{sums.prestasi}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="mt-3 text-sm text-gray-500">
                  Klasifikasi nilai: 85 - 100 Sangat baik (aset bagus / dipertahankan), 61 - 84 Baik (bisa
                  dilanjutkan / pertimbangan), 1 - 60 Buruk (tidak bisa melanjutkan pekerjaan). Riwayat SP: SP 1 =
                  -10, SP 2 = -15.
                </p>
              </div>
            ) : (
              <div className="pt-3">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="w-12 px-2 py-2">No.</th>
                        <th className="px-2 py-2">Faktor Penilaian</th>
                        <th className="w-32 px-2 py-2 text-right">Bobot (1 - 3)</th>
                        <th className="w-32 px-2 py-2 text-right">Nilai (0 - 30)</th>
                        <th className="w-32 px-2 py-2 text-right">Bobot x Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {perilaku.map(({ line, index }) => (
                        <tr key={line.id ?? `b-${index}`}>
                          <td className="px-2 py-1 text-gray-500">{line.sequence}</td>
                          <td className="px-1 py-1">
                            <input
                              className="input-cell min-w-64"
                              value={line.name}
                              onChange={(e) => updateLine(index, "name", e.target.value)}
                              disabled={readonly}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <NumberCell
                              line={line}
                              field="bobot"
                              onChange={(v) => updateLine(index, "bobot", v)}
                              disabled={readonly}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <NumberCell
                              line={line}
                              field="nilai"
                              onChange={(v) => updateLine(index, "nilai", v)}
                              disabled={readonly}
                            />
                          </td>
                          <td className="px-3 py-1 text-right font-medium">{bobotNilai(line)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 font-semibold">
                      <tr>
                        <td className="px-2 py-2" colSpan={4}>
                          Total
                        </td>
                        <td className="px-3 py-2 text-right">{sums.perilaku}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="mt-3 text-sm text-gray-500">
                  Pedoman: Bobot 1 = Kurang, 2 = Cukup, 3 = Bagus. Nilai 0 - 10 = Kurang, 11 - 20 = Cukup, 21 - 30 =
                  Bagus. Total 40 - 200 = Putus kontrak, 201 - 300 = Dipertimbangkan, 301 - 380 = Diperpanjang.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chatter sederhana */}
      {!isNew && (
        <div className="rounded-md bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-gray-700">Riwayat</h3>
          <ul className="space-y-3">
            {[...(record.messages || [])].reverse().map((m, i) => (
              <li key={i} className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-600">
                  {m.author
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div className="text-sm">
                  <div>
                    <span className="font-medium">{m.author}</span>{" "}
                    <span className="text-xs text-gray-400">{formatDateTime(m.date)}</span>
                  </div>
                  <div className="text-gray-600">{m.body}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Field({ label, htmlFor, required, children }) {
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[160px_1fr]">
      <label htmlFor={htmlFor} className="label">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      <div>{children}</div>
    </div>
  );
}

function NumberCell({ line, field, onChange, disabled }) {
  const [min, max] = LIMITS[line.line_type][field];
  const invalid = isFieldInvalid(line, field);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      className={`input-cell text-right ${invalid ? "input-invalid" : ""}`}
      value={line[field]}
      onChange={(e) => onChange(e.target.value)}
      onFocus={(e) => e.target.select()}
      disabled={disabled}
      title={invalid ? `Harus antara ${min} - ${max}` : undefined}
    />
  );
}

function SummaryCard({ title, value, suffix, klass, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-between rounded-md border border-gray-200 px-4 py-3 text-left hover:border-brand-500"
    >
      <div>
        <div className="text-xs uppercase tracking-wide text-gray-500">{title}</div>
        <div className="mt-1">
          <ClassBadge {...klass} />
        </div>
      </div>
      <div className="text-2xl font-semibold text-gray-900">
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-gray-400">{suffix}</span>}
      </div>
    </button>
  );
}

function StatusBar({ state }) {
  return (
    <div className="ml-auto flex overflow-hidden rounded border border-gray-200 text-xs">
      {STATES.map((s, i) => (
        <span
          key={s.value}
          className={`px-4 py-1.5 font-medium uppercase tracking-wide ${i > 0 ? "border-l border-gray-200" : ""} ${
            s.value === state ? "bg-brand-600 text-white" : "bg-white text-gray-400"
          }`}
        >
          {s.label}
        </span>
      ))}
    </div>
  );
}
