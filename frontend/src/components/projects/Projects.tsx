import { useEffect, useState } from "react";
import { fetchProjects, type Project } from "../../Features/projects/Projects";
import { ExternalLink } from "lucide-react";
import { SiGithub } from "@icons-pack/react-simple-icons";
import "./Projects.css";

const INITIAL_VISIBLE = 3;

const Projects = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchProjects();
        setProjects(data);
      } catch (error) {
        console.error("Failed to load projects", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) {
    return (
      <section className="projects-section" id="projects">
        <div className="projects-header">
          <h2>Projects</h2>
        </div>
        <div className="projects-loading">Loading projects...</div>
      </section>
    );
  }

  if (projects.length === 0) {
    return (
      <section className="projects-section" id="projects">
        <div className="projects-header">
          <h2>Projects</h2>
          <p>A selection of things I've built and shipped.</p>
        </div>
        <div className="projects-empty">No projects published yet.</div>
      </section>
    );
  }

  const visibleProjects = showAll ? projects : projects.slice(0, INITIAL_VISIBLE);
  const hasMore = projects.length > INITIAL_VISIBLE;

  return (
    <section className="projects-section" id="projects">
      <div className="projects-header">
        <h2>Projects</h2>
        <p>A selection of things I've built and shipped.</p>
      </div>

      <div className="projects-grid">
        {visibleProjects.map((project) => {
          const image = project.imageCloudinaryUrl || project.imageUrl || "";

          const techs = project.techStack
            ? project.techStack
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            : [];

          return (
            <div className="project-card" key={project.id}>
              <div className="project-image-wrap">
                {image ? (
                  <img
                    src={image}
                    alt={project.title}
                    className="project-image"
                  />
                ) : (
                  <div className="project-image-fallback">
                    {project.title.charAt(0)}
                  </div>
                )}
              </div>

              <div className="project-content">
                <h3 className="project-title">{project.title}</h3>

                <p className="project-desc">{project.description}</p>

                {techs.length > 0 && (
                  <div className="project-techs">
                    {techs.map((tech, i) => (
                      <span className="project-tech-chip" key={i}>
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                <div className="project-links">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="project-link project-link-live"
                    >
                      <ExternalLink size={14} />
                      Live Demo
                    </a>
                  )}

                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="project-link project-link-github"
                    >
                      <SiGithub size={14} />
                      Source Code
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="projects-more-wrap">
          <button
            className="projects-more-btn"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? "Show Less"
              : `Show More (${projects.length - INITIAL_VISIBLE})`}
          </button>
        </div>
      )}
    </section>
  );
};

export default Projects;