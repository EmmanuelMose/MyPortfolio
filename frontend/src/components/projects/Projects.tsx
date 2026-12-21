import { useEffect, useState } from "react";
import { fetchProjects, type Project } from "../../Features/projects/Projects";
import { fetchResume, getResumeViewUrl, type ResumeRecord } from "../../Features/resume/resume";
import { ExternalLink } from "lucide-react";
import { SiGithub } from "@icons-pack/react-simple-icons";
import DownloadRequestModal from "../download-request-modal/DownloadRequestModal";
import "./Projects.css";

const INITIAL_VISIBLE = 3;

const Projects = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);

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

  const visibleProjects = showAll ? projects : projects.slice(0, INITIAL_VISIBLE);
  const hasMore = projects.length > INITIAL_VISIBLE;

  return (
    <>
      <section className="projects-section" id="projects">
        <div className="projects-header">
          <h2>Projects</h2>
          <p>A selection of things I've built and shipped.</p>
        </div>

        {!resumeLoading && hasResumeFile && (
          <div className="projects-resume">
            <p className="projects-resume-text">
              Here's a selection of my work — you can get the same information about my works on
              my resume,{" "}
              <button
                type="button"
                className="projects-resume-inline-btn"
                onClick={() => setResumeModalOpen(true)}
              >
                Download Resume
              </button>{" "}
              or{" "}
              <button
                type="button"
                className="projects-resume-inline-btn"
                onClick={handleViewResume}
              >
                View Resume
              </button>{" "}
              right in your browser.
            </p>
          </div>
        )}

        {projects.length === 0 ? (
          <div className="projects-empty">No projects published yet.</div>
        ) : (
          <>
            <div className="projects-grid">
              {visibleProjects.map((project, index) => {
                const image = project.imageCloudinaryUrl || project.imageUrl || "";

                const techs = project.techStack
                  ? project.techStack
                      .split(/[,\s]+/)
                      .map((t) => t.trim())
                      .filter(Boolean)
                  : [];

                return (
                  <div
                    className="project-card"
                    key={project.id}
                    style={{ animationDelay: `${index * 0.08}s` }}
                  >
                    <div className="project-image-wrap">
                      {image ? (
                        <img src={image} alt={project.title} className="project-image" />
                      ) : (
                        <div className="project-image-fallback">{project.title.charAt(0)}</div>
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

export default Projects;