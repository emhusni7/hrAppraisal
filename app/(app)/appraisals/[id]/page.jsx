import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { getAppraisal } from "@/lib/db";
import AppraisalForm from "@/components/AppraisalForm";

// Satu query per render: dipakai bersama oleh generateMetadata dan halaman.
const loadAppraisal = cache(async (id) => getAppraisal(id, await requireUser()));

export async function generateMetadata({ params }) {
  const { id } = await params;
  const rec = await loadAppraisal(id);
  return { title: rec ? `${rec.name} - Penilaian Karyawan` : "Tidak ditemukan" };
}

export default async function AppraisalDetailPage({ params }) {
  const { id } = await params;
  // Hanya penilaian dengan atasan_id = user login; selain itu 404.
  const record = await loadAppraisal(id);
  if (!record) notFound();

  // key: form di-reset dengan data terbaru setiap kali record tersimpan
  return <AppraisalForm key={`${record.id}-${record.write_date}`} record={record} />;
}
