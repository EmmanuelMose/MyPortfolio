import { useEffect, useState } from "react";
import {
  fetchEducation,
  type EducationItem,
} from "../../Features/education/education";
import {
  fetchResume,
  getResumeViewUrl,
  type ResumeRecord,
} from "../../Features/resume/resume";
import { GraduationCap, Maximize2, X, ExternalLink } from "lucide-react";
import DownloadRequestModal from "../download-request-modal/DownloadRequestModal";
import "./Education.css";

const INITIAL_VISIBLE = 3;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const formatDate = (raw?: string | null): string => {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^\d{4}$/.test(trimmed)) return trimmed;
  const match = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (match) {
    const year = match[1];
    const month = parseInt(match[2], 10);
    if (month >= 1 && month <= 12) {
      return `${MONTHS[month - 1]} ${year}`;
    }
  }
  return trimmed;
};

const formatPeriod = (start?: string | null, end?: string | null) => {
  const s = formatDate(start);
  const e = formatDate(end);
  if (!s && !e) return "";
  if (s && !e) return `${s} — Present`;
  if (!s && e) return `Until ${e}`;
  return `${s} — ${e}`;
};

const Education = () => {
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [previewEdu, setPreviewEdu] = useState<EducationItem | null>(null);
  const [expandedDesc, setExpandedDesc] = useState<Set<number>>(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchEducation();
        setEducation(data);
      } catch (error) {
        console.error("Failed to load education", error);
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
    if (!previewEdu) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewEdu(null);
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [previewEdu]);

  const hasResumeFile = !!(resume?.fileCloudinaryUrl || resume?.fileUrl);

  const handleViewResume = () => {
    const url = getResumeViewUrl();
    const hash = "#toolbar=0&navpanes=0&scrollbar=0";
    window.open(`${url}${hash}`, "_blank", "noopener,noreferrer");
  };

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
      <section className="edu-section" id="education">
        <div className="edu-header">
          <h2>Education</h2>
        </div>
        <div className="edu-loading">Loading education...</div>
      </section>
    );
  }

  const visibleEducation = showAll
    ? education
    : education.slice(0, INITIAL_VISIBLE);
  const hasMore = education.length > INITIAL_VISIBLE;

  return (
    <>
      <section className="edu-section" id="education">
        <div className="edu-header">
          <h2>Education</h2>
          <p>Academic background, degrees, and continuous learning.</p>
        </div>

        {!resumeLoading && hasResumeFile && (
          <div className="edu-resume">
            <p className="edu-resume-text">
              Here is my academic background, degrees, and continuous learning — you can get
              the same information about my works on my resume,{" "}
              <button
                type="button"
                className="edu-resume-inline-btn"
                onClick={() => setResumeModalOpen(true)}
              >
                Download Resume
              </button>{" "}
              or{" "}
              <button
                type="button"
                className="edu-resume-inline-btn"
                onClick={handleViewResume}
              >
                View Resume
              </button>{" "}
              right in your browser.
            </p>
          </div>
        )}

        {education.length === 0 ? (
          <div className="edu-empty">No education records added yet.</div>
        ) : (
          <>
            <div className="edu-timeline">
              {visibleEducation.map((edu, index) => {
                const period = formatPeriod(edu.startDate, edu.endDate);
                const image = edu.imageCloudinaryUrl || edu.imageUrl || "";
                const desc = edu.description || "";
                const isLong = desc.length > 120;
                const isExpanded = expandedDesc.has(edu.id);

                return (
                  <div
                    className="edu-item"
                    key={edu.id}
                    style={{ animationDelay: `${index * 0.08}s` }}
                  >
                    <div className="edu-marker">
                      <div className="edu-dot" />
                    </div>

                    <div className="edu-card">
                      <div className="edu-card-head">
                        <div className="edu-icon-wrap">
                          <GraduationCap size={14} />
                        </div>

                        <div className="edu-title-block">
                          <h3 className="edu-degree">{edu.degreeOrCourse}</h3>
                          <span className="edu-institution">{edu.institutionName}</span>
                        </div>

                        {image && (
                          <div className="edu-image-wrap">
                            <img
                              src={image}
                              alt={edu.institutionName}
                              className="edu-image"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                            <button
                              type="button"
                              className="edu-expand-btn"
                              onClick={() => setPreviewEdu(edu)}
                              aria-label={`Expand ${edu.institutionName}`}
                              title="Expand image"
                            >
                              <Maximize2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>

                      {period && <div className="edu-period">{period}</div>}

                      {desc && (
                        <>
                          <p
                            className={`edu-desc ${
                              isLong && !isExpanded ? "edu-desc-clamped" : ""
                            }`}
                          >
                            {desc}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              className="edu-desc-toggle"
                              onClick={() => toggleDesc(edu.id)}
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
              <div className="edu-more-wrap">
                <button
                  className="edu-more-btn"
                  onClick={() => setShowAll((v) => !v)}
                >
                  {showAll
                    ? "Show Less"
                    : `Show More (${education.length - INITIAL_VISIBLE})`}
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

      {previewEdu && (
        <div
          className="edu-lightbox-overlay"
          onClick={() => setPreviewEdu(null)}
        >
          <div
            className="edu-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="edu-lightbox-header">
              <div className="edu-lightbox-meta">
                <span className="edu-lightbox-institution">
                  {previewEdu.institutionName}
                </span>
                <h3 className="edu-lightbox-title">{previewEdu.degreeOrCourse}</h3>
              </div>
              <div className="edu-lightbox-actions">
                <a
                  href={previewEdu.imageCloudinaryUrl || previewEdu.imageUrl || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="edu-lightbox-open"
                  title="Open in new tab"
                >
                  <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  className="edu-lightbox-close"
                  onClick={() => setPreviewEdu(null)}
                  aria-label="Close preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="edu-lightbox-body">
              <img
                src={previewEdu.imageCloudinaryUrl || previewEdu.imageUrl || ""}
                alt={previewEdu.institutionName}
                className="edu-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Education;