import { useEffect, useState } from "react";
import { fetchCertifications, type Certification } from "../../Features/certifications/certifications";
import { ExternalLink, Award } from "lucide-react";
import "./Certifications.css";

const INITIAL_VISIBLE = 3;

const Certifications = () => {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchCertifications();
        setCertifications(data);
      } catch (error) {
        console.error("Failed to load certifications", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) {
    return (
      <section className="certs-section" id="certifications">
        <div className="certs-header">
          <h2>Certifications</h2>
        </div>
        <div className="certs-loading">Loading certifications...</div>
      </section>
    );
  }

  if (certifications.length === 0) {
    return (
      <section className="certs-section" id="certifications">
        <div className="certs-header">
          <h2>Certifications</h2>
          <p>Professional credentials and continuous learning milestones.</p>
        </div>
        <div className="certs-empty">No certifications added yet.</div>
      </section>
    );
  }

  const visibleCerts = showAll ? certifications : certifications.slice(0, INITIAL_VISIBLE);
  const hasMore = certifications.length > INITIAL_VISIBLE;

  return (
    <section className="certs-section" id="certifications">
      <div className="certs-header">
        <h2>Certifications</h2>
        <p>Professional credentials and continuous learning milestones.</p>
      </div>

      <div className="certs-grid">
        {visibleCerts.map((cert) => {
          const image = cert.imageCloudinaryUrl || cert.imageUrl || "";
          const link = cert.imageCloudinaryUrl || cert.imageUrl || "";

          return (
            <div className="cert-card" key={cert.id}>
              <div className="cert-image-wrap">
                {image ? (
                  <img
                    src={image}
                    alt={cert.title}
                    className="cert-image"
                  />
                ) : (
                  <div className="cert-image-fallback">
                    <Award size={40} />
                  </div>
                )}
              </div>

              <div className="cert-content">
                <div className="cert-issuer-row">
                  <span className="cert-issuer">{cert.issuer}</span>
                </div>

                <h3 className="cert-title">{cert.title}</h3>

                {cert.description && (
                  <p className="cert-desc">{cert.description}</p>
                )}

                <div className="cert-links">
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cert-link-btn"
                    >
                      <ExternalLink size={14} />
                      View Certificate
                    </a>
                  ) : (
                    <span className="cert-no-link">Certificate Image Unavailable</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="certs-more-wrap">
          <button
            className="certs-more-btn"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? "Show Less"
              : `Show More (${certifications.length - INITIAL_VISIBLE})`}
          </button>
        </div>
      )}
    </section>
  );
};

export default Certifications;