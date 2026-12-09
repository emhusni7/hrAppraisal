// Logika bersama untuk semua driver penyimpanan (JSON & Supabase).
import {
  bobotNilai,
  parseDiperpanjang,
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

export function message(user, body) {
  return { date: nowISO(), author: user.name, body };
}

export function checkDate(dateSubmit) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateSubmit || "")) {
    throw new ValidationError("Tanggal Pengajuan wajib diisi.");
  }
}

// Diperpanjang (bulan) 0 - 12; kosong dianggap 0
export function cleanDiperpanjang(value) {
  const error = validateDiperpanjang(value);
  if (error) throw new ValidationError(error);
  return parseDiperpanjang(value);
}

// Membersihkan & memvalidasi baris (hr.contract.appraisal.line._check_nilai)
export function cleanLines(lines = []) {
  return lines.map((line, i) => {
    const type = line.line_type === "perilaku" ? "perilaku" : "prestasi";
    const clean = {
      id: i + 1,
      line_type: type,
      sequence: toInt(line.sequence) || 1,
      name: String(line.name || "").trim(),
      name_cn: String(line.name_cn || "").trim(),
      nilai: toInt(line.nilai),
      bobot: type === "perilaku" ? toInt(line.bobot) : 0,
      catatan: String(line.catatan || "").trim(),
    };
    const error = validateLine(clean);
    if (error) throw new ValidationError(error);
    return clean;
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
      a.line_type === b.line_type ? a.sequence - b.sequence || a.id - b.id : a.line_type === "perilaku" ? 1 : -1,
    )
    .map((l) => ({ ...l, bobot_nilai: bobotNilai(l) }));
  return {
    ...rec,
    diperpanjang_bulan: rec.diperpanjang_bulan ?? 0,
    lines,
    totals: totals(lines),
    messages: rec.messages || [],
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
