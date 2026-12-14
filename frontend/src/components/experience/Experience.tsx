import { useEffect, useState } from "react";
import { fetchExperience, type ExperienceItem } from "../../Features/experience/experience";
import { Briefcase } from "lucide-react";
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

  if (experiences.length === 0) {
    return (
      <section className="exp-section" id="experience">
        <div className="exp-header">
          <h2>Experience</h2>
          <p>My professional journey — companies, roles, and what I did there.</p>
        </div>
        <div className="exp-empty">No experience added yet.</div>
      </section>
    );
  }

  const visibleExperiences = showAll ? experiences : experiences.slice(0, INITIAL_VISIBLE);
  const hasMore = experiences.length > INITIAL_VISIBLE;

  return (
    <section className="exp-section" id="experience">
      <div className="exp-header">
        <h2>Experience</h2>
        <p>My professional journey — companies, roles, and what I did there.</p>
      </div>

      <div className="exp-timeline">
        {visibleExperiences.map((exp) => {
          const period = formatPeriod(exp.startDate, exp.endDate);

          return (
            <div className="exp-item" key={exp.id}>
              <div className="exp-marker">
                <div className="exp-dot" />
              </div>

              <div className="exp-card">
                <div className="exp-card-head">
                  <div className="exp-icon-wrap">
                    <Briefcase size={16} />
                  </div>
                  <div className="exp-title-block">
                    <h3 className="exp-role">{exp.roleTitle}</h3>
                    <span className="exp-company">{exp.companyName}</span>
                  </div>
                </div>

                {period && <div className="exp-period">{period}</div>}

                {exp.description && (
                  <p className="exp-desc">{exp.description}</p>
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
    </section>
  );
};

export default Experience;