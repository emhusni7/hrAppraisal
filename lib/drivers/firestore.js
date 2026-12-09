// Driver penyimpanan Cloud Firestore. Aktif saat DB_DRIVER=firestore.
//
// Struktur:
//   employees/{id}         name, job, department
//   contracts/{id}         name, employee_id, date_start, date_end, state
//   appraisals/{id}        name, contract_id, employee_id, date_submit, state,
//                          lines[] (hr.contract.appraisal.line), messages[], write_date
//   counters/appraisal     next  -> nomor urut APR/<tahun>/0001
import "server-only";
import { firestore } from "../firebase.js";
import {
  appraisalView,
  assertDeletable,
  assertEditable,
  checkHeader,
  cleanLines,
  contractView,
  filterAndSort,
  message,
  nowISO,
  resolveTransition,
  sameId,
  sequenceName,
} from "./shared.js";

const col = (name) => firestore().collection(name);
const docs = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

async function loadMasterData() {
  const [contracts, employees] = await Promise.all([col("contracts").get(), col("employees").get()]);
  return { contracts: docs(contracts), employees: docs(employees) };
}

export async function listContracts() {
  const [{ contracts, employees }, appraisals] = await Promise.all([
    loadMasterData(),
    col("appraisals").select("contract_id").get(),
  ]);
  const counts = {};
  appraisals.docs.forEach((d) => {
    const key = String(d.get("contract_id"));
    counts[key] = (counts[key] || 0) + 1;
  });
  return contracts
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((c) => ({ ...contractView(c, employees), appraisal_count: counts[String(c.id)] || 0 }));
}

export async function listAppraisals(filters = {}) {
  let query = col("appraisals");
  if (filters.state) query = query.where("state", "==", filters.state);
  const [snap, { contracts, employees }] = await Promise.all([query.get(), loadMasterData()]);
  // Firestore tidak mendukung pencarian sebagian teks, jadi pencarian dilakukan di server.
  return filterAndSort(
    docs(snap).map((rec) => appraisalView(rec, contracts, employees)),
    { q: filters.q },
  );
}

export async function getAppraisal(id) {
  if (!id || String(id).includes("/")) return null;
  const [snap, { contracts, employees }] = await Promise.all([
    col("appraisals").doc(String(id)).get(),
    loadMasterData(),
  ]);
  return snap.exists ? appraisalView({ ...snap.data(), id: snap.id }, contracts, employees) : null;
}

async function getContract(tx, contractId) {
  if (!contractId) return [];
  const snap = await tx.get(col("contracts").doc(String(contractId)));
  return snap.exists ? [{ ...snap.data(), id: snap.id }] : [];
}

export function createAppraisal(data, user) {
  const db = firestore();
  return db.runTransaction(async (tx) => {
    const counterRef = col("counters").doc("appraisal");
    const [counter, contracts] = await Promise.all([tx.get(counterRef), getContract(tx, data.contract_id)]);
    const contract = checkHeader(contracts, data);
    const next = counter.exists ? counter.get("next") : 1;
    const lines = cleanLines(data.lines);

    const ref = col("appraisals").doc();
    tx.set(counterRef, { next: next + 1 }, { merge: true });
    tx.set(ref, {
      name: sequenceName(data.date_submit, next),
      contract_id: contract.id,
      employee_id: String(contract.employee_id), // related="contract_id.employee_id", store=True
      date_submit: data.date_submit,
      state: "new",
      lines,
      messages: [message(user, "Penilaian dibuat")],
      write_date: nowISO(),
    });
    return ref.id;
  });
}

export function updateAppraisal(id, data, user) {
  return firestore().runTransaction(async (tx) => {
    const ref = col("appraisals").doc(String(id));
    const [snap, contracts] = await Promise.all([tx.get(ref), getContract(tx, data.contract_id)]);
    const rec = snap.exists ? snap.data() : null;
    assertEditable(rec);
    const contract = checkHeader(contracts, data);
    const lines = cleanLines(data.lines);

    const messages = [...(rec.messages || [])];
    if (!sameId(rec.contract_id, contract.id)) {
      const old = await tx.get(col("contracts").doc(String(rec.contract_id)));
      messages.push(message(user, `Kontrak: ${old.get("name") ?? "-"} → ${contract.name}`));
    }
    tx.update(ref, {
      contract_id: contract.id,
      employee_id: String(contract.employee_id),
      date_submit: data.date_submit,
      lines,
      messages,
      write_date: nowISO(),
    });
    return ref.id;
  });
}

export function changeState(id, action, user) {
  return firestore().runTransaction(async (tx) => {
    const ref = col("appraisals").doc(String(id));
    const snap = await tx.get(ref);
    const rec = snap.exists ? snap.data() : null;
    const { to, log } = resolveTransition(rec, action);
    tx.update(ref, {
      state: to,
      messages: [...(rec.messages || []), message(user, log)],
      write_date: nowISO(),
    });
    return ref.id;
  });
}

export function deleteAppraisal(id) {
  return firestore().runTransaction(async (tx) => {
    const ref = col("appraisals").doc(String(id));
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    assertDeletable(snap.data());
    tx.delete(ref);
  });
}
