// Logika bersama untuk semua driver penyimpanan (JSON & Firestore).
import { bobotNilai, stateLabel, toInt, totals, validateLine } from "../appraisal.js";

export class ValidationError extends Error {}

export const sameId = (a, b) => a != null && b != null && String(a) === String(b);

export const nowISO = () => new Date().toISOString();

export function todayJakarta() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

// ir.sequence: prefix APR/%(year)s/, padding 4
export function sequenceName(dateSubmit, number) {
  const year = (dateSubmit || nowISO()).slice(0, 4);
  return `APR/${year}/${String(number).padStart(4, "0")}`;
}

export function message(user, body) {
  return { date: nowISO(), author: user.name, body };
}

export function checkHeader(contracts, { contract_id, date_submit }) {
  const contract = contracts.find((c) => sameId(c.id, contract_id));
  if (!contract) throw new ValidationError("Kontrak wajib diisi.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date_submit || "")) {
    throw new ValidationError("Tanggal Pengajuan wajib diisi.");
  }
  return contract;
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
  reset: { from: ["submitted", "done"], to: "new" }, // action_reset
};

// Mengembalikan state tujuan + pesan log, atau melempar ValidationError
export function resolveTransition(rec, action) {
  const transition = TRANSITIONS[action];
  if (!rec || !transition) throw new ValidationError("Aksi tidak valid.");
  if (!transition.from.includes(rec.state)) {
    throw new ValidationError(`Tidak bisa ${action} dari status ${stateLabel(rec.state)}.`);
  }
  return { to: transition.to, log: `Status: ${stateLabel(rec.state)} → ${stateLabel(transition.to)}` };
}

export function assertEditable(rec) {
  if (!rec) throw new ValidationError("Data penilaian tidak ditemukan.");
  if (rec.state === "done") throw new ValidationError("Penilaian berstatus Done tidak bisa diubah.");
}

export function assertDeletable(rec) {
  if (rec?.state === "done") throw new ValidationError("Penilaian dengan status Done tidak bisa dihapus.");
}

export function contractView(contract, employees) {
  return { ...contract, employee: employees.find((e) => sameId(e.id, contract.employee_id)) || null };
}

export function appraisalView(rec, contracts, employees) {
  const contract = contracts.find((c) => sameId(c.id, rec.contract_id)) || null;
  const employee = employees.find((e) => sameId(e.id, rec.employee_id)) || null;
  const lines = [...(rec.lines || [])]
    .sort((a, b) =>
      a.line_type === b.line_type ? a.sequence - b.sequence || a.id - b.id : a.line_type === "perilaku" ? 1 : -1,
    )
    .map((l) => ({ ...l, bobot_nilai: bobotNilai(l) }));
  return { ...rec, contract, employee, lines, totals: totals(lines), messages: rec.messages || [] };
}

// Filter pencarian + _order = "date_submit desc, id desc"
export function filterAndSort(views, { q = "", state = "" } = {}) {
  const term = q.trim().toLowerCase();
  return views
    .filter((rec) => !state || rec.state === state)
    .filter(
      (rec) =>
        !term ||
        [rec.name, rec.employee?.name, rec.contract?.name].some((v) => v?.toLowerCase().includes(term)),
    )
    .sort(
      (a, b) =>
        b.date_submit.localeCompare(a.date_submit) ||
        String(b.name).localeCompare(String(a.name)),
    );
}
