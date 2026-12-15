// Driver penyimpanan Supabase (PostgreSQL). Aktif saat DB_DRIVER=supabase.
//
// Tabel (lihat supabase/schema.sql):
//   users                atasan yang boleh login (id saja)
//   appraisals           hr.contract.appraisal (dibuat oleh Odoo / backend)
//   appraisal_lines      hr.contract.appraisal.line
//   appraisal_messages   tidak dipakai lagi oleh webApp (log membuat halaman lambat)
//
// Setiap fungsi hanya menyentuh penilaian dengan atasan_id = user yang login.
import "server-only";
import { isWebEditable } from "../appraisal.js";
import { db } from "../postgres.js";
import {
  appraisalView,
  assertEditable,
  checkDate,
  checkDiperpanjang,
  checkSignature,
  isId,
  mergeLines,
  resolveTransition,
} from "./shared.js";

// Waktu dalam format ISO yang sama dengan driver JSON: 2026-12-09T03:00:00.000Z
const isoTime = (sql, column) => sql`to_char(${sql.unsafe(column)} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// Penilaian milik atasan beserta barisnya dalam satu query.
// Tanda tangan (gambar) hanya diambil untuk halaman detail, tidak untuk daftar.
function selectAppraisals(sql, user, { withSignature = false } = {}) {
  return sql`
    select a.id, a.name, a.contract_name, a.employee_name, a.atasan_id,
      a.date_submit::text as date_submit, a.diperpanjang_bulan, a.state,
      ${isoTime(sql, "a.write_date")} as write_date,
      ${withSignature ? sql`a.ttd_atasan, ${isoTime(sql, "a.ttd_atasan_date")} as ttd_atasan_date,` : sql``}
      coalesce(
        (select json_agg(l order by l.id) from appraisal_lines l where l.appraisal_id = a.id),
        '[]'
      ) as lines
    from appraisals a
    where a.atasan_id = ${user.id}
  `;
}

const toView = (row) => appraisalView({ ...row });

// Mengunci baris penilaian milik atasan sampai transaksi selesai, agar dua perubahan tidak saling menimpa.
async function lockAppraisal(sql, id, user) {
  if (!isId(id)) return undefined;
  const [rec] = await sql`
    select id, state from appraisals
    where id = ${id} and atasan_id = ${user.id}
    for update`;
  return rec;
}

export async function userExists(id) {
  if (!isId(id)) return false;
  const [row] = await db()`select 1 from users where id = ${id}`;
  return Boolean(row);
}

// Filter state + pencarian teks (nomor, karyawan, kontrak)
function filterSql(sql, { q = "", state = "" } = {}) {
  const term = String(q).trim();
  const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  return sql`
    ${state ? sql`and a.state = ${state}` : sql``}
    ${term ? sql`and (a.name ilike ${like} or a.employee_name ilike ${like} or a.contract_name ilike ${like})` : sql``}`;
}

// _order = "date_submit desc, id desc"
export async function listAppraisals(filters, user) {
  const sql = db();
  const rows = await sql`
    ${selectAppraisals(sql, user)} ${filterSql(sql, filters)}
    order by a.date_submit desc, a.id desc`;
  return rows.map(toView);
}

// Id penilaian milik atasan, urut seperti daftar (untuk tombol Prev / Next di form)
export async function listAppraisalIds(filters, user) {
  const sql = db();
  const rows = await sql`
    select a.id from appraisals a
    where a.atasan_id = ${user.id} ${filterSql(sql, filters)}
    order by a.date_submit desc, a.id desc`;
  return rows.map((r) => String(r.id));
}

export async function getAppraisal(id, user) {
  if (!isId(id)) return null;
  const sql = db();
  const [row] = await sql`${selectAppraisals(sql, user, { withSignature: true })} and a.id = ${id}`;
  return row ? toView(row) : null;
}

// Web hanya boleh mengubah Tanggal Pengajuan, Diperpanjang (bulan), tanda tangan atasan
// dan nilai baris penilaian.
// Odoo menarik Diperpanjang (bulan) saat sinkronisasi (dipakai untuk tanggal kontrak baru).
// Nomor, kontrak, karyawan dan atasan diisi oleh Odoo / backend (readonly).
// `transition` (opsional: submit / done) dijalankan di transaksi yang sama, jadi Simpan + ubah status
// hanya satu kali bolak-balik transaksi ke Supabase.
export function updateAppraisal(id, data, user, transition) {
  return db().begin(async (sql) => {
    const rec = await lockAppraisal(sql, id, user);
    assertEditable(rec);
    checkDate(data.date_submit);
    const bulan = checkDiperpanjang(data.diperpanjang_bulan);
    const ttd = checkSignature(data.ttd_atasan);
    const next = transition ? resolveTransition(rec, transition) : null;
    const existing = await sql`select * from appraisal_lines where appraisal_id = ${rec.id} order by id`;
    // Baris di-update di tempat (id dan relasi ke Odoo tetap); hanya nilai, bobot dan catatan.
    // Riwayat SP tidak pernah ditulis dari web (hanya diisi di Odoo).
    const rows = mergeLines(existing, data.lines)
      .filter(isWebEditable)
      .map((l) => [l.id, l.nilai, l.bobot, l.catatan ?? ""]);

    await sql`
      update appraisals
      set date_submit = ${data.date_submit}, diperpanjang_bulan = ${bulan}, state = ${next ? next.to : rec.state}, write_date = now(),
        -- waktu tanda tangan hanya berubah saat gambarnya berubah
        ttd_atasan_date = case
          when ttd_atasan = ${ttd} then ttd_atasan_date
          when ${ttd} = '' then null
          else now() end,
        ttd_atasan = ${ttd}
      where id = ${rec.id}`;
    // Semua baris dalam satu query (bukan satu query per baris)
    if (rows.length) {
      await sql`
        update appraisal_lines l
        set nilai = v.nilai::int, bobot = v.bobot::int, catatan = v.catatan
        from (values ${sql(rows)}) as v (id, nilai, bobot, catatan)
        where l.id = v.id::int and l.appraisal_id = ${rec.id}`;
    }
    return String(rec.id);
  });
}

export function changeState(id, action, user) {
  return db().begin(async (sql) => {
    const rec = await lockAppraisal(sql, id, user);
    const { to } = resolveTransition(rec, action);
    await sql`update appraisals set state = ${to}, write_date = now() where id = ${rec.id}`;
    return String(rec.id);
  });
}
