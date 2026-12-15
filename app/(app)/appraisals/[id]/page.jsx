import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { getAppraisal, listAppraisalIds } from "@/lib/db";
import AppraisalForm from "@/components/AppraisalForm";

// Satu query per render: dipakai bersama oleh generateMetadata dan halaman.
const loadAppraisal = cache(async (id) => getAppraisal(id, await requireUser()));

export async function generateMetadata({ params }) {
  const { id } = await params;
  const rec = await loadAppraisal(id);
  return { title: rec ? `${rec.name} - Penilaian Karyawan` : "Tidak ditemukan" };
}

// Prev / Next: record sebelum / sesudahnya dalam urutan daftar (dengan filter dari daftar).
// Bila record tidak lagi cocok dengan filter (mis. statusnya berubah), dipakai urutan tanpa filter.
async function buildPager(id, { q = "", state = "" }) {
  const user = await requireUser();
  let filters = { q, state };
  let ids = await listAppraisalIds(filters, user);
  let index = ids.indexOf(String(id));
  if (index < 0 && (q || state)) {
    filters = {};
    ids = await listAppraisalIds(filters, user);
    index = ids.indexOf(String(id));
  }
  const qs = new URLSearchParams({ ...(filters.q && { q: filters.q }), ...(filters.state && { state: filters.state }) }).toString();
  const href = (recId) => (recId ? `/appraisals/${recId}${qs ? `?${qs}` : ""}` : null);
  return {
    index,
    total: ids.length,
    prevHref: index > 0 ? href(ids[index - 1]) : null,
    nextHref: index >= 0 ? href(ids[index + 1]) : null,
    listHref: `/appraisals${qs ? `?${qs}` : ""}`,
  };
}

export default async function AppraisalDetailPage({ params, searchParams }) {
  const { id } = await params;
  const { q = "", state = "" } = await searchParams;
  // Hanya penilaian dengan atasan_id = user login; selain itu 404.
  const [record, pager] = await Promise.all([loadAppraisal(id), buildPager(id, { q, state })]);
  if (!record) notFound();

  // key: form di-reset dengan data terbaru setiap kali record tersimpan
  return <AppraisalForm key={`${record.id}-${record.write_date}`} record={record} pager={pager} />;
}
