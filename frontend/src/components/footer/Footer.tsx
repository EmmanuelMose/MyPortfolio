import { useEffect, useState } from "react";
import { ArrowUp, Mail, Phone, MapPin } from "lucide-react";
import {
  fetchAboutData,
  type AboutData,
} from "../../Features/about/about";
import "./Footer.css";

const quickLinks = [
  { name: "Home", path: "#about" },
  { name: "Projects", path: "#projects" },
  { name: "Certifications", path: "#certifications" },
  { name: "Experience", path: "#experience" },
];

const exploreLinks = [
  { name: "Community Moments", path: "#community-moments" },
  { name: "Education", path: "#education" },
  { name: "Contact", path: "#contact" },
];

const initialOf = (text: string) => (text?.[0] || "?").toUpperCase();
const imageFor = (s: any) => s.platformIconCloudinaryUrl || s.platformIconUrl || "";

const Footer = () => {
  const [data, setData] = useState<AboutData | null>(null);
  const [atBottom, setAtBottom] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const result = await fetchAboutData();
        setData(result);
      } catch {
        setData(null);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const checkBottom = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const viewport = window.innerHeight;
      const fullHeight = doc.scrollHeight;
      setAtBottom(scrollTop + viewport >= fullHeight - 40);
    };

    checkBottom();
    window.addEventListener("scroll", checkBottom, { passive: true });
    window.addEventListener("resize", checkBottom);
    return () => {
      window.removeEventListener("scroll", checkBottom);
      window.removeEventListener("resize", checkBottom);
    };
  }, []);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    if (path === "#about" || path === "#home") {
      const el = document.querySelector("#about");
      if (el) el.scrollIntoView({ behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.querySelector(path);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const profile = data?.profile;
  const socialLinks = data?.socialLinks || [];
  const fullName = profile?.fullName || "Emmanuel Guru";
  const year = new Date().getFullYear();

  return (
    <footer className={`footer ${atBottom ? "footer-grey" : "footer-black"}`} id="footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-brand-col">
            <a
              href="#about"
              className="footer-brand"
              onClick={(e) => handleLink(e, "#about")}
            >
              <span className="footer-brand-mark">{initialOf(fullName)}</span>
              <span className="footer-brand-name">{fullName}</span>
            </a>

            {socialLinks.length > 0 && (
              <div className="footer-socials">
                {socialLinks.map((s) => {
                  const icon = imageFor(s);
                  return (
                    <a
                      key={s.id}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={s.platformName}
                      className="footer-social"
                    >
                      {icon ? (
                        <img
                          src={icon}
                          alt={s.platformName}
                          className="footer-social-icon"
                        />
                      ) : (
                        <span>{initialOf(s.platformName)}</span>
                      )}
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div className="footer-group">
            <span className="footer-group-label">Quick Links</span>
            <div className="footer-links">
              {quickLinks.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  className="footer-link"
                  onClick={(e) => handleLink(e, link.path)}
                >
                  {link.name}
                </a>
              ))}
            </div>
          </div>

          <div className="footer-group">
            <span className="footer-group-label">Explore</span>
            <div className="footer-links">
              {exploreLinks.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  className="footer-link"
                  onClick={(e) => handleLink(e, link.path)}
                >
                  {link.name}
                </a>
              ))}
            </div>
          </div>

          <div className="footer-group">
            <span className="footer-group-label">Contact</span>
            <div className="footer-contact-inline">
              <a
                href="#contact"
                className="footer-contact-item"
                onClick={(e) => handleLink(e, "#contact")}
              >
                <Mail size={13} />
                <span>Email</span>
              </a>
              <a
                href="#contact"
                className="footer-contact-item"
                onClick={(e) => handleLink(e, "#contact")}
              >
                <Phone size={13} />
                <span>Phone</span>
              </a>
              <a
                href="#contact"
                className="footer-contact-item"
                onClick={(e) => handleLink(e, "#contact")}
              >
                <MapPin size={13} />
                <span>Nairobi, Kenya</span>
              </a>
            </div>
          </div>
        </div>

        <div className="footer-divider" />

        <div className="footer-bottom">
          <span className="footer-copy">
            © {year} <span className="footer-accent">{fullName}</span>. All rights reserved.
          </span>
          <span className="footer-location">
            <MapPin size={11} />
            Nairobi, Kenya
          </span>
          <span className="footer-built">
            Built with <span className="footer-heart">♥</span> by{" "}
            <span className="footer-accent">{fullName}</span>
          </span>
        </div>
      </div>

      <button
        type="button"
        className="footer-top-btn"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Back to top"
        title="Back to top"
      >
        <ArrowUp size={15} />
      </button>
    </footer>
  );
};

export default Footer;