import { useEffect, useState } from "react";
import {
  fetchCertifications,
  type Certification,
} from "../../Features/certifications/certifications";
import {
  fetchResume,
  getResumeViewUrl,
  type ResumeRecord,
} from "../../Features/resume/resume";
import { Award, Maximize2, X, ExternalLink } from "lucide-react";
import DownloadRequestModal from "../download-request-modal/DownloadRequestModal";
import "./Certifications.css";

const INITIAL_VISIBLE = 3;

const Certifications = () => {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [previewCert, setPreviewCert] = useState<Certification | null>(null);
  const [expandedDesc, setExpandedDesc] = useState<Set<number>>(new Set());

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

  useEffect(() => {
    const loadResume = async () => {
      try {
        const data = await fetchResume();
        setResume(data);
      } finally {
        setResumeLoading(false);
      }
    };

    loadResume();
  }, []);

  useEffect(() => {
    if (!previewCert) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewCert(null);
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [previewCert]);

  const hasResumeFile = !!(resume?.fileCloudinaryUrl || resume?.fileUrl);

  const handleViewResume = () => {
    const url = getResumeViewUrl();
    const hash = "#toolbar=0&navpanes=0&scrollbar=0";
    window.open(`${url}${hash}`, "_blank", "noopener,noreferrer");
  };

  const isPdfUrl = (url: string) => /\.pdf(\?.*)?$/i.test(url);

  const toggleDesc = (id: number) => {
    setExpandedDesc((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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

  const visibleCerts = showAll
    ? certifications
    : certifications.slice(0, INITIAL_VISIBLE);
  const hasMore = certifications.length > INITIAL_VISIBLE;

  return (
    <>
      <section className="certs-section" id="certifications">
        <div className="certs-header">
          <h2>Certifications</h2>
          <p>Professional credentials and continuous learning milestones.</p>
        </div>

        {!resumeLoading && hasResumeFile && (
          <div className="certs-resume">
            <p className="certs-resume-text">
              Here are my professional credentials and continuous learning milestones — you can
              get the same information about my works on my resume,{" "}
              <button
                type="button"
                className="certs-resume-inline-btn"
                onClick={() => setResumeModalOpen(true)}
              >
                Download Resume
              </button>{" "}
              or{" "}
              <button
                type="button"
                className="certs-resume-inline-btn"
                onClick={handleViewResume}
              >
                View Resume
              </button>{" "}
              right in your browser.
            </p>
          </div>
        )}

        {certifications.length === 0 ? (
          <div className="certs-empty">No certifications added yet.</div>
        ) : (
          <>
            <div className="certs-grid">
              {visibleCerts.map((cert, index) => {
                const image = cert.imageCloudinaryUrl || cert.imageUrl || "";
                const desc = cert.description || "";
                const isLong = desc.length > 120;
                const isExpanded = expandedDesc.has(cert.id);

                return (
                  <div
                    className="cert-card"
                    key={cert.id}
                    style={{ animationDelay: `${index * 0.08}s` }}
                  >
                    <div className="cert-image-wrap">
                      {image ? (
                        <>
                          <img src={image} alt={cert.title} className="cert-image" />
                          <button
                            type="button"
                            className="cert-expand-btn"
                            onClick={() => setPreviewCert(cert)}
                            aria-label={`Expand ${cert.title}`}
                            title="Expand certificate"
                          >
                            <Maximize2 size={16} />
                          </button>
                        </>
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

                      {desc && (
                        <>
                          <p
                            className={`cert-desc ${
                              isLong && !isExpanded ? "cert-desc-clamped" : ""
                            }`}
                          >
                            {desc}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              className="cert-desc-toggle"
                              onClick={() => toggleDesc(cert.id)}
                            >
                              {isExpanded ? "Show Less" : "Read More"}
                            </button>
                          )}
                        </>
                      )}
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
          </>
        )}
      </section>

      <DownloadRequestModal
        open={resumeModalOpen}
        onClose={() => setResumeModalOpen(false)}
        requestType="RESUME"
      />

      {previewCert && (
        <div
          className="cert-lightbox-overlay"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="cert-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cert-lightbox-header">
              <div className="cert-lightbox-meta">
                <span className="cert-lightbox-issuer">{previewCert.issuer}</span>
                <h3 className="cert-lightbox-title">{previewCert.title}</h3>
              </div>
              <div className="cert-lightbox-actions">
                <a
                  href={previewCert.imageCloudinaryUrl || previewCert.imageUrl || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cert-lightbox-open"
                  title="Open in new tab"
                >
                  <ExternalLink size={15} />
                </a>
                <button
                  type="button"
                  className="cert-lightbox-close"
                  onClick={() => setPreviewCert(null)}
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="cert-lightbox-body">
              {(previewCert.imageCloudinaryUrl || previewCert.imageUrl || "") &&
              isPdfUrl(previewCert.imageCloudinaryUrl || previewCert.imageUrl || "") ? (
                <iframe
                  src={previewCert.imageCloudinaryUrl || previewCert.imageUrl || ""}
                  title={previewCert.title}
                  className="cert-lightbox-pdf"
                />
              ) : (
                <img
                  src={previewCert.imageCloudinaryUrl || previewCert.imageUrl || ""}
                  alt={previewCert.title}
                  className="cert-lightbox-img"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Certifications;