import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import ThemeToggle from "../theme-toggle/ThemeToggle";
import "./Navbar.css";

type NavItem = {
  name: string;
  path: string;
  type: "anchor" | "route";
};

const primaryNav: NavItem[] = [
  { name: "Home", path: "#about", type: "anchor" },
  { name: "Projects", path: "#projects", type: "anchor" },
  { name: "Certifications", path: "#certifications", type: "anchor" },
  { name: "Experience", path: "#experience", type: "anchor" },
  { name: "Contact", path: "#contact", type: "anchor" },
];

const othersNav: NavItem[] = [
  { name: "Community Moments", path: "#community-moments", type: "anchor" },
  { name: "Education", path: "#education", type: "anchor" },
  { name: "Gallery", path: "/gallery", type: "route" },
];

const Navbar = () => {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [othersOpenDesktop, setOthersOpenDesktop] = useState(false);
  const [othersOpenMobile, setOthersOpenMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [bannerText, setBannerText] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
        setBannerText(null);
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

  const closeMobile = () => {
    setMobileOpen(false);
    setOthersOpenMobile(false);
    hamburgerRef.current?.focus();
  };

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    name: string,
    path: string
  ) => {
    e.preventDefault();
    closeMobile();

    if (path === "#home" || path === "#about") {
      const aboutEl = document.querySelector("#about");
      if (aboutEl) {
        aboutEl.scrollIntoView({ behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      const el = document.querySelector(path);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }

    setBannerText(`You are at the ${name} page`);
    setTimeout(() => {
      setBannerText(null);
    }, 5000);
  };

  const handleRouteClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    name: string,
    path: string
  ) => {
    e.preventDefault();
    closeMobile();
    setOthersOpenDesktop(false);
    setBannerText(`You are at the ${name} page`);
    setTimeout(() => {
      setBannerText(null);
    }, 5000);
    navigate(path);
  };

  return (
    <>
      <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
        <div className="navbar-inner">
          <a
            href="#about"
            className="navbar-brand"
            onClick={(e) => handleAnchorClick(e, "Home", "#about")}
          >
            <span className="navbar-brand-emmanuel">EmmanuelGuru</span>
            <span className="navbar-brand-portfolio">Portfolio</span>
          </a>

          <nav className="navbar-nav">
            {primaryNav.map((item) => (
              <a
                key={item.path}
                href={item.path}
                className="navbar-link"
                onClick={(e) => handleAnchorClick(e, item.name, item.path)}
              >
                {item.name}
              </a>
            ))}

            <div className="navbar-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className={`navbar-link navbar-dropdown-toggle ${
                  othersOpenDesktop ? "navbar-link-active" : ""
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
                  {othersNav.map((item) =>
                    item.type === "route" ? (
                      <Link
                        key={item.path}
                        to={item.path}
                        className="navbar-dropdown-item"
                        onClick={(e) => handleRouteClick(e, item.name, item.path)}
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <a
                        key={item.path}
                        href={item.path}
                        className="navbar-dropdown-item"
                        onClick={(e) => handleAnchorClick(e, item.name, item.path)}
                      >
                        {item.name}
                      </a>
                    )
                  )}
                </div>
              )}
            </div>
          </nav>

          <div className="navbar-actions">
            <ThemeToggle />
            <button
              type="button"
              ref={hamburgerRef}
              className="navbar-hamburger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      {bannerText && (
        <div className="navbar-banner" role="status" aria-live="polite">
          <div className="navbar-banner-icon">i</div>
          <span className="navbar-banner-text">{bannerText}</span>
          <button
            className="navbar-banner-btn"
            onClick={() => setBannerText(null)}
          >
            Okay
          </button>
          <span className="navbar-banner-progress" />
        </div>
      )}

      {mobileOpen && <div className="navbar-backdrop" onClick={closeMobile} />}

      <aside
        className={`navbar-mobile ${mobileOpen ? "navbar-mobile-open" : ""}`}
        aria-hidden={!mobileOpen}
      >
        <div className="navbar-mobile-head">
          <a
            href="#about"
            className="navbar-brand"
            onClick={(e) => handleAnchorClick(e, "Home", "#about")}
          >
            <span className="navbar-brand-emmanuel">EmmanuelGuru</span>
            <span className="navbar-brand-portfolio">Portfolio</span>
          </a>
          <div className="navbar-mobile-head-actions">
            <ThemeToggle />
            <button
              type="button"
              className="navbar-close"
              onClick={closeMobile}
              aria-label="Close menu"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <nav className="navbar-mobile-nav">
          {primaryNav.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => handleAnchorClick(e, item.name, item.path)}
              className="navbar-mobile-link"
            >
              {item.name}
            </a>
          ))}

          <button
            type="button"
            className="navbar-mobile-link navbar-mobile-group-toggle"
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
              {othersNav.map((item) =>
                item.type === "route" ? (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleRouteClick(e, item.name, item.path)}
                    className="navbar-mobile-sublink"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => handleAnchorClick(e, item.name, item.path)}
                    className="navbar-mobile-sublink"
                  >
                    {item.name}
                  </a>
                )
              )}
            </div>
          )}
        </nav>
      </aside>
    </>
  );
};

export default Navbar;