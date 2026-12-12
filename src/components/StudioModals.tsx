import React, { useEffect, useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import { INQUIRY_DELIVERABLES } from '../data/cases';
import { ProjectInquiryInput, validateProjectInquiry } from '../utils/portfolioMath';

export type ActiveModal = 'discuss' | null;

interface StudioModalsProps {
  activeModal: ActiveModal;
  onClose: () => void;
}

export const StudioModals: React.FC<StudioModalsProps> = ({
  activeModal,
  onClose,
}) => {
  const [form, setForm] = useState<ProjectInquiryInput>({
    name: '',
    email: '',
    scope: INQUIRY_DELIVERABLES[0],
    timeline: '',
    brief: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProjectInquiryInput, string>>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateProjectInquiry(form);
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    setSubmitted(true);
  };

  const resetForm = () => {
    setSubmitted(false);
    setForm({
      name: '',
      email: '',
      scope: INQUIRY_DELIVERABLES[0],
      timeline: '',
      brief: '',
    });
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#123047]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white text-[#0d0f0e] rounded-sm shadow-2xl p-5 sm:p-9"
        style={{ pointerEvents: 'auto', userSelect: 'text' }}
      >
        {/* Corner punch accent matching ticket aesthetic */}
        <span
          aria-hidden="true"
          className="absolute left-3 top-3 w-4 h-4 rounded-full bg-[#3675a1] shadow-inner"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 w-10 h-10 flex items-center justify-center rounded-full text-[#0d0f0e] hover:bg-[#e3f2fc] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="pt-4 text-center py-6">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#e3f2fc] text-[#1b4b6e] flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <h2
              id="modal-heading"
              className="mt-4 text-3xl font-normal tracking-tight text-[#0d0f0e]"
              style={{ fontFamily: '"Anton", sans-serif' }}
            >
              BRIEF RECEIVED
            </h2>
            <p className="mt-2 text-sm text-neutral-600 max-w-sm mx-auto">
              Thanks, {form.name.trim()}. Your {form.scope.toLowerCase()} note has been logged for{' '}
              <span className="font-semibold text-[#0d0f0e]">{form.email.trim()}</span>.
            </p>
            <button
              type="button"
              onClick={resetForm}
              className="mt-6 px-6 py-2.5 text-sm font-semibold bg-[#1b4b6e] text-white hover:bg-[#2b6b94] transition-colors cursor-pointer"
            >
              Back to portfolio
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-4" noValidate>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2b6b94]">
              Available for Commissions
            </p>
            <h2
              id="modal-heading"
              className="mt-1 text-4xl font-normal tracking-tight text-[#0d0f0e]"
              style={{ fontFamily: '"Anton", sans-serif' }}
            >
              HIRE ME
            </h2>

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inq-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                    Your Name
                  </label>
                  <input
                    id="inq-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Alex Rivera"
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 focus:border-[#1964c4] focus:outline-none"
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-red-700 font-medium">{errors.name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="inq-email" className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                    Email
                  </label>
                  <input
                    id="inq-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="alex@brand.com"
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 focus:border-[#1964c4] focus:outline-none"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-700 font-medium">{errors.email}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inq-scope" className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                    Deliverable
                  </label>
                  <select
                    id="inq-scope"
                    value={form.scope}
                    onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 bg-white focus:border-[#1964c4] focus:outline-none"
                  >
                    {INQUIRY_DELIVERABLES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inq-timeline" className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                    Timeline
                  </label>
                  <input
                    id="inq-timeline"
                    type="text"
                    value={form.timeline}
                    onChange={(e) => setForm((f) => ({ ...f, timeline: e.target.value }))}
                    placeholder="e.g. 2 weeks, next month, flexible..."
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 focus:border-[#1964c4] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inq-brief" className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                  Project Brief
                </label>
                <textarea
                  id="inq-brief"
                  rows={3}
                  value={form.brief}
                  onChange={(e) => setForm((f) => ({ ...f, brief: e.target.value }))}
                  placeholder="Share goals, visual references, or launch dates..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 focus:border-[#1964c4] focus:outline-none resize-none"
                />
                {errors.brief && (
                  <p className="mt-1 text-xs text-red-700 font-medium">{errors.brief}</p>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:text-[#0d0f0e] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#1b4b6e] text-white hover:bg-[#2b6b94] transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send inquiry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
