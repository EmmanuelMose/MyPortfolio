import { useEffect, useState } from "react";
import {
  fetchEducation,
  type EducationItem,
} from "../../Features/education/education";
import { GraduationCap } from "lucide-react";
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

  if (education.length === 0) {
    return (
      <section className="edu-section" id="education">
        <div className="edu-header">
          <h2>Education</h2>
          <p>Academic background, degrees, and continuous learning.</p>
        </div>
        <div className="edu-empty">No education records added yet.</div>
      </section>
    );
  }

  const visibleEducation = showAll ? education : education.slice(0, INITIAL_VISIBLE);
  const hasMore = education.length > INITIAL_VISIBLE;

  return (
    <section className="edu-section" id="education">
      <div className="edu-header">
        <h2>Education</h2>
        <p>Academic background, degrees, and continuous learning.</p>
      </div>

      <div className="edu-timeline">
        {visibleEducation.map((edu) => {
          const period = formatPeriod(edu.startDate, edu.endDate);
          const image = edu.imageCloudinaryUrl || edu.imageUrl || "";

          return (
            <div className="edu-item" key={edu.id}>
              <div className="edu-marker">
                <div className="edu-dot" />
              </div>

              <div className="edu-card">
                <div className="edu-card-head">
                  <div className="edu-icon-wrap">
                    <GraduationCap size={16} />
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
                    </div>
                  )}
                </div>

                {period && <div className="edu-period">{period}</div>}

                {edu.description && (
                  <p className="edu-desc">{edu.description}</p>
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
    </section>
  );
};

export default Education;