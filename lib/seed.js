import { defaultLines } from "./appraisal.js";

// Data awal (dummy) sementara belum ada record dari Odoo.
// Login cukup dengan ID user; setiap atasan hanya melihat penilaian dengan atasan_id miliknya.
export function buildSeed() {
  const users = [{ id: 1 }, { id: 2 }, { id: 3 }];

  let lineId = 1;
  const withLines = (scores) =>
    defaultLines().map((line, i) => ({ id: lineId++, ...line, ...(scores?.[i] || {}) }));

  const now = new Date().toISOString();
  const appraisals = [
    {
      id: 1,
      name: "APR/2026/0001",
      contract_name: "PKWT/2025/021 - Agus Wijaya",
      employee_name: "Agus Wijaya",
      atasan_id: 1,
      date_submit: "2026-11-20",
      diperpanjang_bulan: 12,
      state: "done",
      lines: withLines([
        { nilai: 9 }, { nilai: 9 }, { nilai: 8 }, { nilai: 9 }, { nilai: 9 },
        { nilai: 9, catatan: "Sangat bertanggung jawab" }, { nilai: 9 }, { nilai: 8 }, { nilai: 9 }, { nilai: 9 },
        {}, // 11. Riwayat SP
        { bobot: 3, nilai: 28 }, { bobot: 3, nilai: 27 }, { bobot: 3, nilai: 26 }, { bobot: 3, nilai: 25 },
      ]),
      write_date: now,
      messages: [
        { date: now, author: "ID 1", body: "Status: New → Submitted" },
        { date: now, author: "ID 1", body: "Status: Submitted → Done" },
      ],
    },
    {
      id: 2,
      name: "APR/2026/0002",
      contract_name: "PKWT/2025/001 - Budi Santoso",
      employee_name: "Budi Santoso",
      atasan_id: 1,
      date_submit: "2026-12-01",
      state: "submitted",
      lines: withLines([
        { nilai: 7 }, { nilai: 7 }, { nilai: 6 }, { nilai: 7 }, { nilai: 8 },
        { nilai: 7 }, { nilai: 8 }, { nilai: 7 }, { nilai: 6 }, { nilai: 7, catatan: "2x terlambat" },
        { nilai: -10, catatan: "SP 1" }, // 11. Riwayat SP
        { bobot: 2, nilai: 20 }, { bobot: 2, nilai: 18 }, { bobot: 3, nilai: 22 }, { bobot: 2, nilai: 17 },
      ]),
      write_date: now,
      messages: [{ date: now, author: "ID 1", body: "Status: New → Submitted" }],
    },
    {
      id: 3,
      name: "APR/2026/0003",
      contract_name: "PKWT/2025/014 - Siti Aminah",
      employee_name: "Siti Aminah",
      atasan_id: 2,
      date_submit: "2026-12-05",
      state: "new",
      lines: withLines(),
      write_date: now,
      messages: [],
    },
    {
      id: 4,
      name: "APR/2026/0004",
      contract_name: "PKWT/2026/003 - Dewi Lestari",
      employee_name: "Dewi Lestari",
      atasan_id: 2,
      date_submit: "2026-12-08",
      state: "new",
      lines: withLines(),
      write_date: now,
      messages: [],
    },
  ];

  return { users, appraisals };
}
