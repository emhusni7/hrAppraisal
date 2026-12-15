// Driver penyimpanan file JSON lokal (data/db.json). Dipakai saat DB_DRIVER bukan "supabase".
// Setiap fungsi hanya menyentuh penilaian dengan atasan_id = user yang login.
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { buildSeed } from "../seed.js";
import {
  appraisalView,
  assertEditable,
  checkDate,
  checkDiperpanjang,
  checkSignature,
  mergeLines,
  filterAndSort,
  isId,
  nowISO,
  resolveTransition,
  sameId,
} from "./shared.js";

const DB_FILE = path.join(process.cwd(), "data", "db.json");

let writeQueue = Promise.resolve();

async function readDb() {
  try {
    const db = JSON.parse(await fs.readFile(DB_FILE, "utf8"));
    if (Array.isArray(db.users)) return db;
    // Format lama (dengan kontrak & karyawan): isi ulang dari data contoh.
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
  const seed = buildSeed();
  await saveDb(seed);
  return seed;
}

async function saveDb(db) {
  await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_FILE);
}

// Menjalankan perubahan satu per satu agar tidak saling menimpa.
function mutate(fn) {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await saveDb(db);
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}

const findAppraisal = (db, id, user) =>
  isId(id) ? db.appraisals.find((a) => sameId(a.id, id) && sameId(a.atasan_id, user.id)) : undefined;

export async function userExists(id) {
  if (!isId(id)) return false;
  const db = await readDb();
  return db.users.some((u) => sameId(u.id, id));
}

export async function listAppraisals(filters, user) {
  const db = await readDb();
  return filterAndSort(
    db.appraisals.filter((a) => sameId(a.atasan_id, user.id)).map(appraisalView),
    filters,
  );
}

// Id penilaian milik atasan, urut seperti daftar (untuk tombol Prev / Next di form)
export async function listAppraisalIds(filters, user) {
  const db = await readDb();
  return filterAndSort(db.appraisals.filter((a) => sameId(a.atasan_id, user.id)), filters).map((a) => String(a.id));
}

export async function getAppraisal(id, user) {
  const db = await readDb();
  const rec = findAppraisal(db, id, user);
  return rec ? appraisalView(rec) : null;
}

// Web hanya boleh mengubah Tanggal Pengajuan, Diperpanjang (bulan), tanda tangan atasan
// dan nilai baris penilaian.
export function updateAppraisal(id, data, user, transition) {
  return mutate((db) => {
    const rec = findAppraisal(db, id, user);
    assertEditable(rec);
    checkDate(data.date_submit);
    const bulan = checkDiperpanjang(data.diperpanjang_bulan);
    const ttd = checkSignature(data.ttd_atasan);
    const next = transition ? resolveTransition(rec, transition) : null;
    // Waktu tanda tangan hanya berubah saat gambarnya berubah
    if (ttd !== (rec.ttd_atasan ?? "")) rec.ttd_atasan_date = ttd ? nowISO() : null;
    Object.assign(rec, {
      date_submit: data.date_submit,
      diperpanjang_bulan: bulan,
      ttd_atasan: ttd,
      lines: mergeLines(rec.lines, data.lines),
      write_date: nowISO(),
    });
    if (next) rec.state = next.to;
    return String(rec.id);
  });
}

export function changeState(id, action, user) {
  return mutate((db) => {
    const rec = findAppraisal(db, id, user);
    const { to } = resolveTransition(rec, action);
    rec.state = to;
    rec.write_date = nowISO();
    return String(rec.id);
  });
}
