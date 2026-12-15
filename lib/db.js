import "server-only";
import * as jsonDriver from "./drivers/json.js";
import * as supabaseDriver from "./drivers/supabase.js";

export { ValidationError } from "./drivers/shared.js";

// Pilih penyimpanan lewat env DB_DRIVER:
//   "supabase"  PostgreSQL di Supabase (DATABASE_URL)
//   "postgres"  PostgreSQL langsung, mis. server kantor (DATABASE_URL); tabel dan kode sama dengan Supabase
//   "json"      default, file data/db.json
const SQL_DRIVERS = ["supabase", "postgres"];
const requested = String(process.env.DB_DRIVER || "").trim().toLowerCase();
export const DB_DRIVER = SQL_DRIVERS.includes(requested) ? requested : "json";
const driver = SQL_DRIVERS.includes(DB_DRIVER) ? supabaseDriver : jsonDriver;

// Record penilaian dibuat oleh Odoo / backend: web tidak bisa membuat atau menghapus.
// Semua fungsi penilaian dibatasi pada atasan_id = user yang login.
export const userExists = (id) => driver.userExists(id);
export const listAppraisals = (filters, user) => driver.listAppraisals(filters, user);
export const listAppraisalIds = (filters, user) => driver.listAppraisalIds(filters, user);
export const getAppraisal = (id, user) => driver.getAppraisal(id, user);
export const updateAppraisal = (id, data, user, transition) => driver.updateAppraisal(id, data, user, transition);
export const changeState = (id, action, user) => driver.changeState(id, action, user);
