import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import "./Navbar.css";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elementName: string]: any;
    }
  }
}

type NavItem = {
  name: string;
  path: string;
};

const primaryNav: NavItem[] = [
  { name: "Home", path: "/" },
  { name: "About", path: "/about" },
  { name: "Projects", path: "/projects" },
  { name: "Certifications", path: "/certifications" },
  { name: "Experience", path: "/experience" },
  { name: "Technologies", path: "/technologies" },
  { name: "Contact", path: "/contact" },
];

const othersNav: NavItem[] = [
  { name: "Gallery", path: "/gallery" },
  { name: "Resume", path: "/resume" },
  { name: "Education", path: "/education" },
  { name: "Community Moments", path: "/community-moments" },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [othersOpenDesktop, setOthersOpenDesktop] = useState(false);
  const [othersOpenMobile, setOthersOpenMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const location = useLocation();
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOthersOpenDesktop(false);
    setOthersOpenMobile(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setOthersOpenDesktop(false);
        setOthersOpenMobile(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOthersOpenDesktop(false);
      }
    };
    if (othersOpenDesktop) {
      document.addEventListener("mousedown", onClickOutside);
    }
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [othersOpenDesktop]);

  const isOthersActive = useMemo(
    () => othersNav.some((item) => item.path === location.pathname),
    [location.pathname]
  );

  const closeMobile = () => {
    setMobileOpen(false);
    setOthersOpenMobile(false);
    hamburgerRef.current?.focus();
  };

  return (
    <>
      <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
        <div className="navbar-inner">
          <Link to="/" className="navbar-brand" onClick={closeMobile}>
            <span className="navbar-logo">E</span>
            <div className="navbar-brand-text">
              <span className="navbar-brand-name">Emmanuel Guru</span>
              <span className="navbar-brand-tag">Full-Stack Developer</span>
            </div>
          </Link>

          <nav className="navbar-nav">
            {primaryNav.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `navbar-link ${isActive ? "navbar-link-active" : ""}`
                }
              >
                {item.name}
              </NavLink>
            ))}

            <div className="navbar-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className={`navbar-link navbar-dropdown-toggle ${
                  isOthersActive || othersOpenDesktop ? "navbar-link-active" : ""
                }`}
                onClick={() => setOthersOpenDesktop((v) => !v)}
                aria-expanded={othersOpenDesktop}
                aria-haspopup="true"
              >
                Others
                <span
                  className={`navbar-caret ${
                    othersOpenDesktop ? "navbar-caret-open" : ""
                  }`}
                >
                  ▾
                </span>
              </button>

              {othersOpenDesktop && (
                <div className="navbar-dropdown-menu">
                  {othersNav.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }: { isActive: boolean }) =>
                        `navbar-dropdown-item ${
                          isActive ? "navbar-dropdown-item-active" : ""
                        }`
                      }
                    >
                      {item.name}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="navbar-actions">
            <Link to="/contact" className="navbar-cta">
              Contact Me
            </Link>

            <button
              type="button"
              ref={hamburgerRef}
              className="navbar-hamburger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={22} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && <div className="navbar-backdrop" onClick={closeMobile} />}

      <aside
        className={`navbar-mobile ${mobileOpen ? "navbar-mobile-open" : ""}`}
        aria-hidden={!mobileOpen}
      >
        <div className="navbar-mobile-head">
          <Link to="/" className="navbar-brand" onClick={closeMobile}>
            <span className="navbar-logo">E</span>
            <div className="navbar-brand-text">
              <span className="navbar-brand-name">Emmanuel Guru</span>
              <span className="navbar-brand-tag">Full-Stack Developer</span>
            </div>
          </Link>
          <button
            type="button"
            className="navbar-close"
            onClick={closeMobile}
            aria-label="Close menu"
          >
            <X size={22} strokeWidth={2.5} />
          </button>
        </div>

        <nav className="navbar-mobile-nav">
          {primaryNav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={closeMobile}
              className={({ isActive }) =>
                `navbar-mobile-link ${
                  isActive ? "navbar-mobile-link-active" : ""
                }`
              }
            >
              {item.name}
            </NavLink>
          ))}

          <button
            type="button"
            className={`navbar-mobile-link navbar-mobile-group-toggle ${
              isOthersActive ? "navbar-mobile-link-active" : ""
            }`}
            onClick={() => setOthersOpenMobile((v) => !v)}
            aria-expanded={othersOpenMobile}
          >
            <span>Others</span>
            <span
              className={`navbar-caret ${
                othersOpenMobile ? "navbar-caret-open" : ""
              }`}
            >
              ▾
            </span>
          </button>

          {othersOpenMobile && (
            <div className="navbar-mobile-subnav">
              {othersNav.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `navbar-mobile-sublink ${
                      isActive ? "navbar-mobile-sublink-active" : ""
                    }`
                  }
                >
                  {item.name}
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        <div className="navbar-mobile-footer">
          <Link
            to="/contact"
            className="navbar-cta navbar-cta-full"
            onClick={closeMobile}
          >
            Contact Me
          </Link>
        </div>
      </aside>
    </>
  );
};

export default Navbar;