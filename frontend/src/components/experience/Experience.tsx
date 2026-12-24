import { useEffect, useState } from "react";
import {
  fetchExperience,
  type ExperienceItem,
} from "../../Features/experience/experience";
import {
  fetchResume,
  getResumeViewUrl,
  type ResumeRecord,
} from "../../Features/resume/resume";
import { Briefcase } from "lucide-react";
import DownloadRequestModal from "../download-request-modal/DownloadRequestModal";
import "./Experience.css";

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

const Experience = () => {
  const [experiences, setExperiences] = useState<ExperienceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [expandedDesc, setExpandedDesc] = useState<Set<number>>(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchExperience();
        setExperiences(data);
      } catch (error) {
        console.error("Failed to load experience", error);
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
      <section className="exp-section" id="experience">
        <div className="exp-header">
          <h2>Experience</h2>
        </div>
        <div className="exp-loading">Loading experience...</div>
      </section>
    );
  }

  const visibleExperiences = showAll
    ? experiences
    : experiences.slice(0, INITIAL_VISIBLE);
  const hasMore = experiences.length > INITIAL_VISIBLE;

  return (
    <>
      <section className="exp-section" id="experience">
        <div className="exp-header">
          <h2>Experience</h2>
          <p>My professional journey — companies, roles, and what I did there.</p>
        </div>

        {!resumeLoading && hasResumeFile && (
          <div className="exp-resume">
            <p className="exp-resume-text">
              Here is my professional journey — companies, roles, and what I did there. You can
              get the same information about my works on my resume,{" "}
              <button
                type="button"
                className="exp-resume-inline-btn"
                onClick={() => setResumeModalOpen(true)}
              >
                Download Resume
              </button>{" "}
              or{" "}
              <button
                type="button"
                className="exp-resume-inline-btn"
                onClick={handleViewResume}
              >
                View Resume
              </button>{" "}
              right in your browser.
            </p>
          </div>
        )}

        {experiences.length === 0 ? (
          <div className="exp-empty">No experience added yet.</div>
        ) : (
          <>
            <div className="exp-timeline">
              {visibleExperiences.map((exp, index) => {
                const period = formatPeriod(exp.startDate, exp.endDate);
                const desc = exp.description || "";
                const isLong = desc.length > 120;
                const isExpanded = expandedDesc.has(exp.id);

                return (
                  <div
                    className="exp-item"
                    key={exp.id}
                    style={{ animationDelay: `${index * 0.08}s` }}
                  >
                    <div className="exp-marker">
                      <div className="exp-dot" />
                    </div>

                    <div className="exp-card">
                      <div className="exp-card-head">
                        <div className="exp-icon-wrap">
                          <Briefcase size={14} />
                        </div>
                        <div className="exp-title-block">
                          <h3 className="exp-role">{exp.roleTitle}</h3>
                          <span className="exp-company">{exp.companyName}</span>
                        </div>
                      </div>

                      {period && <div className="exp-period">{period}</div>}

                      {desc && (
                        <>
                          <p
                            className={`exp-desc ${
                              isLong && !isExpanded ? "exp-desc-clamped" : ""
                            }`}
                          >
                            {desc}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              className="exp-desc-toggle"
                              onClick={() => toggleDesc(exp.id)}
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
              <div className="exp-more-wrap">
                <button
                  className="exp-more-btn"
                  onClick={() => setShowAll((v) => !v)}
                >
                  {showAll
                    ? "Show Less"
                    : `Show More (${experiences.length - INITIAL_VISIBLE})`}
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
    </>
  );
};

export default Experience;