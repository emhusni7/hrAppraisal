import { stateLabel } from "@/lib/appraisal";

// widget="badge" decoration-muted / info / success
const TONES = {
  new: "bg-gray-100 text-gray-700 ring-gray-300",
  submitted: "bg-sky-50 text-sky-700 ring-sky-200",
  done: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export default function StatusBadge({ state }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[state] ?? TONES.new}`}
    >
      {stateLabel(state)}
    </span>
  );
}

const CLASS_TONES = {
  muted: "bg-gray-100 text-gray-600",
  success: "bg-emerald-100 text-emerald-800",
  info: "bg-sky-100 text-sky-800",
  danger: "bg-red-100 text-red-700",
};

export function ClassBadge({ label, tone }) {
  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${CLASS_TONES[tone] ?? CLASS_TONES.muted}`}>
      {label}
    </span>
  );
}
