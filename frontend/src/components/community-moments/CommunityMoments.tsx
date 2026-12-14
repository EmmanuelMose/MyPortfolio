import { useEffect, useState } from "react";
import {
  fetchCommunityMoments,
  type CommunityMoment,
} from "../../Features/community-moments/communityMoments";
import { Calendar } from "lucide-react";
import "./CommunityMoments.css";

const INITIAL_VISIBLE = 3;

const CommunityMoments = () => {
  const [moments, setMoments] = useState<CommunityMoment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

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
    <section className="cm-section" id="community-moments">
      <div className="cm-header">
        <h2>Community Moments</h2>
        <p>Events, meetups, and moments where I gave back to the community.</p>
      </div>

      <div className="cm-grid">
        {visibleMoments.map((moment) => {
          const image = moment.imageCloudinaryUrl || moment.imageUrl || "";
          return (
            <div className="cm-card" key={moment.id}>
              <div className="cm-image-wrap">
                {image ? (
                  <img
                    src={image}
                    alt={moment.title}
                    className="cm-image"
                  />
                ) : (
                  <div className="cm-image-fallback">
                    {moment.title.charAt(0)}
                  </div>
                )}
              </div>

              <div className="cm-content">
                {moment.dateOfEvent && (
                  <div className="cm-date-row">
                    <Calendar size={12} />
                    <span className="cm-date">{moment.dateOfEvent}</span>
                  </div>
                )}

                <h3 className="cm-title">{moment.title}</h3>

                {moment.description && (
                  <p className="cm-desc">{moment.description}</p>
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
  );
};

export default CommunityMoments;