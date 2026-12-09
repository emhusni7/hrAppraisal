import "server-only";
import * as firestoreDriver from "./drivers/firestore.js";
import * as jsonDriver from "./drivers/json.js";
import { todayJakarta } from "./drivers/shared.js";

export { ValidationError } from "./drivers/shared.js";

// Pilih penyimpanan lewat env DB_DRIVER: "firestore" atau "json" (default, file data/db.json).
export const DB_DRIVER = process.env.DB_DRIVER === "firestore" ? "firestore" : "json";
const driver = DB_DRIVER === "firestore" ? firestoreDriver : jsonDriver;

export const listContracts = () => driver.listContracts();
export const listAppraisals = (filters) => driver.listAppraisals(filters);
export const getAppraisal = (id) => driver.getAppraisal(id);
export const createAppraisal = (data, user) => driver.createAppraisal(data, user);
export const updateAppraisal = (id, data, user) => driver.updateAppraisal(id, data, user);
export const changeState = (id, action, user) => driver.changeState(id, action, user);
export const deleteAppraisal = (id) => driver.deleteAppraisal(id);

// hr.contract.history.action_create_appraisal: buat penilaian dari kontrak dengan baris default
export function createFromContract(contractId, user, lines) {
  return driver.createAppraisal({ contract_id: contractId, date_submit: todayJakarta(), lines }, user);
}
