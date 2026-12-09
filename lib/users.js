// User statis SEMENTARA untuk login.
// Nanti diganti dengan autentikasi ke Odoo (res.users) atau database sungguhan.
// Jangan dipakai di production: password disimpan sebagai teks biasa.
export const STATIC_USERS = [
  { id: 1, login: "admin", password: "admin123", name: "Administrator", role: "HR Manager" },
  { id: 2, login: "hr", password: "hr123", name: "Staff HR", role: "HR Officer" },
  { id: 3, login: "manager", password: "manager123", name: "Kepala Bagian", role: "Manager" },
];

export function findUserById(id) {
  const user = STATIC_USERS.find((u) => u.id === id);
  return user ? publicUser(user) : null;
}

export function checkCredentials(login, password) {
  const user = STATIC_USERS.find(
    (u) => u.login === String(login || "").trim().toLowerCase() && u.password === password,
  );
  return user ? publicUser(user) : null;
}

function publicUser({ password, ...rest }) {
  return rest;
}
