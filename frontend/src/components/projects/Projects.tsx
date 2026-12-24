import { useEffect, useState } from "react";
import { fetchProjects, type Project } from "../../Features/projects/Projects";
import { fetchResume, getResumeViewUrl, type ResumeRecord } from "../../Features/resume/resume";
import { ExternalLink, Maximize2, X } from "lucide-react";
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
  const [previewProject, setPreviewProject] = useState<Project | null>(null);
  const [expandedDesc, setExpandedDesc] = useState<Set<number>>(new Set());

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

  useEffect(() => {
    if (!previewProject) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewProject(null);
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [previewProject]);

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
                const desc = project.description || "";
                const isLong = desc.length > 120;
                const isExpanded = expandedDesc.has(project.id);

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
                        <>
                          <img src={image} alt={project.title} className="project-image" />
                          <button
                            type="button"
                            className="project-expand-btn"
                            onClick={() => setPreviewProject(project)}
                            aria-label={`Expand ${project.title}`}
                            title="Expand image"
                          >
                            <Maximize2 size={14} />
                          </button>
                        </>
                      ) : (
                        <div className="project-image-fallback">{project.title.charAt(0)}</div>
                      )}
                    </div>

                    <div className="project-content">
                      <h3 className="project-title">{project.title}</h3>

                      {desc && (
                        <>
                          <p
                            className={`project-desc ${
                              isLong && !isExpanded ? "project-desc-clamped" : ""
                            }`}
                          >
                            {desc}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              className="project-desc-toggle"
                              onClick={() => toggleDesc(project.id)}
                            >
                              {isExpanded ? "Show Less" : "Read More"}
                            </button>
                          )}
                        </>
                      )}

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
                            <ExternalLink size={13} />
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
                            <SiGithub size={13} />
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

      {previewProject && (
        <div
          className="project-lightbox-overlay"
          onClick={() => setPreviewProject(null)}
        >
          <div
            className="project-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="project-lightbox-header">
              <div className="project-lightbox-meta">
                <h3 className="project-lightbox-title">{previewProject.title}</h3>
              </div>
              <div className="project-lightbox-actions">
                <a
                  href={previewProject.imageCloudinaryUrl || previewProject.imageUrl || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="project-lightbox-open"
                  title="Open in new tab"
                >
                  <ExternalLink size={15} />
                </a>
                <button
                  type="button"
                  className="project-lightbox-close"
                  onClick={() => setPreviewProject(null)}
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="project-lightbox-body">
              <img
                src={previewProject.imageCloudinaryUrl || previewProject.imageUrl || ""}
                alt={previewProject.title}
                className="project-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Projects;