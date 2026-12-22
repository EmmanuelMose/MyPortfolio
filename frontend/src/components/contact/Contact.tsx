import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  submitContact,
  fetchPublicSettings,
  type PublicSettings,
} from "../../Features/contact/contact";
import { Mail, Phone, MessageCircle, Send, CheckCircle } from "lucide-react";
import "./Contact.css";

type FormState = {
  name: string;
  email: string;
  phoneNumber: string;
  message: string;
  contactMethod: "email" | "whatsapp";
};

const INITIAL: FormState = {
  name: "",
  email: "",
  phoneNumber: "",
  message: "",
  contactMethod: "email",
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[+\d][\d\s\-().]{6,}$/;

const Contact = () => {
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [settings, setSettings] = useState<PublicSettings>({});

  useEffect(() => {
    fetchPublicSettings().then(setSettings);
  }, []);

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) next.name = "Name is required";
    else if (form.name.trim().length < 2) next.name = "Name is too short";

    if (!form.email.trim()) next.email = "Email is required";
    else if (!emailRegex.test(form.email.trim())) next.email = "Enter a valid email address";

    if (!form.phoneNumber.trim()) next.phoneNumber = "Phone number is required";
    else if (!phoneRegex.test(form.phoneNumber.trim()))
      next.phoneNumber = "Enter a valid phone number";

    if (!form.message.trim()) next.message = "Message is required";
    else if (form.message.trim().length < 10) next.message = "Message is too short";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitContact({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phoneNumber: form.phoneNumber.trim(),
        message: form.message.trim(),
        contactMethod: form.contactMethod,
      });

      if (form.contactMethod === "whatsapp") {
        const rawNumber = settings.superAdminPhoneNumber || settings.superAdminWhatsapp || "";
        const digits = rawNumber.replace(/[^\d]/g, "");
        if (digits) {
          const text = encodeURIComponent(
            `Hi Emmanuel, I'm ${form.name.trim()} (${form.email
              .trim()
              .toLowerCase()}). ${form.message.trim()}`
          );
          window.open(`https://wa.me/${digits}?text=${text}`, "_blank", "noopener,noreferrer");
        }
      }

      toast.success(res?.message || "Message sent. I'll get back to you shortly.");
      setForm(INITIAL);
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 5000);
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Failed to send message";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappRaw =
    settings.superAdminPhoneNumber ||
    settings.superAdminWhatsapp ||
    (import.meta.env.VITE_SUPER_ADMIN_PHONE_NUMBER as string | undefined) ||
    "";
  const whatsappNumber = whatsappRaw.replace(/[^\d]/g, "");

  const emailTarget =
    settings.superAdminEmail ||
    settings.contactEmail ||
    (import.meta.env.VITE_SUPER_ADMIN_EMAIL as string | undefined) ||
    "";

  const phoneTarget =
    settings.contactPhone || (import.meta.env.VITE_CONTACT_PHONE as string | undefined) || "";

  return (
    <section className="contact-section" id="contact">
      <div className="contact-header">
        <h2>Contact</h2>
        <p>Let's build something great together. Drop a message and I'll get back to you soon.</p>
      </div>

      <div className="contact-layout">
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          <div className="contact-field">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              type="text"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Your name"
              disabled={submitting}
              className={errors.name ? "contact-input-error" : ""}
            />
            {errors.name && <span className="contact-error-msg">{errors.name}</span>}
          </div>

          <div className="contact-row">
            <div className="contact-field">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="you@example.com"
                disabled={submitting}
                className={errors.email ? "contact-input-error" : ""}
              />
              {errors.email && <span className="contact-error-msg">{errors.email}</span>}
            </div>

            <div className="contact-field">
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                value={form.phoneNumber}
                onChange={(e) => update("phoneNumber", e.target.value)}
                placeholder="+254 712 345 678"
                disabled={submitting}
                className={errors.phoneNumber ? "contact-input-error" : ""}
              />
              {errors.phoneNumber && (
                <span className="contact-error-msg">{errors.phoneNumber}</span>
              )}
            </div>
          </div>

          <div className="contact-field">
            <label>Preferred Reply Method</label>
            <div className="contact-method-toggle">
              <button
                type="button"
                className={`contact-method-btn ${
                  form.contactMethod === "email" ? "contact-method-active" : ""
                }`}
                onClick={() => update("contactMethod", "email")}
                disabled={submitting}
              >
                <Mail size={14} />
                Email
              </button>
              <button
                type="button"
                className={`contact-method-btn ${
                  form.contactMethod === "whatsapp" ? "contact-method-active" : ""
                }`}
                onClick={() => update("contactMethod", "whatsapp")}
                disabled={submitting}
              >
                <MessageCircle size={14} />
                WhatsApp
              </button>
            </div>
          </div>

          <div className="contact-field">
            <label htmlFor="message">Message</label>
            <textarea
              id="message"
              value={form.message}
              onChange={(e) => update("message", e.target.value)}
              placeholder="Tell me about your project, idea, or question..."
              rows={5}
              disabled={submitting}
              className={errors.message ? "contact-input-error" : ""}
            />
            {errors.message && <span className="contact-error-msg">{errors.message}</span>}
          </div>

          <button
            type="submit"
            className="contact-submit-btn"
            disabled={submitting || submitted}
          >
            {submitted ? (
              <>
                <CheckCircle size={15} />
                Message Sent
              </>
            ) : submitting ? (
              <>
                <span className="contact-spin" />
                Sending...
              </>
            ) : form.contactMethod === "whatsapp" ? (
              <>
                <MessageCircle size={15} />
                Send via WhatsApp
              </>
            ) : (
              <>
                <Send size={15} />
                Send Message
              </>
            )}
          </button>
        </form>

        <aside className="contact-side">
          <div className="contact-info-card">
            <div className="contact-info-icon">
              <Mail size={18} />
            </div>
            <div className="contact-info-text">
              <span className="contact-info-label">Email</span>
              {emailTarget ? (
                <a href={`mailto:${emailTarget}`} className="contact-info-value">
                  {emailTarget}
                </a>
              ) : (
                <span className="contact-info-value contact-info-muted">Not available</span>
              )}
            </div>
          </div>

          <div className="contact-info-card">
            <div className="contact-info-icon">
              <Phone size={18} />
            </div>
            <div className="contact-info-text">
              <span className="contact-info-label">Phone</span>
              {phoneTarget ? (
                <a href={`tel:${phoneTarget}`} className="contact-info-value">
                  {phoneTarget}
                </a>
              ) : (
                <span className="contact-info-value contact-info-muted">Not available</span>
              )}
            </div>
          </div>

          <div className="contact-info-card">
            <div className="contact-info-icon">
              <MessageCircle size={18} />
            </div>
            <div className="contact-info-text">
              <span className="contact-info-label">WhatsApp</span>
              {whatsappNumber ? (
                <a
                  href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                    "Hi Emmanuel, I'd like to talk about a project."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="contact-info-value"
                >
                  Chat on WhatsApp
                </a>
              ) : (
                <span className="contact-info-value contact-info-muted">Not available</span>
              )}
            </div>
          </div>

          <div className="contact-tip">
            <p>
              <strong>Response time:</strong> Usually within 24 hours. For urgent inquiries,
              WhatsApp is fastest. Or use the <strong>Live Chat</strong> button at the bottom
              right.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default Contact;