import { useEffect, useState } from "react";
import { fetchTechnologies, type Technology } from "../../Features/technologies/technologies";
import "./Technologies.css";

const INITIAL_VISIBLE = 8;

const Technologies = () => {
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchTechnologies();
        setTechnologies(data);
      } catch (error) {
        console.error("Failed to load technologies", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) {
    return (
      <section className="tech-section" id="technologies">
        <div className="tech-header">
          <h2>Technologies</h2>
        </div>
        <div className="tech-loading">Loading technologies...</div>
      </section>
    );
  }

  if (technologies.length === 0) {
    return (
      <section className="tech-section" id="technologies">
        <div className="tech-header">
          <h2>Technologies</h2>
          <p>Tools, languages, and frameworks I work with daily.</p>
        </div>
        <div className="tech-empty">No technologies added yet.</div>
      </section>
    );
  }

  const visibleTechs = showAll ? technologies : technologies.slice(0, INITIAL_VISIBLE);
  const hasMore = technologies.length > INITIAL_VISIBLE;

  return (
    <section className="tech-section" id="technologies">
      <div className="tech-header">
        <h2>Technologies</h2>
        <p>Tools, languages, and frameworks I work with daily.</p>
      </div>

      <div className="tech-grid">
        {visibleTechs.map((tech) => {
          const image = tech.imageCloudinaryUrl || tech.imageUrl || "";
          const initial = (tech.name?.[0] || "?").toUpperCase();

          return (
            <div className="tech-card" key={tech.id}>
              <div className="tech-icon-wrap">
                {image ? (
                  <img
                    src={image}
                    alt={tech.name}
                    className="tech-icon"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <span className="tech-icon-fallback">{initial}</span>
                )}
              </div>
              <span className="tech-name">{tech.name}</span>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="tech-more-wrap">
          <button
            className="tech-more-btn"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? "Show Less"
              : `Show More (${technologies.length - INITIAL_VISIBLE})`}
          </button>
        </div>
      )}
    </section>
  );
};

export default Technologies;