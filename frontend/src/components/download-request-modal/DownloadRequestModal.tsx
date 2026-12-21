import { useState } from "react";
import { toast } from "sonner";
import { submitDownloadRequest } from "../../Features/download-requests/downloadRequests";
import "./DownloadRequestModal.css";

type Props = {
  open: boolean;
  onClose: () => void;
  requestType?: "CV" | "RESUME" | "CERTIFICATION";
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DownloadRequestModal = ({ open, onClose, requestType = "CV" }: Props) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; reason?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const label = requestType === "RESUME" ? "Resume" : requestType === "CERTIFICATION" ? "Certification" : "CV";
  const title = `Request ${label} Download`;

  const validate = () => {
    const next: { name?: string; email?: string; reason?: string } = {};
    if (!name.trim()) next.name = "Name is required";
    else if (name.trim().length < 2) next.name = "Name is too short";

    if (!email.trim()) next.email = "Email is required";
    else if (!emailRegex.test(email.trim())) next.email = "Enter a valid email address";

    if (!reason.trim()) next.reason = "Reason is required";
    else if (reason.trim().length < 10) next.reason = "Please provide at least 10 characters";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitDownloadRequest({
        requestType,
        requesterEmail: email.trim().toLowerCase(),
        requesterName: name.trim(),
        reason: reason.trim(),
      });
      toast.success(res?.message || "Request submitted");
      setSubmitted(true);
    } catch (err: any) {
      const serverMsg = err?.response?.data?.message;
      const finalMsg =
        typeof serverMsg === "string" && serverMsg.trim().length > 0
          ? serverMsg
          : err?.message || "Failed to submit request";
      toast.error(finalMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setName("");
    setEmail("");
    setReason("");
    setErrors({});
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="drm-overlay" onClick={handleClose}>
      <div className="drm-card" onClick={(e) => e.stopPropagation()}>
        <button className="drm-close" onClick={handleClose} aria-label="Close">
          X
        </button>

        {submitted ? (
          <div className="drm-success">
            <div className="drm-success-icon">OK</div>
            <h3>Request Submitted</h3>
            <p>
              We have received your request and sent a confirmation email to{" "}
              <strong>{email}</strong>.
            </p>
            <p className="drm-success-note">
              Please stay connected to your email. Once an administrator approves your request,
              you will receive another email with a download link.
            </p>
            <button className="drm-btn-primary" onClick={handleClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="drm-header">
              <h2>{title}</h2>
              <p>
                Fill in the details below. Your request will be reviewed before a download link
                is sent to your email.
              </p>
            </div>

            <form className="drm-form" onSubmit={handleSubmit} noValidate>
              <div className="drm-field">
                <label htmlFor="drm-name">Full Name</label>
                <input
                  id="drm-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors({ ...errors, name: undefined });
                  }}
                  placeholder="e.g. Jane Doe"
                  disabled={submitting}
                  className={errors.name ? "drm-input-error" : ""}
                />
                {errors.name && <span className="drm-error-msg">{errors.name}</span>}
              </div>

              <div className="drm-field">
                <label htmlFor="drm-email">Email Address</label>
                <input
                  id="drm-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  placeholder="you@example.com"
                  disabled={submitting}
                  className={errors.email ? "drm-input-error" : ""}
                />
                {errors.email && <span className="drm-error-msg">{errors.email}</span>}
              </div>

              <div className="drm-field">
                <label htmlFor="drm-reason">Reason for Downloading</label>
                <textarea
                  id="drm-reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (errors.reason) setErrors({ ...errors, reason: undefined });
                  }}
                  placeholder={`Tell us why you'd like this ${label}.`}
                  rows={4}
                  disabled={submitting}
                  className={errors.reason ? "drm-input-error" : ""}
                />
                {errors.reason && <span className="drm-error-msg">{errors.reason}</span>}
              </div>

              <div className="drm-actions">
                <button
                  type="button"
                  className="drm-btn-cancel"
                  onClick={handleClose}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="drm-btn-primary" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default DownloadRequestModal;