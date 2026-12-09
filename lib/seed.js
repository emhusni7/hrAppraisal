import { defaultLines } from "./appraisal.js";

// Data awal (dummy) untuk hr.employee & hr.contract sementara belum terhubung ke Odoo.
export function buildSeed() {
  const employees = [
    { id: 1, name: "Budi Santoso", job: "Operator Produksi", department: "Produksi" },
    { id: 2, name: "Siti Aminah", job: "Staff Admin Gudang", department: "Gudang" },
    { id: 3, name: "Agus Wijaya", job: "Teknisi Mesin", department: "Maintenance" },
    { id: 4, name: "Dewi Lestari", job: "Quality Control", department: "QC" },
    { id: 5, name: "Rizky Pratama", job: "Operator Glaze", department: "Produksi" },
    { id: 6, name: "Nur Hidayati", job: "Staff HRD", department: "HRD" },
  ];

  const contracts = [
    { id: 1, name: "PKWT/2025/001 - Budi Santoso", employee_id: 1, date_start: "2025-01-02", date_end: "2026-12-31", state: "open" },
    { id: 2, name: "PKWT/2025/014 - Siti Aminah", employee_id: 2, date_start: "2025-03-01", date_end: "2027-02-28", state: "open" },
    { id: 3, name: "PKWT/2025/021 - Agus Wijaya", employee_id: 3, date_start: "2025-06-01", date_end: "2026-11-30", state: "close" },
    { id: 4, name: "PKWT/2026/003 - Dewi Lestari", employee_id: 4, date_start: "2026-01-05", date_end: "2027-01-04", state: "open" },
    { id: 5, name: "PKWT/2026/009 - Rizky Pratama", employee_id: 5, date_start: "2026-02-01", date_end: "2027-01-31", state: "open" },
    { id: 6, name: "PKWT/2026/012 - Nur Hidayati", employee_id: 6, date_start: "2026-04-01", date_end: "2027-03-31", state: "draft" },
  ];

  let lineId = 1;
  const withLines = (scores) =>
    defaultLines().map((line, i) => ({ id: lineId++, ...line, ...(scores?.[i] || {}) }));

  const now = new Date().toISOString();
  const appraisals = [
    {
      id: 1,
      name: "APR/2026/0001",
      contract_id: 3,
      employee_id: 3,
      date_submit: "2026-11-20",
      state: "done",
      lines: withLines([
        { nilai: 9 }, { nilai: 9 }, { nilai: 8 }, { nilai: 9 }, { nilai: 9 },
        { nilai: 9, catatan: "Sangat bertanggung jawab" }, { nilai: 9 }, { nilai: 8 }, { nilai: 9 }, { nilai: 9 },
        { bobot: 3, nilai: 28 }, { bobot: 3, nilai: 27 }, { bobot: 3, nilai: 26 }, { bobot: 3, nilai: 25 },
      ]),
      write_date: now,
      messages: [
        { date: now, author: "Administrator", body: "Penilaian dibuat" },
        { date: now, author: "Administrator", body: "Status: New → Submitted" },
        { date: now, author: "Administrator", body: "Status: Submitted → Done" },
      ],
    },
    {
      id: 2,
      name: "APR/2026/0002",
      contract_id: 1,
      employee_id: 1,
      date_submit: "2026-12-01",
      state: "submitted",
      lines: withLines([
        { nilai: 7 }, { nilai: 7 }, { nilai: 6 }, { nilai: 7 }, { nilai: 8 },
        { nilai: 7 }, { nilai: 8 }, { nilai: 7 }, { nilai: 6 }, { nilai: 7, catatan: "2x terlambat" },
        { bobot: 2, nilai: 20 }, { bobot: 2, nilai: 18 }, { bobot: 3, nilai: 22 }, { bobot: 2, nilai: 17 },
      ]),
      write_date: now,
      messages: [
        { date: now, author: "Staff HR", body: "Penilaian dibuat" },
        { date: now, author: "Staff HR", body: "Status: New → Submitted" },
      ],
    },
    {
      id: 3,
      name: "APR/2026/0003",
      contract_id: 2,
      employee_id: 2,
      date_submit: "2026-12-05",
      state: "new",
      lines: withLines(),
      write_date: now,
      messages: [{ date: now, author: "Staff HR", body: "Penilaian dibuat" }],
    },
  ];

  return {
    employees,
    contracts,
    appraisals,
    sequence: { appraisal_name: 4, appraisal_id: 4, line_id: lineId },
  };
}
