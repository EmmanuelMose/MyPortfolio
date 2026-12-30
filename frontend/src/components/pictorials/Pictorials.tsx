import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Loader2,
  ImageIcon,
  Image as ImagePlaceholder,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowLeft,
} from "lucide-react";
import {
  listAllPictorials,
  listPictorialsByCategory,
  PICTORIAL_CATEGORIES,
  categoryLabel,
  type Pictorial,
  type PictorialCategory,
} from "../../Features/pictorials/pictorials";
import "./Pictorials.css";

const extractMessage = (err: any, fallback: string) => {
  const status = err?.response?.status;
  const serverMessage = err?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (status) return `${fallback} (${status})`;
  return fallback;
};

const Pictorials = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<Pictorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<"all" | PictorialCategory>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const load = useCallback(async (category: "all" | PictorialCategory) => {
    setLoading(true);
    try {
      const response =
        category === "all"
          ? await listAllPictorials()
          : await listPictorialsByCategory(category);
      if (response?.success && Array.isArray(response.data)) {
        setItems(response.data);
      } else {
        setItems([]);
        toast.error("Unexpected response from server");
      }
    } catch (err: any) {
      setItems([]);
      toast.error(extractMessage(err, "Failed to load pictorials"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(activeCategory);
    setLightboxIndex(null);
  }, [activeCategory, load]);

  useEffect(() => {
    document.body.style.overflow = lightboxIndex !== null ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [lightboxIndex]);

  const counts = useMemo(() => {
    return {
      tech: items.filter((i) => i.category === "TECH_FIELD").length,
      other: items.filter((i) => i.category === "OTHER_ASPECTS_OF_LIFE").length,
    };
  }, [items]);

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const nextImage = () => {
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      return prev === items.length - 1 ? 0 : prev + 1;
    });
  };

  const prevImage = () => {
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      return prev === 0 ? items.length - 1 : prev - 1;
    });
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") nextImage();
      if (e.key === "ArrowLeft") prevImage();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, items.length]);

  const activeLightbox =
    lightboxIndex !== null && items[lightboxIndex] ? items[lightboxIndex] : null;
  const activeLightboxImage = activeLightbox
    ? activeLightbox.imageCloudinaryUrl || activeLightbox.imageUrl || ""
    : "";

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <section className="gallery-page" id="gallery">
      <div className="gallery-top">
        <div className="gallery-header">
          <div className="gallery-header-text">
            <h2 className="gallery-title">Pictorials</h2>
            <p className="gallery-subtitle">
              A visual journey through the moments that shaped me from childhood
              and school days to campus life, tech meetups, and the milestones
              that brought me here today. Every photo is a chapter in the story.
              Click any image to open it full screen.
            </p>
          </div>
          <button
            type="button"
            className="gallery-back"
            onClick={handleBack}
            aria-label="Go back"
            title="Go back"
          >
            <ArrowLeft size={18} />
          </button>
        </div>

        <div className="gallery-tabs">
          <button
            type="button"
            className={`gallery-tab ${activeCategory === "all" ? "gallery-tab-active" : ""}`}
            onClick={() => setActiveCategory("all")}
          >
            All <span>{counts.tech + counts.other}</span>
          </button>
          {PICTORIAL_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              className={`gallery-tab ${activeCategory === c.value ? "gallery-tab-active" : ""}`}
              onClick={() => setActiveCategory(c.value)}
            >
              {c.label} <span>{c.value === "TECH_FIELD" ? counts.tech : counts.other}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="gallery-scroll">
        {loading ? (
          <div className="gallery-loading">
            <Loader2 size={22} className="gallery-spin" />
            <span>Loading gallery...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="gallery-empty">
            <ImageIcon size={26} className="gallery-empty-icon" />
            <p>
              {activeCategory === "all"
                ? "No pictorials have been added yet. Check back soon."
                : `No pictorials in ${categoryLabel(activeCategory as PictorialCategory)} yet.`}
            </p>
          </div>
        ) : (
          <div className="gallery-grid">
            {items.map((item, idx) => {
              const image = item.imageCloudinaryUrl || item.imageUrl || "";
              return (
                <button
                  type="button"
                  className="gallery-card"
                  key={item.id}
                  onClick={() => openLightbox(idx)}
                  title="Click to view full screen"
                >
                  <div className="gallery-card-thumb">
                    {image ? (
                      <img
                        src={image}
                        alt={item.title || item.description || "Pictorial"}
                        loading="lazy"
                      />
                    ) : (
                      <ImagePlaceholder size={38} />
                    )}
                    <span className="gallery-expand" aria-hidden="true">
                      <Maximize2 size={16} />
                    </span>
                  </div>
                  <div className="gallery-card-body">
                    {item.title && (
                      <span className="gallery-card-title">{item.title}</span>
                    )}
                    {item.description && (
                      <p className="gallery-card-desc">{item.description}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeLightbox && activeLightboxImage && (
        <div className="gallery-lightbox" onClick={closeLightbox}>
          <button
            type="button"
            className="gallery-lightbox-close"
            onClick={(e) => {
              e.stopPropagation();
              closeLightbox();
            }}
            aria-label="Close"
          >
            <X size={22} />
          </button>

          {items.length > 1 && (
            <>
              <button
                type="button"
                className="gallery-lightbox-nav gallery-lightbox-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  prevImage();
                }}
                aria-label="Previous"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                className="gallery-lightbox-nav gallery-lightbox-next"
                onClick={(e) => {
                  e.stopPropagation();
                  nextImage();
                }}
                aria-label="Next"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}

          <div className="gallery-lightbox-body" onClick={(e) => e.stopPropagation()}>
            <img
              src={activeLightboxImage}
              alt={activeLightbox.title || activeLightbox.description || "Pictorial"}
              className="gallery-lightbox-image"
            />
            {(activeLightbox.title || activeLightbox.description) && (
              <div className="gallery-lightbox-caption">
                {activeLightbox.title && (
                  <div className="gallery-lightbox-title">{activeLightbox.title}</div>
                )}
                {activeLightbox.description && (
                  <div className="gallery-lightbox-desc">{activeLightbox.description}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default Pictorials;