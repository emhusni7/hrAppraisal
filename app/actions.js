"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import {
  ValidationError,
  changeState,
  createAppraisal,
  createFromContract,
  deleteAppraisal,
  updateAppraisal,
} from "@/lib/db";
import { defaultLines } from "@/lib/appraisal";
import { checkCredentials } from "@/lib/users";

// ---------- Auth ----------

export async function loginAction(_prevState, formData) {
  const login = formData.get("login");
  const user = checkCredentials(login, formData.get("password"));
  if (!user) {
    return { error: "Username atau password salah.", login: String(login || "") };
  }
  await createSession(user);
  redirect("/appraisals");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

// ---------- hr.contract.appraisal ----------

async function guarded(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ValidationError) return { error: err.message };
    throw err;
  }
}

// Simpan (create / write), lalu opsional jalankan tombol header (submit / done / reset),
// sama seperti Odoo yang menyimpan record dulu sebelum menjalankan button type="object".
export async function saveAppraisalAction(payload, transition) {
  const user = await requireUser();
  return guarded(async () => {
    const data = {
      contract_id: payload.contract_id,
      date_submit: payload.date_submit,
      lines: payload.lines,
    };
    const id = payload.id ? await updateAppraisal(payload.id, data, user) : await createAppraisal(data, user);
    if (transition) await changeState(id, transition, user);
    revalidatePath("/appraisals");
    return { id };
  });
}

export async function changeStateAction(id, transition) {
  const user = await requireUser();
  return guarded(async () => {
    await changeState(id, transition, user);
    revalidatePath("/appraisals");
    return { id };
  });
}

export async function deleteAppraisalAction(id) {
  await requireUser();
  const result = await guarded(async () => {
    await deleteAppraisal(id);
    return null;
  });
  if (result?.error) return result;
  revalidatePath("/appraisals");
  redirect("/appraisals");
}

// Tombol "Buat Penilaian" pada daftar kontrak
export async function createFromContractAction(formData) {
  const user = await requireUser();
  const id = await createFromContract(String(formData.get("contract_id") || ""), user, defaultLines());
  revalidatePath("/appraisals");
  revalidatePath("/contracts");
  redirect(`/appraisals/${id}`);
}
