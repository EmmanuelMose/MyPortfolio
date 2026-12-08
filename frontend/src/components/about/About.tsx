import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchAboutData, type AboutData } from "../../Features/about/about";
import { Download } from "lucide-react";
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

  const [roleIndex, setRoleIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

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

  const isGreen = roleIndex % 2 === 0;

  return (
    <section className="home" id="about">
      <div className="home-info">
        <h1 className="greeting-text">{profile?.greeting || "Hi, I'm"}</h1>
        <h1 className="profile-name">{profile?.fullName || "Emmanuel Guru"}</h1>

        {skills.length > 0 && (
          <h2 className="typewriter-wrapper">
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
          {cvUrl && (
            <a href={cvUrl} target="_blank" rel="noopener noreferrer" className="btn">
              <Download size={14} style={{ marginRight: "6px", verticalAlign: "middle" }} />
              Download CV
            </a>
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
    </section>
  );
};

export default About;