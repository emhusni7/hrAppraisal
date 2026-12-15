"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { changeStateAction, saveAppraisalAction } from "@/app/actions";
import {
  DIPERPANJANG_BULAN,
  LIMITS,
  STATES,
  bobotNilai,
  isWebEditable,
  perilakuClass,
  prestasiClass,
  totals,
  validateDiperpanjang,
  validateLine,
} from "@/lib/appraisal";
import { formatDateTime } from "@/lib/format";
import SignaturePad from "./SignaturePad";
import { ClassBadge } from "./StatusBadge";

// Halaman (tab) form
const TABS = [
  ["prestasi", "Penilaian Prestasi Kerja"],
  ["perilaku", "Evaluasi Perilaku"],
  ["ttd", "Tanda Tangan"],
];

function snapshot(dateSubmit, bulan, ttd, lines) {
  return JSON.stringify({
    dateSubmit,
    bulan: String(bulan),
    ttd: ttd ?? "",
    lines: lines.map((l) => [String(l.nilai), String(l.bobot), l.catatan]),
  });
}

function isFieldInvalid(line, field) {
  const range = LIMITS[line.line_type]?.[field];
  const raw = line[field];
  if (!range || raw === "" || raw === null || raw === undefined) return false;
  const n = Number(raw);
  return !Number.isInteger(n) || n < range[0] || n > range[1];
}

