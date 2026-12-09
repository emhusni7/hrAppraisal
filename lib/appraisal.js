// Definisi field & aturan dari model Odoo hr.contract.appraisal / hr.contract.appraisal.line
// (modul hr_shift). File ini dipakai di server maupun client.

// Aspek penilaian, halaman 2 (skor 1 - 10)
export const PRESTASI_CRITERIA = [
  ["Melaksanakan tugas sesuai dengan jabatan", "按岗位完成所有的任务"],
  ["Efektivitas & efisiensi kerja", "员工的工作效率"],
  ["Ketepatan waktu dalam menyelesaikan tugas", "完成任务的时间准确性"],
  ["Inisiatif & komunikatif", "能动性与交际方面"],
  ["Etika & kedisiplinan", "态度与纪律性"],
  ["Tanggung jawab kerja", "工作职责"],
  ["Loyalitas kerja", "工作忠诚度"],
  ["Melaksanakan instruksi kerja atasan", "按上司领导的指导完成任务"],
  ["Kemauan belajar", "学习的意愿"],
  ["Presensi / kehadiran", "考勤记录"],
];

// Faktor perilaku, halaman 3 (bobot x nilai)
export const PERILAKU_CRITERIA = [
  "Produktivitas kerja (kuantitas dan kualitas)",
  "Kedisiplinan (eksternal dan internal)",
  "Kerja sama",
  "Inisiatif",
];

export const STATES = [
  { value: "new", label: "New" },
  { value: "submitted", label: "Submitted" },
  { value: "done", label: "Done" },
];

export const LINE_TYPES = {
  prestasi: "Prestasi Kerja (Skor 1 - 10)",
  perilaku: "Perilaku (Bobot x Nilai)",
};

export const LIMITS = {
  prestasi: { nilai: [0, 10] },
  perilaku: { nilai: [0, 30], bobot: [0, 3] },
};

// Kontrak diperpanjang berapa bulan (0 = tidak diperpanjang)
export const DIPERPANJANG_BULAN = [0, 12];

// Kosong dianggap 0; hanya angka bulat tanpa tanda/desimal yang diterima, selain itu NaN.
export function parseDiperpanjang(value) {
  if (value === "" || value === null || value === undefined) return 0;
  const text = String(value).trim();
  return /^\d{1,2}$/.test(text) ? Number(text) : NaN;
}

// Mengembalikan pesan error atau null.
export function validateDiperpanjang(value) {
  const n = parseDiperpanjang(value);
  const [min, max] = DIPERPANJANG_BULAN;
  return n >= min && n <= max ? null : `Diperpanjang (bulan) harus antara ${min} - ${max}.`;
}

export function stateLabel(state) {
  return STATES.find((s) => s.value === state)?.label ?? state;
}

// Sama dengan HrContractAppraisal._default_line_commands
export function defaultLines() {
  const lines = PRESTASI_CRITERIA.map(([name, name_cn], i) => ({
    line_type: "prestasi",
    sequence: i + 1,
    name,
    name_cn,
    nilai: 0,
    bobot: 0,
    catatan: "",
  }));
  PERILAKU_CRITERIA.forEach((name, i) =>
    lines.push({
      line_type: "perilaku",
      sequence: i + 1,
      name,
      name_cn: "",
      nilai: 0,
      bobot: 0,
      catatan: "",
    }),
  );
  return lines;
}

// Sama dengan HrContractAppraisalLine._compute_bobot_nilai
export function bobotNilai(line) {
  return line.line_type === "perilaku" ? toInt(line.bobot) * toInt(line.nilai) : 0;
}

export function toInt(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
}

// Sama dengan HrContractAppraisalLine._check_nilai. Mengembalikan pesan error atau null.
export function validateLine(line) {
  const nilai = toInt(line.nilai);
  const bobot = toInt(line.bobot);
  if (!String(line.name || "").trim()) return "Aspek / Faktor Penilaian wajib diisi.";
  if (line.line_type === "prestasi" && !(nilai >= 0 && nilai <= 10)) {
    return `Skor '${line.name}' harus antara 1 - 10.`;
  }
  if (line.line_type === "perilaku") {
    if (!(nilai >= 0 && nilai <= 30)) return `Nilai '${line.name}' harus antara 0 - 30.`;
    if (!(bobot >= 0 && bobot <= 3)) return `Bobot '${line.name}' harus antara 1 - 3.`;
  }
  return null;
}

export function totals(lines = []) {
  const prestasi = lines
    .filter((l) => l.line_type === "prestasi")
    .reduce((sum, l) => sum + toInt(l.nilai), 0);
  const perilaku = lines
    .filter((l) => l.line_type === "perilaku")
    .reduce((sum, l) => sum + bobotNilai(l), 0);
  return { prestasi, perilaku };
}

// Klasifikasi nilai: 85 - 100 Sangat baik, 61 - 84 Baik, 1 - 60 Buruk
export function prestasiClass(total) {
  if (total <= 0) return { label: "Belum dinilai", tone: "muted" };
  if (total >= 85) return { label: "Sangat baik (aset bagus / dipertahankan)", tone: "success" };
  if (total >= 61) return { label: "Baik (bisa dilanjutkan / pertimbangan)", tone: "info" };
  return { label: "Buruk (tidak bisa melanjutkan pekerjaan)", tone: "danger" };
}

// Total 40 - 200 Putus kontrak, 201 - 300 Dipertimbangkan, 301 - 380 Diperpanjang
export function perilakuClass(total) {
  if (total <= 0) return { label: "Belum dinilai", tone: "muted" };
  if (total > 300) return { label: "Diperpanjang", tone: "success" };
  if (total > 200) return { label: "Dipertimbangkan", tone: "info" };
  return { label: "Putus kontrak", tone: "danger" };
}
