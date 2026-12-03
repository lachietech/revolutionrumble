export const PORTAL_ADMIN_URL =
  "https://nielseninnovations.com/clientportal/website-admin?site=revolution-rumble";

export const adminRedirectPaths = [
  "/admin",
  "/admin/login",
  "/admin/tournaments",
  "/admin/registrations",
  "/admin/results",
  "/admin/email-templates",
  "/admin-login.html",
  "/admin-tournaments.html",
  "/admin-registrations.html",
  "/admin-results.html",
  "/admin/admin-email-templates.html",
];

export function revolutionApiBase(env = {}) {
  const base = (
    env.VITE_REVOLUTION_API_URL ||
    env.VITE_API_URL ||
    "https://personal-website-53mf.onrender.com/revolution-rumble/api"
  )
    .trim()
    .replace(/\/+$/, "");
  return base.endsWith("/api") ? base : base + "/api";
}
