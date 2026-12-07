import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  fetchAboutData,
  type AboutData,
  type SocialLink,
} from "../../Features/about/about";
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

const imageFor = (s: SocialLink) =>
  s.platformIconCloudinaryUrl || s.platformIconUrl || "";

const About = () => {
  const [data, setData] = useState<AboutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileImageError, setProfileImageError] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    setProfileImageError(false);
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

  if (loading) {
    return (
      <div className="about-page">
        <div className="about-loading">
          <span className="about-spin" />
          <span>Loading about...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="about-page">
        <div className="about-error">
          <p>{error || "Something went wrong."}</p>
          <button className="about-retry-btn" onClick={load}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { profile, skills, socialLinks } = data;
  const profileImage =
    profile?.profileImageCloudinaryUrl || profile?.profileImageUrl || "";
  const showImage = !!profileImage && !profileImageError;

  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="about-hero-text">
          {profile?.greeting && (
            <span className="about-eyebrow">{profile.greeting}</span>
          )}
          <h1 className="about-name">
            {profile?.fullName || "About Me"}
          </h1>
          <p className="about-bio">
            {profile?.bio ||
              "I'm a developer who loves building thoughtful, reliable products. This section is where I share my story — check back soon."}
          </p>
        </div>

        <div className="about-hero-image-wrap">
          {showImage ? (
            <img
              src={profileImage}
              alt={profile?.fullName || "Profile"}
              className="about-hero-image"
              onError={() => setProfileImageError(true)}
            />
          ) : (
            <div className="about-hero-image-fallback">
              {initialOf(profile?.fullName || "A")}
            </div>
          )}
        </div>
      </section>

      <section className="about-section">
        <div className="about-section-head">
          <h2 className="about-section-title">Skills</h2>
          <span className="about-section-count">{skills.length}</span>
        </div>

        {skills.length === 0 ? (
          <div className="about-empty">No skills listed yet.</div>
        ) : (
          <div className="about-skills">
            {skills.map((skill) => (
              <span className="about-skill-chip" key={skill.id}>
                {skill.title}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="about-section">
        <div className="about-section-head">
          <h2 className="about-section-title">Find Me Online</h2>
          <span className="about-section-count">{socialLinks.length}</span>
        </div>

        {socialLinks.length === 0 ? (
          <div className="about-empty">No social links available.</div>
        ) : (
          <div className="about-socials">
            {socialLinks.map((s) => {
              const icon = imageFor(s);
              return (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="about-social-card"
                >
                  <div className="about-social-icon">
                    {icon ? (
                      <img
                        src={icon}
                        alt={s.platformName}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <span>{initialOf(s.platformName)}</span>
                    )}
                  </div>
                  <span className="about-social-name">{s.platformName}</span>
                </a>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default About;