"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, destroySession, findUser, requireUser } from "@/lib/auth";
import { ValidationError, changeState, updateAppraisal } from "@/lib/db";

// ---------- Auth ----------

// Login cukup dengan ID atasan (harus ada di tabel users), tanpa password.
export async function loginAction(_prevState, formData) {
  const id = String(formData.get("user_id") || "").trim();
  const user = await findUser(id);
  if (!user) {
    return { error: "ID tidak terdaftar.", user_id: id };
  }
  await createSession(user);
  redirect("/appraisals");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

// ---------- hr.contract.appraisal ----------
// Record dibuat oleh Odoo / backend, jadi web hanya bisa menyimpan nilai dan mengubah status.

async function guarded(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ValidationError) return { error: err.message };
    throw err;
  }
}

// Simpan (write), lalu opsional jalankan tombol header (submit / done / reset),
// sama seperti Odoo yang menyimpan record dulu sebelum menjalankan button type="object".
export async function saveAppraisalAction(payload, transition) {
  const user = await requireUser();
  return guarded(async () => {
    const data = {
      date_submit: payload.date_submit,
      diperpanjang_bulan: payload.diperpanjang_bulan,
      ttd_atasan: payload.ttd_atasan,
      lines: payload.lines,
    };
    const id = await updateAppraisal(payload.id, data, user, transition);
    revalidatePath("/appraisals", "layout");
    return { id };
  });
}

export async function changeStateAction(id, transition) {
  const user = await requireUser();
  return guarded(async () => {
    await changeState(id, transition, user);
    revalidatePath("/appraisals", "layout");
    return { id };
  });
}
