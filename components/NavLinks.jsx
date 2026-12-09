"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/appraisals", label: "Penilaian Karyawan" },
  { href: "/contracts", label: "Kontrak" },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1">
      {LINKS.map((link) => {
        const active = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded px-3 py-1.5 text-sm ${active ? "bg-white/20 font-medium" : "text-white/85 hover:bg-white/10"}`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
