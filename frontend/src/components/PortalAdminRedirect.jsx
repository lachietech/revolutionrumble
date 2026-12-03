import { useEffect } from "react";
import { PORTAL_ADMIN_URL } from "../config/services.js";

export function PortalAdminRedirect() {
  useEffect(() => {
    window.location.replace(PORTAL_ADMIN_URL);
  }, []);
  return (
    <p>
      Website administration has moved to the{" "}
      <a href={PORTAL_ADMIN_URL}>Nielsen Innovations client portal</a>.
    </p>
  );
}
