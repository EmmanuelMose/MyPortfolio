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
  { name: "Community Moments", path: "#community-moments" },
  { name: "Education", path: "#education" },
  { name: "Contact", path: "#contact" },
];

const initialOf = (text: string) => (text?.[0] || "?").toUpperCase();
const imageFor = (s: any) => s.platformIconCloudinaryUrl || s.platformIconUrl || "";

const Footer = () => {
  const [data, setData] = useState<AboutData | null>(null);
  const [showTop, setShowTop] = useState(false);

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
    const onScroll = () => setShowTop(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (path: string) => {
    if (path === "#about" || path === "#home") {
      const el = document.querySelector("#about");
      if (el) el.scrollIntoView({ behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.querySelector(path);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    scrollTo(path);
  };

  const profile = data?.profile;
  const socialLinks = data?.socialLinks || [];
  const fullName = profile?.fullName || "Emmanuel Guru";
  const year = new Date().getFullYear();

  return (
    <footer className="footer" id="footer">
      <div className="footer-glow" />

      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-col footer-brand-col">
            <a
              href="#about"
              className="footer-brand"
              onClick={(e) => handleLink(e, "#about")}
            >
              <span className="footer-brand-mark">{initialOf(fullName)}</span>
              <span className="footer-brand-name">{fullName}</span>
            </a>
            <p className="footer-tagline">
              {profile?.bio
                ? profile.bio.length > 130
                  ? `${profile.bio.slice(0, 130).trim()}...`
                  : profile.bio
                : "Building thoughtful, reliable products and sharing my journey along the way."}
            </p>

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
          </div>

          <div className="footer-col">
            <h3 className="footer-heading">Quick Links</h3>
            <ul className="footer-links">
              {quickLinks.slice(0, 4).map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    className="footer-link"
                    onClick={(e) => handleLink(e, link.path)}
                  >
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h3 className="footer-heading">Explore</h3>
            <ul className="footer-links">
              {quickLinks.slice(4).map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    className="footer-link"
                    onClick={(e) => handleLink(e, link.path)}
                  >
                    {link.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h3 className="footer-heading">Get In Touch</h3>
            <ul className="footer-contact-list">
              <li className="footer-contact-item">
                <span className="footer-contact-icon">
                  <Mail size={15} />
                </span>
                <a
                  href="mailto:hello@emmanuelguru.dev"
                  className="footer-contact-link"
                >
                  hello@emmanuelguru.dev
                </a>
              </li>
              <li className="footer-contact-item">
                <span className="footer-contact-icon">
                  <Phone size={15} />
                </span>
                <a href="tel:+254700000000" className="footer-contact-link">
                  +254 700 000 000
                </a>
              </li>
              <li className="footer-contact-item">
                <span className="footer-contact-icon">
                  <MapPin size={15} />
                </span>
                <span className="footer-contact-text">Nairobi, Kenya</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-divider" />

        <div className="footer-bottom">
          <p className="footer-copy">
            © {year} <span className="footer-copy-accent">{fullName}</span>. All rights
            reserved.
          </p>
          <p className="footer-built">
            Designed &amp; built with <span className="footer-heart">♥</span> by{" "}
            <span className="footer-copy-accent">{fullName}</span>
          </p>
        </div>
      </div>

      {showTop && (
        <button
          type="button"
          className="footer-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          title="Back to top"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </footer>
  );
};

export default Footer;