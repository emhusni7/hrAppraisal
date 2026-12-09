import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Login - Penilaian Karyawan" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/appraisals");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-600 to-brand-700 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-xl font-bold text-brand-600">
            PK
          </div>
          <h1 className="text-xl font-semibold text-gray-900">Penilaian Karyawan</h1>
          <p className="text-sm text-gray-500">Masuk untuk melanjutkan</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
