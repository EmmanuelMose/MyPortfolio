import { useEffect, useState } from "react";
import {
  fetchCommunityMoments,
  type CommunityMoment,
} from "../../Features/community-moments/communityMoments";
import { Calendar, Maximize2, X, ExternalLink } from "lucide-react";
import "./CommunityMoments.css";

const INITIAL_VISIBLE = 3;

const CommunityMoments = () => {
  const [moments, setMoments] = useState<CommunityMoment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [previewMoment, setPreviewMoment] = useState<CommunityMoment | null>(null);
  const [expandedDesc, setExpandedDesc] = useState<Set<number>>(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchCommunityMoments();
        setMoments(data);
      } catch (error) {
        console.error("Failed to load community moments", error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!previewMoment) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewMoment(null);
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [previewMoment]);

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
      <section className="cm-section" id="community-moments">
        <div className="cm-header">
          <h2>Community Moments</h2>
        </div>
        <div className="cm-loading">Loading community moments...</div>
      </section>
    );
  }

  if (moments.length === 0) {
    return (
      <section className="cm-section" id="community-moments">
        <div className="cm-header">
          <h2>Community Moments</h2>
          <p>Events, meetups, and moments where I gave back to the community.</p>
        </div>
        <div className="cm-empty">No community moments added yet.</div>
      </section>
    );
  }

  const visibleMoments = showAll ? moments : moments.slice(0, INITIAL_VISIBLE);
  const hasMore = moments.length > INITIAL_VISIBLE;

  return (
    <>
      <section className="cm-section" id="community-moments">
        <div className="cm-header">
          <h2>Community Moments</h2>
          <p>Events, meetups, and moments where I gave back to the community.</p>
        </div>

        <div className="cm-grid">
          {visibleMoments.map((moment, index) => {
            const image = moment.imageCloudinaryUrl || moment.imageUrl || "";
            const desc = moment.description || "";
            const isLong = desc.length > 120;
            const isExpanded = expandedDesc.has(moment.id);

            return (
              <div
                className="cm-card"
                key={moment.id}
                style={{ animationDelay: `${index * 0.08}s` }}
              >
                <div className="cm-image-wrap">
                  {image ? (
                    <>
                      <img src={image} alt={moment.title} className="cm-image" />
                      <button
                        type="button"
                        className="cm-expand-btn"
                        onClick={() => setPreviewMoment(moment)}
                        aria-label={`Expand ${moment.title}`}
                        title="Expand image"
                      >
                        <Maximize2 size={14} />
                      </button>
                    </>
                  ) : (
                    <div className="cm-image-fallback">
                      {moment.title.charAt(0)}
                    </div>
                  )}
                </div>

                <div className="cm-content">
                  {moment.dateOfEvent && (
                    <div className="cm-date-row">
                      <Calendar size={11} />
                      <span className="cm-date">{moment.dateOfEvent}</span>
                    </div>
                  )}

                  <h3 className="cm-title">{moment.title}</h3>

                  {desc && (
                    <>
                      <p
                        className={`cm-desc ${
                          isLong && !isExpanded ? "cm-desc-clamped" : ""
                        }`}
                      >
                        {desc}
                      </p>
                      {isLong && (
                        <button
                          type="button"
                          className="cm-desc-toggle"
                          onClick={() => toggleDesc(moment.id)}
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
          <div className="cm-more-wrap">
            <button
              className="cm-more-btn"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll
                ? "Show Less"
                : `Show More (${moments.length - INITIAL_VISIBLE})`}
            </button>
          </div>
        )}
      </section>

      {previewMoment && (
        <div
          className="cm-lightbox-overlay"
          onClick={() => setPreviewMoment(null)}
        >
          <div
            className="cm-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cm-lightbox-header">
              <div className="cm-lightbox-meta">
                {previewMoment.dateOfEvent && (
                  <span className="cm-lightbox-date">{previewMoment.dateOfEvent}</span>
                )}
                <h3 className="cm-lightbox-title">{previewMoment.title}</h3>
              </div>
              <div className="cm-lightbox-actions">
                <a
                  href={previewMoment.imageCloudinaryUrl || previewMoment.imageUrl || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cm-lightbox-open"
                  title="Open in new tab"
                >
                  <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  className="cm-lightbox-close"
                  onClick={() => setPreviewMoment(null)}
                  aria-label="Close preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="cm-lightbox-body">
              <img
                src={previewMoment.imageCloudinaryUrl || previewMoment.imageUrl || ""}
                alt={previewMoment.title}
                className="cm-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CommunityMoments;