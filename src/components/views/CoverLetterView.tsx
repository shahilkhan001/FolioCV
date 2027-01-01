import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, FileDown, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { CoverLetterDraft, CoverLetterTone, ResumeProfile } from '../../types/resume';
import { exportCoverLetterToDocx } from '../../utils/docxExport';
import { exportCoverLetterToPdf } from '../../utils/pdfExport';
import { cleanCoverLetterSignOff } from '../../utils/resumeHelpers';

const STORAGE_KEY_COVER_MOBILE_MODE = 'foliocv.coverMobileMode.v1';

interface Props {
  profiles: ResumeProfile[];
  activeProfile: ResumeProfile;
  draft: CoverLetterDraft;
  onChangeDraft: (next: CoverLetterDraft) => void;
  onNotify: (msg: string) => void;
}

export const CoverLetterView: React.FC<Props> = ({
  profiles,
  activeProfile,
  draft,
  onChangeDraft,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [docxBusy, setDocxBusy] = useState(false);
  const [mobileMode, setMobileMode] = useState<'write' | 'preview'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COVER_MOBILE_MODE);
      if (saved === 'write' || saved === 'preview') return saved;
    } catch {
      // ignore
    }
    return 'write';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COVER_MOBILE_MODE, mobileMode);
    } catch {
      // ignore
    }
  }, [mobileMode]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === draft.resumeId) || activeProfile,
    [profiles, draft.resumeId, activeProfile]
  );

  const update = (patch: Partial<CoverLetterDraft>) => {
    onChangeDraft({ ...draft, ...patch });
  };

  const handleGenerate = async () => {
    if (draft.jobDescription.trim().length < 25) {
      setError('Enter a job description (at least 25 characters) to draft a tailored letter.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/cover-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: selectedProfile.content,
          company: draft.company.trim(),
          role: draft.role.trim(),
          recipient: draft.recipient.trim(),
          tone: draft.tone,
          jobDescription: draft.jobDescription.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not generate cover letter.');
        return;
      }
      const l = data.letter || {};
      update({
        subject: String(l.subject || `Application for ${draft.role || 'Open Role'}`),
        greeting: String(l.greeting || `Dear ${draft.recipient || 'Hiring Manager'},`),
        bodyParagraphs: Array.isArray(l.bodyParagraphs)
          ? l.bodyParagraphs.map((x: unknown) => String(x))
          : [],
        signOff: cleanCoverLetterSignOff(
          String(l.signOff || 'Sincerely,'),
          selectedProfile.content.basics.fullName || ''
        ),
      });
      setMobileMode('preview');
      onNotify('Generated tailored cover letter.');
    } catch {
      setError('Unable to reach the cover letter service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyPlainText = async () => {
    const full = [
      draft.subject ? `Subject: ${draft.subject}\n` : '',
      draft.greeting,
      '',
      ...draft.bodyParagraphs.filter((p) => p.trim()).map((p) => `${p.trim()}\n`),
      draft.signOff,
      selectedProfile.content.basics.fullName || '',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(full.trim());
      onNotify('Copied cover letter to clipboard.');
    } catch {
      onNotify('Could not copy automatically — select text directly on the letter.');
    }
  };

  const handleDownloadPdf = () => {
    try {
      exportCoverLetterToPdf(draft, selectedProfile);
      onNotify('Downloaded cover letter PDF.');
    } catch {
      onNotify('Could not export cover letter PDF.');
    }
  };

  const handleDownloadDocx = async () => {
    setDocxBusy(true);
    try {
      await exportCoverLetterToDocx(draft, selectedProfile);
      onNotify('Downloaded cover letter DOCX.');
    } catch {
      onNotify('Could not export cover letter DOCX.');
    } finally {
      setDocxBusy(false);
    }
  };

  const today = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const accent = selectedProfile.settings.accentColor || '#1D4ED8';

  return (
    <div className="flex-1 flex flex-col lg:flex-row lg:h-[calc(100vh-56px)] lg:overflow-hidden bg-[#EAECEF] pb-20 lg:pb-0">
      {/* Mobile Write / Preview Segmented Bar */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-3 shrink-0">
        <span className="text-xs font-semibold text-slate-900 truncate">Cover Letter</span>
        <div className="flex items-center p-0.5 bg-slate-100 rounded-md shrink-0">
          <button
            type="button"
            onClick={() => setMobileMode('write')}
            className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap ${
              mobileMode === 'write' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
            }`}
          >
            Write
          </button>
          <button
            type="button"
            onClick={() => setMobileMode('preview')}
            className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap ${
              mobileMode === 'preview' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-slate-600'
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Left Controls Pane */}
      <aside
        className={`w-full lg:w-[440px] shrink-0 bg-white border-r border-slate-200 p-4 sm:p-5 space-y-4 lg:overflow-y-auto studio-scroll ${
          mobileMode === 'preview' ? 'hidden lg:block' : 'block'
        }`}
      >
        <div>
          <h1 className="text-lg font-bold text-slate-950">Cover Letter Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Drafts a tailored letter grounded strictly in your selected resume profile. Include optional instructions alongside the job description to control length or emphasis.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Linked Resume Profile
            </label>
            <select
              value={selectedProfile.id}
              onChange={(e) => update({ resumeId: e.target.value })}
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Company</label>
              <input
                type="text"
                value={draft.company}
                onChange={(e) => update({ company: e.target.value })}
                placeholder="e.g., Atlassian"
                className="w-full rounded-md border border-slate-200 px-2.5 py-2 sm:py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Target Role</label>
              <input
                type="text"
                value={draft.role}
                onChange={(e) => update({ role: e.target.value })}
                placeholder="e.g., SDE Intern / Junior Dev"
                className="w-full rounded-md border border-slate-200 px-2.5 py-2 sm:py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Recipient (optional)
            </label>
            <input
              type="text"
              value={draft.recipient}
              onChange={(e) => update({ recipient: e.target.value })}
              placeholder="Hiring Manager / Engineering Recruiter"
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tone</label>
            <div className="inline-flex p-1 bg-slate-100 rounded-md w-full">
              {([
                { id: 'fresher', label: 'Fresher' },
                { id: 'professional', label: 'Professional' },
                { id: 'confident', label: 'Confident' },
              ] as { id: CoverLetterTone; label: string }[]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update({ tone: opt.id })}
                  className={`flex-1 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                    draft.tone === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Job Description &amp; Optional Notes
            </label>
            <textarea
              rows={6}
              value={draft.jobDescription}
              onChange={(e) => update({ jobDescription: e.target.value })}
              placeholder="Paste the full job description. You may also append brief instructions—for example, 'Limit to 150 words' or 'Emphasize distributed systems coursework'."
              className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs leading-relaxed resize-y focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Drafting tailored cover letter...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Cover Letter
              </>
            )}
          </button>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
              {error}
            </p>
          )}
        </div>
      </aside>

      {/* Right Editable Letterhead Preview */}
      <section
        className={`flex-1 p-3 sm:p-8 lg:overflow-y-auto studio-scroll flex-col items-center ${
          mobileMode === 'write' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="w-full max-w-[720px] mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">
            Select any paragraph below to edit inline before exporting.
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={copyPlainText}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            <button
              type="button"
              disabled={docxBusy}
              onClick={handleDownloadDocx}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              {docxBusy ? 'Building...' : 'DOCX'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        <div className="w-full max-w-[720px] bg-white border border-slate-200 rounded-lg sm:rounded-none shadow-[0_1px_3px_rgba(15,23,42,0.06),0_12px_32px_rgba(15,23,42,0.07)] px-5 py-6 sm:px-12 sm:py-10 space-y-4 sm:space-y-5">
          {/* Letterhead */}
          <div className="pb-4 border-b-2" style={{ borderColor: accent }}>
            <h2 className="text-2xl font-bold text-slate-950 tracking-tight">
              {selectedProfile.content.basics.fullName || 'Your Name'}
            </h2>
            {selectedProfile.content.basics.headline && (
              <p className="text-xs font-semibold mt-0.5" style={{ color: accent }}>
                {selectedProfile.content.basics.headline}
              </p>
            )}
            <p className="text-xs text-slate-600 mt-1.5">
              {[
                selectedProfile.content.basics.email,
                selectedProfile.content.basics.phone,
                selectedProfile.content.basics.location,
              ]
                .filter(Boolean)
                .join('  ·  ')}
            </p>
          </div>

          <div className="text-xs text-slate-500 space-y-1">
            <div>{today}</div>
            {draft.recipient && <div className="text-slate-800 pt-2">{draft.recipient}</div>}
            {draft.company && (
              <div className="text-slate-900 font-semibold">{draft.company}</div>
            )}
          </div>

          <input
            type="text"
            value={draft.subject}
            onChange={(e) => update({ subject: e.target.value })}
            placeholder="Subject: Application for ..."
            className="w-full text-sm font-semibold text-slate-950 border-b border-transparent hover:border-slate-200 focus:border-[#1D4ED8] focus:outline-none py-1"
          />

          <input
            type="text"
            value={draft.greeting}
            onChange={(e) => update({ greeting: e.target.value })}
            className="w-full text-sm text-slate-800 border-b border-transparent hover:border-slate-200 focus:border-[#1D4ED8] focus:outline-none py-0.5"
          />

          <div className="space-y-3">
            {draft.bodyParagraphs.map((para, idx) => (
              <div key={idx} className="group relative">
                <textarea
                  rows={Math.max(3, Math.ceil(para.length / 82))}
                  value={para}
                  onChange={(e) => {
                    const next = draft.bodyParagraphs.map((old, i) =>
                      i === idx ? e.target.value : old
                    );
                    update({ bodyParagraphs: next });
                  }}
                  className="w-full text-sm text-slate-800 leading-relaxed resize-y border border-transparent hover:border-slate-200 focus:border-[#1D4ED8] focus:outline-none rounded p-1.5 -mx-1.5 pr-7"
                />
                {draft.bodyParagraphs.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove paragraph"
                    onClick={() =>
                      update({
                        bodyParagraphs: draft.bodyParagraphs.filter((_, i) => i !== idx),
                      })
                    }
                    className="absolute top-1.5 right-0 p-1 text-slate-300 hover:text-red-600 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => update({ bodyParagraphs: [...draft.bodyParagraphs, ''] })}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add paragraph
            </button>
          </div>

          <div className="pt-2 space-y-1">
            <input
              type="text"
              value={draft.signOff}
              onChange={(e) => update({ signOff: e.target.value })}
              className="w-full text-sm text-slate-800 focus:outline-none"
            />
            <div className="text-sm font-bold text-slate-950 pt-1">
              {selectedProfile.content.basics.fullName || 'Your Name'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
