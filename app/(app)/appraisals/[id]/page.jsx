import { notFound } from "next/navigation";
import { getAppraisal, listContracts } from "@/lib/db";
import AppraisalForm from "@/components/AppraisalForm";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const rec = await getAppraisal(id);
  return { title: rec ? `${rec.name} - Penilaian Karyawan` : "Tidak ditemukan" };
}

export default async function AppraisalDetailPage({ params }) {
  const { id } = await params;
  const [record, contracts] = await Promise.all([getAppraisal(id), listContracts()]);
  if (!record) notFound();

  // key: form di-reset dengan data terbaru setiap kali record tersimpan
  return <AppraisalForm key={`${record.id}-${record.write_date}`} record={record} contracts={contracts} />;
}
