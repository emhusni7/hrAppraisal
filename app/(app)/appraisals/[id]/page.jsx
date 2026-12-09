import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getAppraisal } from "@/lib/db";
import AppraisalForm from "@/components/AppraisalForm";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const rec = await getAppraisal(id, await requireUser());
  return { title: rec ? `${rec.name} - Penilaian Karyawan` : "Tidak ditemukan" };
}

export default async function AppraisalDetailPage({ params }) {
  const { id } = await params;
  // Hanya penilaian dengan atasan_id = user login; selain itu 404.
  const record = await getAppraisal(id, await requireUser());
  if (!record) notFound();

  // key: form di-reset dengan data terbaru setiap kali record tersimpan
  return <AppraisalForm key={`${record.id}-${record.write_date}`} record={record} />;
}
