import { listContracts } from "@/lib/db";
import { defaultLines } from "@/lib/appraisal";
import { todayISO } from "@/lib/format";
import AppraisalForm from "@/components/AppraisalForm";

export const metadata = { title: "Penilaian Baru" };

export default async function NewAppraisalPage({ searchParams }) {
  const { contract_id } = await searchParams;
  const contracts = await listContracts();

  const record = {
    id: null,
    name: "/",
    state: "new",
    contract_id: contract_id ?? "",
    date_submit: todayISO(),
    lines: defaultLines(),
    messages: [],
  };

  return <AppraisalForm record={record} contracts={contracts} />;
}
