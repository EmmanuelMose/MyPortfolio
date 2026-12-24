import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchAboutData, type AboutData } from "../../Features/about/about";
import {
  fetchTechnologies,
  type Technology,
} from "../../Features/technologies/technologies";
import { getCvViewUrl } from "../../Features/download-requests/downloadRequests";
import DownloadRequestModal from "../download-request-modal/DownloadRequestModal";
import "./About.css";

const extractMessage = (err: any, fallback: string) => {
  const status = err?.response?.status;
  const serverMessage = err?.response?.data?.message;
  if (serverMessage && typeof serverMessage === "string") return serverMessage;
  if (status === 401 || status === 403) return "You do not have permission to view this";
  if (status === 404) return "Not found";
  if (status) return `${fallback} (${status})`;
  return fallback;
};

const initialOf = (text: string) => (text?.[0] || "?").toUpperCase();
const imageFor = (s: any) => s.platformIconCloudinaryUrl || s.platformIconUrl || "";

const About = () => {
  const [data, setData] = useState<AboutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileImageError, setProfileImageError] = useState(false);

  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [brokenImages, setBrokenImages] = useState<Set<number>>(new Set());

  const [roleIndex, setRoleIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAboutData();
      setData(result);
    } catch (err: any) {
      const message = extractMessage(err, "Failed to load About page");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const loadTech = async () => {
      try {
        const tech = await fetchTechnologies();
        setTechnologies(tech);
      } catch (err) {
        console.error("Failed to load technologies", err);
      }
    };
    loadTech();
  }, []);

  const skills = data?.skills || [];

  useEffect(() => {
    if (skills.length === 0) return;

    const currentRole = skills[roleIndex % skills.length].title;
    const typingSpeed = 100;
    const deletingSpeed = 50;
    const pauseTime = 1500;

    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (displayText.length < currentRole.length) {
          setDisplayText(currentRole.slice(0, displayText.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), pauseTime);
        }
      } else {
        if (displayText.length > 0) {
          setDisplayText(currentRole.slice(0, displayText.length - 1));
        } else {
          setIsDeleting(false);
          setRoleIndex((prev) => (prev + 1) % skills.length);
        }
      }
    }, isDeleting ? deletingSpeed : typingSpeed);

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, roleIndex, skills]);

  const markBroken = (id: number) => {
    setBrokenImages((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <section className="home" id="about">
        <div className="loading-state">Loading...</div>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="home" id="about">
        <div className="error-state">
          <p>{error || "Something went wrong."}</p>
          <button onClick={load}>Retry</button>
        </div>
      </section>
    );
  }

  const { profile, socialLinks } = data;
  const profileImage = profile?.profileImageCloudinaryUrl || profile?.profileImageUrl || "";
  const showImage = !!profileImage && !profileImageError;
  const cvUrl = profile?.cvCloudinaryUrl || profile?.cvUploadUrl || "";
  const hasCv = !!cvUrl;

  const isGreen = roleIndex % 2 === 0;

  const handleViewCv = () => {
    const url = getCvViewUrl();
    const hash = "#toolbar=0&navpanes=0&scrollbar=0";
    window.open(`${url}${hash}`, "_blank", "noopener,noreferrer");
  };

  const handleDownloadCv = () => {
    setDownloadModalOpen(true);
  };

  const marqueeItems = technologies.length > 0 ? [...technologies, ...technologies] : [];

  return (
    <>
      <section className="home" id="about">
        <div className="home-info">
          <h1 className="greeting-text">{profile?.greeting || "Hi, I'm"}</h1>
          <h1 className="profile-name">{profile?.fullName || "Emmanuel Guru"}</h1>

          {skills.length > 0 && (
            <h2 className="typewriter-wrapper">
              <span className="typewriter-prefix">I am a</span>
              <span className={`typewriter-text ${isGreen ? "color-green" : "color-white"}`}>
                {displayText}
                <span className="cursor">|</span>
              </span>
            </h2>
          )}

          <p className="bio-text">
            {profile?.bio ||
              "I'm a developer who loves building thoughtful, reliable products. This section is where I share my story — check back soon."}
          </p>

          <div className="btn-sci">
            {hasCv && (
              <>
                <button type="button" className="btn" onClick={handleViewCv}>
                  View CV
                </button>
                <button type="button" className="btn" onClick={handleDownloadCv}>
                  Download CV
                </button>
              </>
            )}
            <div className="sci">
              {socialLinks.map((s) => {
                const icon = imageFor(s);
                return (
                  <a
                    key={s.id}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={s.platformName}
                  >
                    {icon ? (
                      <img src={icon} alt={s.platformName} className="sci-icon" />
                    ) : (
                      <span>{initialOf(s.platformName)}</span>
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div className="home-img">
          <div className="img-box">
            <div className="img-item">
              {showImage ? (
                <img
                  src={profileImage}
                  alt={profile?.fullName || "Profile"}
                  onError={() => setProfileImageError(true)}
                />
              ) : (
                <div className="img-fallback">{initialOf(profile?.fullName || "A")}</div>
              )}
            </div>
          </div>
        </div>

        {marqueeItems.length > 0 && (
          <div className="home-tech-marquee">
            <div className="home-tech-track">
              {marqueeItems.map((tech, idx) => {
                const image = tech.imageCloudinaryUrl || tech.imageUrl || "";
                const initial = (tech.name?.[0] || "?").toUpperCase();
                const isBroken = brokenImages.has(tech.id);
                const showImg = !!image && !isBroken;

                return (
                  <div className="home-tech-chip" key={`${tech.id}-${idx}`}>
                    <div className="home-tech-icon-wrap">
                      {showImg ? (
                        <img
                          src={image}
                          alt={tech.name}
                          className="home-tech-icon"
                          onError={() => markBroken(tech.id)}
                        />
                      ) : (
                        <span className="home-tech-fallback">{initial}</span>
                      )}
                    </div>
                    <span className="home-tech-name">{tech.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <DownloadRequestModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />
    </>
  );
};

export default About;