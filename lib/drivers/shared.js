// Logika bersama untuk semua driver penyimpanan (JSON & Supabase).
import {
  bobotNilai,
  isWebEditable,
  lineOrder,
  stateLabel,
  toInt,
  totals,
  validateDiperpanjang,
  validateLine,
} from "../appraisal.js";

export class ValidationError extends Error {}

export const NOT_FOUND = "Data penilaian tidak ditemukan.";

export const sameId = (a, b) => a != null && b != null && String(a) === String(b);

export const nowISO = () => new Date().toISOString();

// ID user / record bertipe integer; nilai lain (mis. "abc") dianggap tidak ada.
export const isId = (id) => /^\d{1,9}$/.test(String(id ?? "").trim());

export function checkDate(dateSubmit) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateSubmit || "")) {
    throw new ValidationError("Tanggal Pengajuan wajib diisi.");
  }
}

// Diperpanjang (bulan) dari webApp: bilangan bulat 0 - 12
export function checkDiperpanjang(value) {
  const error = validateDiperpanjang(value);
  if (error) throw new ValidationError(error);
  return toInt(value);
}

// Tanda tangan atasan: '' (kosong) atau gambar PNG sebagai data URL, maks. ~300 KB
export const SIGNATURE_MAX_LENGTH = 400_000;
export function checkSignature(value) {
  const sig = String(value ?? "");
  if (sig === "") return "";
  if (sig.length > SIGNATURE_MAX_LENGTH || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(sig)) {
    throw new ValidationError("Tanda tangan tidak valid.");
  }
  return sig;
}

// Membersihkan & memvalidasi baris (hr.contract.appraisal.line._check_nilai)
export function cleanLines(lines = []) {
  return lines.map((line, i) => {
    const type = ["perilaku", "sp"].includes(line.line_type) ? line.line_type : "prestasi";
    const clean = {
      id: i + 1,
      line_type: type,
      sequence: toInt(line.sequence) || 1,
      name: String(line.name || "").trim(),
      name_cn: String(line.name_cn || "").trim(),
      nilai: toInt(line.nilai),
      bobot: type === "perilaku" ? toInt(line.bobot) : 0,
      catatan: String(line.catatan || "").trim(),
      // Relasi ke hr.contract.appraisal.line di Odoo (diisi oleh Odoo, dipertahankan saat simpan)
      odoo_appraisal_line_id: toInt(line.odoo_appraisal_line_id) || null,
    };
    const error = validateLine(clean);
    if (error) throw new ValidationError(error);
    return clean;
  });
}

// Gabungkan baris yang dikirim form webApp ke baris yang tersimpan (dicocokkan lewat id).
// Web hanya boleh mengubah nilai, bobot dan catatan; Aspek, Keterangan (CN), jenis, nomor urut
// dan baris Riwayat SP (hanya diisi di Odoo) selalu diambil dari data tersimpan.
// Baris baru dari web diabaikan, baris yang tidak dikirim tetap ada.
export function mergeLines(existing = [], submitted = []) {
  const byId = new Map((submitted || []).filter((l) => l?.id != null).map((l) => [String(l.id), l]));
  return existing.map((line) => {
    const sent = byId.get(String(line.id));
    if (!sent || !isWebEditable(line)) return { ...line };
    const merged = {
      ...line,
      nilai: toInt(sent.nilai),
      bobot: line.line_type === "perilaku" ? toInt(sent.bobot) : 0,
      catatan: String(sent.catatan ?? "").trim(),
    };
    const error = validateLine(merged);
    if (error) throw new ValidationError(error);
    return merged;
  });
}

const TRANSITIONS = {
  submit: { from: ["new"], to: "submitted" }, // action_submit
  done: { from: ["submitted"], to: "done" }, // action_done
  reset: { from: ["done"], to: "submitted" }, // tombol "Kembalikan ke Submit"
};

// Mengembalikan state tujuan + pesan log, atau melempar ValidationError
export function resolveTransition(rec, action) {
  if (!rec) throw new ValidationError(NOT_FOUND);
  const transition = TRANSITIONS[action];
  if (!transition) throw new ValidationError("Aksi tidak valid.");
  if (!transition.from.includes(rec.state)) {
    throw new ValidationError(`Tidak bisa ${action} dari status ${stateLabel(rec.state)}.`);
  }
  return { to: transition.to, log: `Status: ${stateLabel(rec.state)} → ${stateLabel(transition.to)}` };
}

export function assertEditable(rec) {
  if (!rec) throw new ValidationError(NOT_FOUND);
  if (rec.state === "done") throw new ValidationError("Penilaian berstatus Done tidak bisa diubah.");
}

export function appraisalView(rec) {
  const lines = [...(rec.lines || [])]
    .sort((a, b) =>
      lineOrder(a.line_type) - lineOrder(b.line_type) || a.sequence - b.sequence || a.id - b.id,
    )
    .map((l) => ({ ...l, bobot_nilai: bobotNilai(l) }));
  return {
    ...rec,
    diperpanjang_bulan: rec.diperpanjang_bulan ?? 0,
    ttd_atasan: rec.ttd_atasan ?? "",
    ttd_atasan_date: rec.ttd_atasan_date ?? null,
    lines,
    totals: totals(lines),
  };
}

// Filter pencarian + _order = "date_submit desc, id desc"
export function filterAndSort(views, { q = "", state = "" } = {}) {
  const term = q.trim().toLowerCase();
  return views
    .filter((rec) => !state || rec.state === state)
    .filter(
      (rec) =>
        !term ||
        [rec.name, rec.employee_name, rec.contract_name].some((v) => v?.toLowerCase().includes(term)),
    )
    .sort((a, b) => b.date_submit.localeCompare(a.date_submit) || toInt(b.id) - toInt(a.id));
}
