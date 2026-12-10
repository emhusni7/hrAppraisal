// Driver penyimpanan Supabase (PostgreSQL). Aktif saat DB_DRIVER=supabase.
//
// Tabel (lihat supabase/schema.sql):
//   users                atasan yang boleh login (id saja)
//   appraisals           hr.contract.appraisal (dibuat oleh Odoo / backend)
//   appraisal_lines      hr.contract.appraisal.line
//   appraisal_messages   log perubahan (chatter)
//
// Setiap fungsi hanya menyentuh penilaian dengan atasan_id = user yang login.
import "server-only";
import { isWebEditable } from "../appraisal.js";
import { db } from "../postgres.js";
import {
  appraisalView,
  assertEditable,
  checkDate,
  isId,
  mergeLines,
  resolveTransition,
} from "./shared.js";

// Waktu dalam format ISO yang sama dengan driver JSON: 2026-12-09T03:00:00.000Z
const isoTime = (sql, column) => sql`to_char(${sql.unsafe(column)} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// Penilaian milik atasan beserta baris dan log dalam satu query.
function selectAppraisals(sql, user) {
  return sql`
    select a.id, a.name, a.contract_name, a.employee_name, a.atasan_id,
      a.date_submit::text as date_submit, a.diperpanjang_bulan, a.state,
      ${isoTime(sql, "a.write_date")} as write_date,
      coalesce(
        (select json_agg(l order by l.id) from appraisal_lines l where l.appraisal_id = a.id),
        '[]'
      ) as lines,
      coalesce(
        (select json_agg(json_build_object('date', ${isoTime(sql, "m.date")}, 'author', m.author, 'body', m.body) order by m.id)
          from appraisal_messages m where m.appraisal_id = a.id),
        '[]'
      ) as messages
    from appraisals a
    where a.atasan_id = ${user.id}
  `;
}

const toView = (row) => appraisalView({ ...row });

const addMessage = (sql, appraisalId, user, body) =>
  sql`insert into appraisal_messages (appraisal_id, author, body) values (${appraisalId}, ${user.name}, ${body})`;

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

// Filter state + pencarian teks (nomor, karyawan, kontrak), _order = "date_submit desc, id desc"
export async function listAppraisals({ q = "", state = "" } = {}, user) {
  const sql = db();
  const term = String(q).trim();
  const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql`
    ${selectAppraisals(sql, user)}
      ${state ? sql`and a.state = ${state}` : sql``}
      ${term ? sql`and (a.name ilike ${like} or a.employee_name ilike ${like} or a.contract_name ilike ${like})` : sql``}
    order by a.date_submit desc, a.id desc`;
  return rows.map(toView);
}

export async function getAppraisal(id, user) {
  if (!isId(id)) return null;
  const sql = db();
  const [row] = await sql`${selectAppraisals(sql, user)} and a.id = ${id}`;
  return row ? toView(row) : null;
}

// Web hanya boleh mengubah Tanggal Pengajuan dan nilai baris penilaian.
// Diperpanjang (bulan) diisi di Odoo (readonly di web).
// Nomor, kontrak, karyawan dan atasan diisi oleh Odoo / backend (readonly).
export function updateAppraisal(id, data, user) {
  return db().begin(async (sql) => {
    const rec = await lockAppraisal(sql, id, user);
    assertEditable(rec);
    checkDate(data.date_submit);
    const existing = await sql`select * from appraisal_lines where appraisal_id = ${rec.id} order by id`;
    const lines = mergeLines(existing, data.lines);

    await sql`
      update appraisals
      set date_submit = ${data.date_submit}, write_date = now()
      where id = ${rec.id}`;
    // Baris di-update di tempat (id dan relasi ke Odoo tetap); hanya nilai, bobot dan catatan.
    // Riwayat SP tidak pernah ditulis dari web (hanya diisi di Odoo).
    for (const line of lines.filter(isWebEditable)) {
      await sql`
        update appraisal_lines set ${sql(line, ["nilai", "bobot", "catatan"])}
        where id = ${line.id} and appraisal_id = ${rec.id}`;
    }
    return String(rec.id);
  });
}

export function changeState(id, action, user) {
  return db().begin(async (sql) => {
    const rec = await lockAppraisal(sql, id, user);
    const { to, log } = resolveTransition(rec, action);
    await sql`update appraisals set state = ${to}, write_date = now() where id = ${rec.id}`;
    await addMessage(sql, rec.id, user, log);
    return String(rec.id);
  });
}
