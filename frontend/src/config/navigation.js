export const navigationLinks = [
  ["/", "Home"],
  ["/events", "Events"],
  ["/squads", "Squads"],
  ["/results", "Results"],
  ["/player-stats", "Player stats"],
];

export const pageTitles = {
  ...Object.fromEntries(navigationLinks),
  "/register": "Registration",
  "/enter": "Event sign in",
  "/bowler-hub": "Bowler Hub",
  "/admin/login": "Admin login",
  "/account/create": "Create account",
  "/account/recover": "Account recovery",
  "/account/setup": "Account setup",
  "/account/reset": "Password reset",
  "/account/security": "Account security",
  "/admin/tournaments": "Admin tournaments",
  "/admin/registrations": "Admin registrations",
  "/admin/results": "Admin scoring",
  "/admin/email-templates": "Admin emails",
};

export function pageTitle(pathname) {
  if (/^\/events\/[^/]+\/?$/.test(pathname)) return "Tournament";
  return pageTitles[pathname] || "Page not found";
}
