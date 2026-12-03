import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { PORTAL_ADMIN_URL } from "../config/services.js";
import { trackNavigation } from "../analytics.js";

import { Icon } from "../components/index.js";

import { navigationLinks as links } from "../config/navigation.js";
import { applyMetadata, pageMetadata } from "../config/seo.js";

export function SiteLayout() {
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    void trackNavigation({
      pathname: location.pathname,
      search: location.search,
    });
  }, [location.pathname, location.search]);
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
    applyMetadata(document, pageMetadata(location.pathname));
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [location.pathname]);
  return (
    <div
      className={`site-shell ${location.pathname === "/" ? "home-shell" : ""}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Revolution Rumble home">
            <img
              src="/static/images/rumble-logo-small.webp"
              alt=""
              width="160"
              height="118"
            />
            <span>
              REVOLUTION
              <strong>
                RUMBLE<span> TOUR</span>
              </strong>
            </span>
          </Link>
          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/"}>
                {label}
              </NavLink>
            ))}
          </nav>
          <Link className="hub-link" to="/bowler-hub">
            <Icon name="user" />
            <span>Bowler Hub</span>
          </Link>
          <Link className="button header-cta" to="/enter">
            Enter an event <Icon />
          </Link>
          <button
            className="icon-button menu-button"
            onClick={() => setMenu((open) => !open)}
            aria-expanded={menu}
            aria-controls="mobile-menu"
            aria-label={menu ? "Close menu" : "Open menu"}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
        </div>
        {menu && (
          <nav
            id="mobile-menu"
            className="mobile-nav"
            aria-label="Mobile navigation"
            onKeyDown={(event) => {
              if (event.key === "Escape") setMenu(false);
            }}
          >
            {[
              ...links,
              ["/enter", "Enter an event"],
              ["/bowler-hub", "Bowler Hub"],
            ].map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                onClick={() => setMenu(false)}
              >
                {label}
                <Icon />
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main
        id="main-content"
        className={`container main-content ${location.pathname === "/" ? "home-page" : ""}`}
        tabIndex="-1"
      >
        <Outlet />
      </main>
      <footer className="site-footer">
        {location.pathname !== "/" && (
          <div className="container footer-top">
            <div>
              <Link className="footer-brand" to="/">
                REVOLUTION RUMBLE<span> BOWL BOLD. MAKE NOISE.</span>
              </Link>
              <p>Good people. Great bowling. One unforgettable tour.</p>
            </div>
            <nav aria-label="Footer navigation">
              <Link to="/events">Events</Link>
              <Link to="/squads">Squads</Link>
              <Link to="/bowler-hub">Bowler Hub</Link>
              <a href={PORTAL_ADMIN_URL}>Website management</a>
            </nav>
          </div>
        )}
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Revolution Rumble Tour</span>
          <span>Powered by Revolution Bowling Supplies</span>
        </div>
      </footer>
    </div>
  );
}
