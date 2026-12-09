import { logoutAction } from "@/app/actions";
import { DB_DRIVER } from "@/lib/db";
import NavLinks from "./NavLinks";

export default function Navbar({ user }) {
  const initials = user.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="bg-brand-600 text-white shadow">
      <div className="mx-auto flex h-12 max-w-7xl items-center gap-6 px-4">
        <span className="font-semibold tracking-wide">Penilaian Karyawan</span>
        <NavLinks />
        <span
          className="hidden rounded bg-white/15 px-2 py-0.5 text-[11px] uppercase tracking-wide text-white/80 md:inline"
          title="Penyimpanan data aktif (DB_DRIVER)"
        >
          {DB_DRIVER === "firestore" ? "Firestore" : "JSON lokal"}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-sm font-medium">{user.name}</div>
            <div className="text-xs text-white/70">{user.role}</div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
            {initials}
          </div>
          <form action={logoutAction}>
            <button type="submit" className="rounded px-2 py-1 text-sm text-white/90 hover:bg-white/10">
              Keluar
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
