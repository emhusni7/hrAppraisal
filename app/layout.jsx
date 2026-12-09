import "./globals.css";

export const metadata = {
  title: "Penilaian Karyawan Kontrak",
  description: "Web app penilaian karyawan kontrak (hr.contract.appraisal)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
