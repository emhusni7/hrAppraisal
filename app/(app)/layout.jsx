import { requireUser } from "@/lib/auth";
import Navbar from "@/components/Navbar";

// Semua halaman di dalam grup (app) wajib login.
export default async function AppLayout({ children }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <main className="mx-auto max-w-7xl px-4 py-4">{children}</main>
    </div>
  );
}