// Record dibuat oleh Odoo / backend. Nomor, kontrak, karyawan dan atasan readonly;
// yang bisa diubah hanya Tanggal Pengajuan, Diperpanjang (bulan), tanda tangan atasan dan nilai penilaian.
// Riwayat SP diisi di Odoo (hanya ditampilkan).
export default function AppraisalForm({ record, pager }) {
  const [pending, startTransition] = useTransition();

  const readonly = record.state === "done";

  const [dateSubmit, setDateSubmit] = useState(record.date_submit);
  const [bulan, setBulan] = useState(String(record.diperpanjang_bulan ?? 0));
  const [ttd, setTtd] = useState(record.ttd_atasan ?? "");
  const [lines, setLines] = useState(() => record.lines.map((l) => ({ ...l, catatan: l.catatan ?? "" })));
  const [tab, setTab] = useState("prestasi");
  const [showCn, setShowCn] = useState(true);
  const [error, setError] = useState("");
  const [initial] = useState(() =>
    snapshot(record.date_submit, record.diperpanjang_bulan ?? 0, record.ttd_atasan, record.lines),
  );

  const dirty = snapshot(dateSubmit, bulan, ttd, lines) !== initial;

  // Pindah record (Prev / Next / kembali ke daftar) dengan perubahan yang belum disimpan: minta konfirmasi
  function confirmLeave(e) {
    if (dirty && !readonly && !window.confirm("Perubahan belum disimpan dan akan hilang. Tetap pindah?")) {
      e.preventDefault();
    }
  }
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
    if (!dateSubmit) return "Tanggal Pengajuan wajib diisi.";
    const bulanError = validateDiperpanjang(bulan);
    if (bulanError) return bulanError;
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
        { id: record.id, date_submit: dateSubmit, diperpanjang_bulan: bulan, ttd_atasan: ttd, lines },
        transition,
      );
      if (res?.error) return setError(res.error);
    });
  }

  function runAction(transition) {
    // Record Done bersifat readonly: cukup ubah status tanpa menyimpan baris.
    if (readonly) {
      setError("");
      startTransition(async () => {
        const res = await changeStateAction(record.id, transition);
        if (res?.error) return setError(res.error);
      });
      return;
    }
    save(transition);
  }

  function discard() {
    setDateSubmit(record.date_submit);
    setBulan(String(record.diperpanjang_bulan ?? 0));
    setTtd(record.ttd_atasan ?? "");
    setLines(record.lines.map((l) => ({ ...l, catatan: l.catatan ?? "" })));
    setError("");
  }

  const indexed = lines.map((line, index) => ({ line, index }));
  // Prestasi 1 - 10 + No. 11 Riwayat SP (Riwayat SP hanya ditampilkan, diisi di Odoo)
  const prestasi = indexed.filter(({ line }) => line.line_type === "prestasi" || line.line_type === "sp");
  const perilaku = indexed.filter(({ line }) => line.line_type === "perilaku");

  return (
    <div className="space-y-3">
      {/* Control panel */}
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-white px-4 py-3 shadow-sm">
        <nav className="text-lg">
          <Link href={pager?.listHref || "/appraisals"} onClick={confirmLeave} className="text-accent-600 hover:underline">
            Penilaian Karyawan
          </Link>
          <span className="mx-2 text-gray-400">/</span>
          <span className="font-semibold text-gray-800">{record.name}</span>
        </nav>
        {dirty && !readonly && <span className="text-xs italic text-amber-600">Belum disimpan</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {pager && pager.index >= 0 && <RecordPager pager={pager} onNavigate={confirmLeave} />}
          {!readonly && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => save()}
              disabled={pending || !dirty}
            >
              {pending ? "Menyimpan..." : "Simpan"}
            </button>
          )}
          {!readonly && dirty && (
            <button type="button" className="btn-secondary" onClick={discard} disabled={pending}>
              Buang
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
          {record.state === "done" && (
            <button type="button" className="btn-secondary" onClick={() => runAction("reset")} disabled={pending}>
              Kembalikan ke Submit
            </button>
          )}
          <StatusBar state={record.state} />
        </div>

        {/* Sheet */}
        <div className="p-6">
          <div className="mb-6">
            <div className="text-sm text-gray-500">Nomor Pengajuan</div>
            <h2 className="text-3xl font-semibold text-gray-900">{record.name}</h2>
          </div>

          <div className="grid gap-x-12 gap-y-3 md:grid-cols-2">
            <div className="space-y-3">
              <Field label="Kontrak">
                <ReadonlyValue>{record.contract_name}</ReadonlyValue>
              </Field>
              <Field label="Karyawan">
                <ReadonlyValue>{record.employee_name}</ReadonlyValue>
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
              {/* Diisi atasan (0 - 12), ditarik Odoo saat sinkronisasi */}
              <Field label="Diperpanjang (bulan)" htmlFor="diperpanjang_bulan" required>
                <div className="flex items-center gap-2">
                  <input
                    id="diperpanjang_bulan"
                    type="number"
                    min={DIPERPANJANG_BULAN[0]}
                    max={DIPERPANJANG_BULAN[1]}
                    step={1}
                    className={`input w-24 ${validateDiperpanjang(bulan) ? "input-invalid" : ""}`}
                    value={bulan}
                    onChange={(e) => setBulan(e.target.value)}
                    disabled={readonly}
                  />
                  <span className="text-sm text-gray-500">bulan</span>
                </div>
              </Field>
              <Field label="Atasan (ID)">
                <ReadonlyValue>{record.atasan_id}</ReadonlyValue>
              </Field>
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
              {TABS.map(([key, label]) => (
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
                      {prestasi.map(({ line, index }) =>
                        isWebEditable(line) ? (
                          <tr key={line.id ?? `p-${index}`}>
                            <td className="px-2 py-1 text-gray-500">{line.sequence}</td>
                            <td className="min-w-64 px-2 py-1">{line.name}</td>
                            {showCn && <td className="min-w-40 px-2 py-1 text-gray-600">{line.name_cn}</td>}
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
                        ) : (
                          // No. 11 Riwayat SP: hanya ditampilkan, nilainya diisi di Odoo
                          <tr key={line.id ?? `p-${index}`} className="bg-gray-50">
                            <td className="px-2 py-1 text-gray-500">{line.sequence}</td>
                            <td className="min-w-64 px-2 py-1">{line.name}</td>
                            {showCn && <td className="min-w-40 px-2 py-1 text-gray-600">{line.name_cn}</td>}
                            <td
                              className={`px-3 py-1 text-right font-medium ${line.nilai < 0 ? "text-red-600" : ""}`}
                              title="Diisi di Odoo"
                            >
                              {line.nilai}
                            </td>
                            <td className="px-2 py-1 text-gray-600">{line.catatan}</td>
                          </tr>
                        ),
                      )}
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
                  dilanjutkan / pertimbangan), 1 - 60 Buruk (tidak bisa melanjutkan pekerjaan). Riwayat SP (No. 11,
                  diisi di Odoo): SP 1 = -10, SP 2 = -15.
                </p>
              </div>
            ) : tab === "perilaku" ? (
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
                          <td className="min-w-64 px-2 py-1">{line.name}</td>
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
            ) : (
              <div className="pt-3">
                <div className="max-w-xl">
                  <div className="mb-2 text-sm font-medium text-gray-700">Tanda Tangan Atasan</div>
                  <SignaturePad value={ttd} onChange={setTtd} disabled={readonly} />
                  <p className="mt-2 text-sm text-gray-500">
                    {!ttd
                      ? readonly
                        ? "Belum ada tanda tangan."
                        : "Gambar tanda tangan di kotak (mouse / jari), lalu klik Simpan."
                      : ttd === record.ttd_atasan && record.ttd_atasan_date
                        ? `Ditandatangani ${formatDateTime(record.ttd_atasan_date)} oleh Atasan (ID) ${record.atasan_id}.`
                        : "Tanda tangan belum disimpan."}
                  </p>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

// Pager seperti Odoo: "2 / 5" + Prev / Next ke record sebelum / sesudahnya dalam daftar
function RecordPager({ pager, onNavigate }) {
  const { index, total, prevHref, nextHref } = pager;
  const disabledCls = "btn-secondary pointer-events-none opacity-50";
  return (
    <div className="mr-2 flex items-center gap-2">
      <span className="text-sm text-gray-600">
        {index + 1} / {total}
      </span>
      {prevHref ? (
        <Link href={prevHref} onClick={onNavigate} className="btn-secondary" title="Record sebelumnya">
          &lsaquo; Prev
        </Link>
      ) : (
        <span className={disabledCls} aria-disabled="true">
          &lsaquo; Prev
        </span>
      )}
      {nextHref ? (
        <Link href={nextHref} onClick={onNavigate} className="btn-secondary" title="Record berikutnya">
          Next &rsaquo;
        </Link>
      ) : (
        <span className={disabledCls} aria-disabled="true">
          Next &rsaquo;
        </span>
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

function ReadonlyValue({ children }) {
  return (
    <div className="px-2 py-1.5 text-sm font-medium text-gray-900">
      {children === null || children === undefined || children === "" ? <span className="text-gray-400">-</span> : children}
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
