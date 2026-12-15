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

// No. 11 di Penilaian Prestasi Kerja: Riwayat SP, mengurangi Total Nilai.
// Nilai hanya diisi di Odoo; di webApp baris ini hanya ditampilkan.
export const SP_CRITERIA = ["Riwayat SP (SP 1 = -10, SP 2 = -15)", "警告信记录"];
export const SP_VALUES = [0, -10, -15];

// Faktor perilaku, halaman 3 (bobot x nilai): [faktor, bobot tetap].
// Bobot diatur di Odoo dan tidak bisa diubah di webApp (readonly).
export const PERILAKU_CRITERIA = [
  ["Produktivitas kerja (kuantitas dan kualitas)", 3],
  ["Kedisiplinan (eksternal dan internal)", 3],
  ["Kerja sama", 3],
  ["Inisiatif", 2],
];

export const STATES = [
  { value: "new", label: "New" },
  { value: "submitted", label: "Submitted" },
  { value: "done", label: "Done" },
];

export const LINE_TYPES = {
  prestasi: "Prestasi Kerja (Skor 1 - 10)",
  sp: "Riwayat SP",
  perilaku: "Perilaku (Bobot x Nilai)",
};

export const LIMITS = {
  prestasi: { nilai: [0, 10] },
  sp: { nilai: [-15, 0] },
  perilaku: { nilai: [0, 30], bobot: [0, 3] },
};

// Urutan tampil: prestasi (1 - 10), Riwayat SP (11), lalu perilaku
const LINE_ORDER = { prestasi: 0, sp: 1, perilaku: 2 };
export const lineOrder = (type) => LINE_ORDER[type] ?? 0;

// Baris yang nilainya boleh diisi di webApp (Riwayat SP hanya diisi di Odoo)
export const isWebEditable = (line) => line.line_type !== "sp";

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
  lines.push({
    line_type: "sp",
    sequence: PRESTASI_CRITERIA.length + 1,
    name: SP_CRITERIA[0],
    name_cn: SP_CRITERIA[1],
    nilai: 0,
    bobot: 0,
    catatan: "",
  });
  PERILAKU_CRITERIA.forEach(([name, bobot], i) =>
    lines.push({
      line_type: "perilaku",
      sequence: i + 1,
      name,
      name_cn: "",
      nilai: 0,
      bobot,
      catatan: "",
    }),
  );
  return lines;
}

// Sama dengan HrContractAppraisalLine._compute_bobot_nilai
export function bobotNilai(line) {
  return line.line_type === "perilaku" ? toInt(line.bobot) * toInt(line.nilai) : 0;
}

// Batas "Diperpanjang (bulan)": sama dengan Odoo (DIPERPANJANG_BULAN_MIN/MAX) dan check di schema.sql
export const DIPERPANJANG_BULAN = [0, 12];

// Mengembalikan pesan error atau null. Harus bilangan bulat 0 - 12 (kosong tidak boleh).
export function validateDiperpanjang(v) {
  const raw = String(v ?? "").trim();
  const n = Number(raw);
  const [min, max] = DIPERPANJANG_BULAN;
  if (raw === "" || !Number.isInteger(n) || n < min || n > max) {
    return `Diperpanjang (bulan) harus antara ${min} - ${max}.`;
  }
  return null;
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
  if (line.line_type === "sp" && !SP_VALUES.includes(nilai)) {
    return "Riwayat SP harus 0 (tidak ada), -10 (SP 1) atau -15 (SP 2).";
  }
  if (line.line_type === "perilaku") {
    if (!(nilai >= 0 && nilai <= 30)) return `Nilai '${line.name}' harus antara 0 - 30.`;
    if (!(bobot >= 0 && bobot <= 3)) return `Bobot '${line.name}' harus antara 1 - 3.`;
  }
  return null;
}

export function totals(lines = []) {
  // Total Nilai prestasi sudah dikurangi Riwayat SP
  const prestasi = lines
    .filter((l) => l.line_type === "prestasi" || l.line_type === "sp")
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
