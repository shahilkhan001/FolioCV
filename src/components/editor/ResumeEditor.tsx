import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PolishOption,
  ResumeProfile,
  SectionKey,
} from '../../types/resume';
import { makeId, sanitizeBulletsBlock, sanitizePastedLine } from '../../utils/resumeHelpers';

interface Props {
  profile: ResumeProfile;
  onChange: (next: ResumeProfile) => void;
  expandedSection: SectionKey | 'basics' | null;
  onExpandSection: (section: SectionKey | 'basics' | null) => void;
  onNotify: (msg: string) => void;
}

const SECTION_LABELS: Record<SectionKey, string> = {
  summary: 'Summary / Objective',
  skills: 'Technical Skills',
  experience: 'Relevant Experience',
  projects: 'Projects',
  education: 'Education & CGPA',
  certificates: 'Certificates',
  achievements: 'Achievements & Profiles',
  custom: 'Custom Sections',
  personal: 'Personal Details (Gov / PSU)',
  declaration: 'Declaration (Gov / PSU)',
};

const inputClass =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none';
const labelClass = 'block text-xs font-medium text-slate-600 mb-1';

export const ResumeEditor: React.FC<Props> = ({
  profile,
  onChange,
  expandedSection,
  onExpandSection,
  onNotify,
}) => {
  const { content, settings } = profile;
  const hiddenSet = new Set(settings.hiddenSections);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [polishingTarget, setPolishingTarget] = useState<{
    section: 'experience' | 'projects';
    itemId: string;
    bulletIndex: number;
  } | null>(null);
  const [polishLoading, setPolishLoading] = useState(false);
  const [polishError, setPolishError] = useState('');
  const [polishOptions, setPolishOptions] = useState<PolishOption[]>([]);
  const [dragSectionKey, setDragSectionKey] = useState<SectionKey | null>(null);
  const [dragOverSectionKey, setDragOverSectionKey] = useState<SectionKey | null>(null);

  const dropSectionOnto = (targetKey: SectionKey) => {
    if (!dragSectionKey || dragSectionKey === targetKey) return;
    const nextOrder = [...settings.sectionOrder];
    const fromIdx = nextOrder.indexOf(dragSectionKey);
    const toIdx = nextOrder.indexOf(targetKey);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: { ...settings, sectionOrder: nextOrder },
    });
    setDragSectionKey(null);
    setDragOverSectionKey(null);
    onNotify('Reordered resume sections.');
  };

  const updateContent = (patch: Partial<ResumeProfile['content']>) => {
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      content: { ...content, ...patch },
    });
  };

  const updateBasics = (patch: Partial<ResumeProfile['content']['basics']>) => {
    updateContent({ basics: { ...content.basics, ...patch } });
  };

  const toggleSectionVisibility = (key: SectionKey, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextHidden = hiddenSet.has(key)
      ? settings.hiddenSections.filter((s) => s !== key)
      : [...settings.hiddenSections, key];
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: { ...settings, hiddenSections: nextHidden },
    });
  };

  const moveSection = (key: SectionKey, dir: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = settings.sectionOrder.indexOf(key);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= settings.sectionOrder.length) return;
    const nextOrder = [...settings.sectionOrder];
    [nextOrder[idx], nextOrder[swapIdx]] = [nextOrder[swapIdx], nextOrder[idx]];
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: { ...settings, sectionOrder: nextOrder },
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select a JPG, PNG, or WebP photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize & center-crop to crisp passport 35:45 aspect ratio (~280x360 JPEG)
        const targetW = 280;
        const targetH = 360;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);

        const imgAspect = img.width / img.height;
        const targetAspect = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgAspect > targetAspect) {
          sw = img.height * targetAspect;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetAspect;
          sy = Math.max(0, (img.height - sh) * 0.2); // keep headroom
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', 0.84);
        updateBasics({ photoUrl: compressed, showPhoto: true });
        onNotify('Passport-size photo cropped & added.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePolishBullet = async (
    section: 'experience' | 'projects',
    itemId: string,
    bulletIndex: number,
    bulletText: string,
    contextLabel: string
  ) => {
    if (bulletText.trim().length < 6) {
      onNotify('Enter a brief bullet point before requesting refinements.');
      return;
    }
    setPolishingTarget({ section, itemId, bulletIndex });
    setPolishLoading(true);
    setPolishError('');
    setPolishOptions([]);
    try {
      const resp = await fetch('/api/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bullet: bulletText,
          roleContext: contextLabel,
          sectionType: section,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPolishError(data.error || 'Could not polish bullet.');
      } else {
        setPolishOptions(Array.isArray(data.options) ? data.options : []);
      }
    } catch {
      setPolishError('Unable to reach the refinement service. Please try again.');
    } finally {
      setPolishLoading(false);
    }
  };

  const applyPolishedBullet = (newText: string) => {
    if (!polishingTarget) return;
    const { section, itemId, bulletIndex } = polishingTarget;
    if (section === 'experience') {
      updateContent({
        experience: content.experience.map((exp) =>
          exp.id === itemId
            ? {
                ...exp,
                bullets: exp.bullets.map((b, i) => (i === bulletIndex ? newText : b)),
              }
            : exp
        ),
      });
    } else {
      updateContent({
        projects: content.projects.map((p) =>
          p.id === itemId
            ? {
                ...p,
                bullets: p.bullets.map((b, i) => (i === bulletIndex ? newText : b)),
              }
            : p
        ),
      });
    }
    setPolishingTarget(null);
    setPolishOptions([]);
    onNotify('Bullet updated.');
  };

  const renderHeaderRow = (
    key: SectionKey | 'basics',
    title: string,
    count?: number,
    reorderable = true
  ) => {
    const isExpanded = expandedSection === key;
    const isHidden = key !== 'basics' && hiddenSet.has(key);
    const idx = key !== 'basics' ? settings.sectionOrder.indexOf(key) : -1;

    const isDragOver = key !== 'basics' && dragOverSectionKey === key && dragSectionKey !== key;

    return (
      <div
        draggable={key !== 'basics' && reorderable}
        onDragStart={() => key !== 'basics' && setDragSectionKey(key)}
        onDragOver={(e) => {
          if (key !== 'basics' && reorderable) {
            e.preventDefault();
            setDragOverSectionKey(key);
          }
        }}
        onDragLeave={() => key !== 'basics' && setDragOverSectionKey(null)}
        onDrop={(e) => {
          if (key !== 'basics' && reorderable) {
            e.preventDefault();
            dropSectionOnto(key);
          }
        }}
        onDragEnd={() => {
          setDragSectionKey(null);
          setDragOverSectionKey(null);
        }}
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer select-none border-b border-slate-100 hover:bg-slate-50 ${
          isExpanded ? 'bg-slate-50' : 'bg-white'
        } ${isDragOver ? 'border-t-2 border-t-[#1D4ED8] bg-blue-50/40' : ''}`}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => onExpandSection(isExpanded ? null : key)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onExpandSection(isExpanded ? null : key);
          }
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {key !== 'basics' && reorderable && (
            <GripVertical className="w-3.5 h-3.5 text-slate-300 hover:text-slate-600 cursor-grab shrink-0" />
          )}
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          )}
          <span
            className={`text-sm font-semibold truncate ${
              isHidden ? 'text-slate-400 line-through' : 'text-slate-900'
            }`}
          >
            {title}
          </span>
          {typeof count === 'number' && count > 0 && (
            <span className="text-xs text-slate-400 tabular-nums shrink-0">{count}</span>
          )}
        </div>
        {key !== 'basics' && (
          <div className="flex items-center gap-0.5 shrink-0">
            {reorderable && (
              <>
                <button
                  type="button"
                  aria-label={`Move ${title} up`}
                  disabled={idx <= 0}
                  onClick={(e) => moveSection(key, -1, e)}
                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 rounded"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${title} down`}
                  disabled={idx === settings.sectionOrder.length - 1}
                  onClick={(e) => moveSection(key, 1, e)}
                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 rounded"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={isHidden ? `Show ${title}` : `Hide ${title}`}
              title={isHidden ? 'Show on resume' : 'Hide from resume'}
              onClick={(e) => toggleSectionVisibility(key, e)}
              className={`p-1 rounded ${
                isHidden ? 'text-slate-400 hover:text-slate-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderPolishTray = (
    section: 'experience' | 'projects',
    itemId: string,
    bulletIndex: number
  ) => {
    const active =
      polishingTarget &&
      polishingTarget.section === section &&
      polishingTarget.itemId === itemId &&
      polishingTarget.bulletIndex === bulletIndex;
    if (!active) return null;

    return (
      <div className="mt-1.5 rounded-md border border-blue-200 bg-blue-50/50 p-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            AI Bullet Variations
          </span>
          <button
            type="button"
            onClick={() => setPolishingTarget(null)}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        {polishLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-600 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
            Refining phrasing...
          </div>
        )}
        {polishError && <p className="text-xs text-red-700">{polishError}</p>}
        {!polishLoading && polishOptions.length > 0 && (
          <div className="space-y-2">
            {polishOptions.map((opt, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded p-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">{opt.style}</span>
                  <button
                    type="button"
                    onClick={() => applyPolishedBullet(opt.text)}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
                  >
                    Use this
                  </button>
                </div>
                <p className="text-slate-700 leading-snug">{opt.text}</p>
                <p className="text-[11px] text-slate-500">{opt.rationale}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="divide-y divide-slate-200 bg-white">
      {/* Basics & Passport Photo */}
      <div>
        {renderHeaderRow('basics', 'Contact & Header', undefined, false)}
        {expandedSection === 'basics' && (
          <div className="p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={labelClass}>Full Name</label>
                <input
                  type="text"
                  value={content.basics.fullName}
                  onChange={(e) => updateBasics({ fullName: e.target.value })}
                  placeholder="e.g., Aarav Sharma"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Headline / Target Role</label>
                <input
                  type="text"
                  value={content.basics.headline}
                  onChange={(e) => updateBasics({ headline: e.target.value })}
                  placeholder="e.g., B.Tech CSE | Full Stack Developer"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  value={content.basics.email}
                  onChange={(e) => updateBasics({ email: e.target.value })}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  type="tel"
                  value={content.basics.phone}
                  onChange={(e) => updateBasics({ phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Location</label>
                <input
                  type="text"
                  value={content.basics.location}
                  onChange={(e) => updateBasics({ location: e.target.value })}
                  placeholder="City, State"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Passport-Size Photo Control */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  Passport-Size Photo (Gov / PSU & Optional)
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={content.basics.showPhoto || settings.templateId === 'gov-psu-photo'}
                    disabled={settings.templateId === 'gov-psu-photo'}
                    onChange={(e) => updateBasics({ showPhoto: e.target.checked })}
                    className="rounded border-slate-300 text-[#1D4ED8]"
                  />
                  Show on CV
                </label>
              </div>
              <div className="flex items-center gap-3">
                {content.basics.photoUrl ? (
                  <img
                    src={content.basics.photoUrl}
                    alt="Applicant portrait preview"
                    className="w-12 h-[60px] object-cover object-top rounded border border-slate-300 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-[60px] rounded border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                    <Camera className="w-4 h-4" />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {content.basics.photoUrl ? 'Replace Photo' : 'Upload Photo'}
                  </button>
                  {content.basics.photoUrl && (
                    <button
                      type="button"
                      onClick={() => updateBasics({ photoUrl: '', showPhoto: false })}
                      className="text-xs text-red-600 hover:underline px-1.5"
                    >
                      Remove
                    </button>
                  )}
                  <p className="w-full text-[11px] text-slate-500">
                    Automatically cropped to a 35 × 45 mm passport aspect ratio.
                  </p>
                </div>
              </div>
            </div>

            {/* Profile Links */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Profile Links</span>
                <button
                  type="button"
                  onClick={() =>
                    updateBasics({
                      links: [
                        ...content.basics.links,
                        { id: makeId('lnk'), label: '', url: '', type: 'github' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add link
                </button>
              </div>
              {content.basics.links.map((lnk) => (
                <div
                  key={lnk.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-1.5 items-center p-2.5 sm:p-0 rounded-md sm:rounded-none border border-slate-100 sm:border-0 bg-slate-50/50 sm:bg-transparent"
                >
                  <div className="flex items-center gap-2 sm:contents">
                    <select
                      value={lnk.type}
                      onChange={(e) =>
                        updateBasics({
                          links: content.basics.links.map((x) =>
                            x.id === lnk.id
                              ? { ...x, type: e.target.value as typeof lnk.type }
                              : x
                          ),
                        })
                      }
                      className="flex-1 sm:col-span-3 rounded-md border border-slate-200 px-2 py-1.5 text-xs bg-white"
                    >
                      <option value="linkedin">LinkedIn</option>
                      <option value="github">GitHub</option>
                      <option value="portfolio">Portfolio</option>
                      <option value="leetcode">LeetCode</option>
                      <option value="other">Other</option>
                    </select>
                    <button
                      type="button"
                      aria-label="Remove link"
                      onClick={() =>
                        updateBasics({
                          links: content.basics.links.filter((x) => x.id !== lnk.id),
                        })
                      }
                      className="sm:hidden p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Display text (github.com/user)"
                    value={lnk.label}
                    onChange={(e) =>
                      updateBasics({
                        links: content.basics.links.map((x) =>
                          x.id === lnk.id
                            ? { ...x, label: e.target.value, url: x.url || e.target.value }
                            : x
                        ),
                      })
                    }
                    className="sm:col-span-4 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="https://..."
                    value={lnk.url}
                    onChange={(e) =>
                      updateBasics({
                        links: content.basics.links.map((x) =>
                          x.id === lnk.id ? { ...x, url: e.target.value } : x
                        ),
                      })
                    }
                    className="sm:col-span-4 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    aria-label="Remove link"
                    onClick={() =>
                      updateBasics({
                        links: content.basics.links.filter((x) => x.id !== lnk.id),
                      })
                    }
                    className="hidden sm:flex sm:col-span-1 justify-center text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Ordered Content Sections */}
      {settings.sectionOrder.map((key) => {
        const isExpanded = expandedSection === key;

        if (key === 'summary') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key])}
              {isExpanded && (
                <div className="p-4">
                  <label className={labelClass}>Professional summary or objective (2–3 concise sentences)</label>
                  <textarea
                    rows={4}
                    value={content.summary}
                    onChange={(e) => updateContent({ summary: e.target.value })}
                    onPaste={(e) => {
                      e.preventDefault();
                      const clean = sanitizePastedLine(e.clipboardData.getData('text'));
                      const target = e.currentTarget;
                      const start = target.selectionStart;
                      const end = target.selectionEnd;
                      const next =
                        content.summary.slice(0, start) + clean + content.summary.slice(end);
                      updateContent({ summary: next });
                    }}
                    placeholder="Summarize your core focus, technical strengths, and measurable impact."
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {content.summary.trim().split(/\s+/).filter(Boolean).length} words
                  </p>
                </div>
              )}
            </div>
          );
        }

        if (key === 'skills') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.skillGroups.length)}
              {isExpanded && (
                <div className="p-4 space-y-3">
                  {content.skillGroups.map((group) => (
                    <div key={group.id} className="space-y-1.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={group.category}
                          placeholder="Category (e.g., Languages)"
                          onChange={(e) =>
                            updateContent({
                              skillGroups: content.skillGroups.map((g) =>
                                g.id === group.id ? { ...g, category: e.target.value } : g
                              ),
                            })
                          }
                          className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateContent({
                              skillGroups: content.skillGroups.map((g) =>
                                g.id === group.id ? { ...g, visible: !g.visible } : g
                              ),
                            })
                          }
                          className="p-1 text-slate-400 hover:text-slate-800"
                          title={group.visible ? 'Hide category' : 'Show category'}
                        >
                          {group.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateContent({
                              skillGroups: content.skillGroups.filter((g) => g.id !== group.id),
                            })
                          }
                          className="p-1 text-slate-400 hover:text-red-600"
                          aria-label="Delete skill category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={group.items.join(', ')}
                        placeholder="Comma-separated: C++, Java, React.js, SQL"
                        onChange={(e) =>
                          updateContent({
                            skillGroups: content.skillGroups.map((g) =>
                              g.id === group.id
                                ? {
                                    ...g,
                                    items: e.target.value
                                      .split(',')
                                      .map((s) => s.trimStart())
                                      .filter((s, i, arr) => s.length > 0 || i === arr.length - 1),
                                  }
                                : g
                            ),
                          })
                        }
                        onBlur={(e) =>
                          updateContent({
                            skillGroups: content.skillGroups.map((g) =>
                              g.id === group.id
                                ? {
                                    ...g,
                                    items: e.target.value
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  }
                                : g
                            ),
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        skillGroups: [
                          ...content.skillGroups,
                          { id: makeId('sk'), category: 'New Category', items: [], visible: true },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add skill category
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'experience') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.experience.length)}
              {isExpanded && (
                <div className="p-4 space-y-5">
                  {content.experience.map((exp) => (
                    <div key={exp.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {exp.company || 'New Experience'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateContent({
                                experience: content.experience.map((x) =>
                                  x.id === exp.id ? { ...x, visible: !x.visible } : x
                                ),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-slate-800"
                          >
                            {exp.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateContent({
                                experience: content.experience.filter((x) => x.id !== exp.id),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Company / Organization"
                          value={exp.company}
                          onChange={(e) =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, company: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Role / Title"
                          value={exp.role}
                          onChange={(e) =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, role: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Location / Remote"
                          value={exp.location}
                          onChange={(e) =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, location: e.target.value } : x
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                        <input
                          type="text"
                          placeholder="Start (e.g., May 2026)"
                          value={exp.startDate}
                          onChange={(e) =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, startDate: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="End (e.g., Present)"
                          value={exp.endDate}
                          onChange={(e) =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, endDate: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="space-y-0.5">
                          <span className="block text-[11px] font-medium text-slate-600">
                            Key Achievements &amp; Responsibilities
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            Paste multiple lines to split automatically into clean bullets.
                          </span>
                        </div>
                        {exp.bullets.map((b, bIdx) => (
                          <div key={bIdx}>
                            <div className="flex items-start gap-1.5">
                              <textarea
                                rows={2}
                                value={b}
                                onChange={(e) =>
                                  updateContent({
                                    experience: content.experience.map((x) =>
                                      x.id === exp.id
                                        ? {
                                            ...x,
                                            bullets: x.bullets.map((old, i) =>
                                              i === bIdx ? e.target.value : old
                                            ),
                                          }
                                        : x
                                    ),
                                  })
                                }
                                onPaste={(e) => {
                                  const pasted = e.clipboardData.getData('text');
                                  if (pasted.includes('\n')) {
                                    e.preventDefault();
                                    const lines = sanitizeBulletsBlock(pasted);
                                    if (lines.length === 0) return;
                                    updateContent({
                                      experience: content.experience.map((x) => {
                                        if (x.id !== exp.id) return x;
                                        const next = [...x.bullets];
                                        next.splice(bIdx, 1, ...lines);
                                        return { ...x, bullets: next };
                                      }),
                                    });
                                    onNotify(`Cleaned and added ${lines.length} bullets.`);
                                  }
                                }}
                                className={`${inputClass} flex-1 text-xs leading-snug resize-y`}
                              />
                              <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                                <button
                                  type="button"
                                  title="Polish bullet with AI"
                                  onClick={() =>
                                    handlePolishBullet(
                                      'experience',
                                      exp.id,
                                      bIdx,
                                      b,
                                      `${exp.role} at ${exp.company}`
                                    )
                                  }
                                  className="p-1.5 text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete bullet"
                                  onClick={() =>
                                    updateContent({
                                      experience: content.experience.map((x) =>
                                        x.id === exp.id
                                          ? {
                                              ...x,
                                              bullets: x.bullets.filter((_, i) => i !== bIdx),
                                            }
                                          : x
                                      ),
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {renderPolishTray('experience', exp.id, bIdx)}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateContent({
                              experience: content.experience.map((x) =>
                                x.id === exp.id ? { ...x, bullets: [...x.bullets, ''] } : x
                              ),
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add bullet
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        experience: [
                          ...content.experience,
                          {
                            id: makeId('exp'),
                            company: '',
                            role: '',
                            location: '',
                            startDate: '',
                            endDate: '',
                            bullets: [''],
                            visible: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add experience
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'projects') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.projects.length)}
              {isExpanded && (
                <div className="p-4 space-y-5">
                  {content.projects.map((proj) => (
                    <div key={proj.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {proj.title || 'New Project'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateContent({
                                projects: content.projects.map((p) =>
                                  p.id === proj.id ? { ...p, visible: !p.visible } : p
                                ),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-slate-800"
                          >
                            {proj.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateContent({
                                projects: content.projects.filter((p) => p.id !== proj.id),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Project Title"
                          value={proj.title}
                          onChange={(e) =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id ? { ...p, title: e.target.value } : p
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                        <input
                          type="text"
                          placeholder="Tech Stack (React, Node.js, SQL)"
                          value={proj.techStack}
                          onChange={(e) =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id ? { ...p, techStack: e.target.value } : p
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Date (e.g., Jan – Mar 2026)"
                          value={proj.dateRange}
                          onChange={(e) =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id ? { ...p, dateRange: e.target.value } : p
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Link label (github.com/...)"
                          value={proj.linkLabel}
                          onChange={(e) =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id
                                  ? { ...p, linkLabel: e.target.value, linkUrl: p.linkUrl || e.target.value }
                                  : p
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Full URL (https://...)"
                          value={proj.linkUrl}
                          onChange={(e) =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id ? { ...p, linkUrl: e.target.value } : p
                              ),
                            })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div className="space-y-2">
                        {proj.bullets.map((b, bIdx) => (
                          <div key={bIdx}>
                            <div className="flex items-start gap-1.5">
                              <textarea
                                rows={2}
                                value={b}
                                onChange={(e) =>
                                  updateContent({
                                    projects: content.projects.map((p) =>
                                      p.id === proj.id
                                        ? {
                                            ...p,
                                            bullets: p.bullets.map((old, i) =>
                                              i === bIdx ? e.target.value : old
                                            ),
                                          }
                                        : p
                                    ),
                                  })
                                }
                                onPaste={(e) => {
                                  const pasted = e.clipboardData.getData('text');
                                  if (pasted.includes('\n')) {
                                    e.preventDefault();
                                    const lines = sanitizeBulletsBlock(pasted);
                                    if (lines.length === 0) return;
                                    updateContent({
                                      projects: content.projects.map((p) => {
                                        if (p.id !== proj.id) return p;
                                        const next = [...p.bullets];
                                        next.splice(bIdx, 1, ...lines);
                                        return { ...p, bullets: next };
                                      }),
                                    });
                                    onNotify(`Cleaned and added ${lines.length} bullets.`);
                                  }
                                }}
                                className={`${inputClass} flex-1 text-xs leading-snug resize-y`}
                              />
                              <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                                <button
                                  type="button"
                                  title="Polish bullet with AI"
                                  onClick={() =>
                                    handlePolishBullet(
                                      'projects',
                                      proj.id,
                                      bIdx,
                                      b,
                                      `${proj.title} (${proj.techStack})`
                                    )
                                  }
                                  className="p-1.5 text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete bullet"
                                  onClick={() =>
                                    updateContent({
                                      projects: content.projects.map((p) =>
                                        p.id === proj.id
                                          ? {
                                              ...p,
                                              bullets: p.bullets.filter((_, i) => i !== bIdx),
                                            }
                                          : p
                                      ),
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {renderPolishTray('projects', proj.id, bIdx)}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateContent({
                              projects: content.projects.map((p) =>
                                p.id === proj.id ? { ...p, bullets: [...p.bullets, ''] } : p
                              ),
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add bullet
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        projects: [
                          ...content.projects,
                          {
                            id: makeId('proj'),
                            title: '',
                            techStack: '',
                            dateRange: '',
                            linkLabel: '',
                            linkUrl: '',
                            bullets: [''],
                            visible: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add project
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'education') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.education.length)}
              {isExpanded && (
                <div className="p-4 space-y-4">
                  {content.education.map((edu) => (
                    <div key={edu.id} className="space-y-2 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {edu.institution || 'New Education'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateContent({
                              education: content.education.filter((e) => e.id !== edu.id),
                            })
                          }
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Institution / Board"
                          value={edu.institution}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, institution: e.target.value } : x
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                        <input
                          type="text"
                          placeholder="Degree (B.Tech CSE, Class XII...)"
                          value={edu.degree}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, degree: e.target.value } : x
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                        <input
                          type="text"
                          placeholder="Location"
                          value={edu.location}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, location: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Year (2023 – 2027)"
                          value={edu.dateRange}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, dateRange: e.target.value } : x
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="CGPA / % (e.g., 8.7 / 10)"
                          value={edu.score}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, score: e.target.value } : x
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                        <input
                          type="text"
                          placeholder="Optional coursework / honors"
                          value={edu.details}
                          onChange={(e) =>
                            updateContent({
                              education: content.education.map((x) =>
                                x.id === edu.id ? { ...x, details: e.target.value } : x
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        education: [
                          ...content.education,
                          {
                            id: makeId('edu'),
                            institution: '',
                            degree: '',
                            location: '',
                            dateRange: '',
                            score: '',
                            details: '',
                            visible: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add education
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'certificates') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.certificates.length)}
              {isExpanded && (
                <div className="p-4 space-y-3">
                  {content.certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-1.5 items-center p-2.5 sm:p-0 rounded-md sm:rounded-none border border-slate-100 sm:border-0 bg-slate-50/50 sm:bg-transparent"
                    >
                      <div className="flex items-center gap-2 sm:contents">
                        <input
                          type="text"
                          placeholder="Certificate title"
                          value={cert.title}
                          onChange={(e) =>
                            updateContent({
                              certificates: content.certificates.map((c) =>
                                c.id === cert.id ? { ...c, title: e.target.value } : c
                              ),
                            })
                          }
                          className="flex-1 sm:col-span-5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          aria-label="Delete certificate"
                          onClick={() =>
                            updateContent({
                              certificates: content.certificates.filter((c) => c.id !== cert.id),
                            })
                          }
                          className="sm:hidden p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:contents">
                        <input
                          type="text"
                          placeholder="Issuer"
                          value={cert.issuer}
                          onChange={(e) =>
                            updateContent({
                              certificates: content.certificates.map((c) =>
                                c.id === cert.id ? { ...c, issuer: e.target.value } : c
                              ),
                            })
                          }
                          className="sm:col-span-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Month Year"
                          value={cert.date}
                          onChange={(e) =>
                            updateContent({
                              certificates: content.certificates.map((c) =>
                                c.id === cert.id ? { ...c, date: e.target.value } : c
                              ),
                            })
                          }
                          className="sm:col-span-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="Delete certificate"
                        onClick={() =>
                          updateContent({
                            certificates: content.certificates.filter((c) => c.id !== cert.id),
                          })
                        }
                        className="hidden sm:flex sm:col-span-1 justify-center text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        certificates: [
                          ...content.certificates,
                          {
                            id: makeId('cert'),
                            title: '',
                            issuer: '',
                            date: '',
                            credentialUrl: '',
                            visible: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add certificate
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'achievements') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key], content.achievements.length)}
              {isExpanded && (
                <div className="p-4 space-y-2">
                  {content.achievements.map((ach) => (
                    <div key={ach.id} className="flex items-start gap-1.5">
                      <textarea
                        rows={2}
                        value={ach.text}
                        placeholder="Awards, competitive programming ratings, publications, or honors..."
                        onChange={(e) =>
                          updateContent({
                            achievements: content.achievements.map((a) =>
                              a.id === ach.id ? { ...a, text: e.target.value } : a
                            ),
                          })
                        }
                        className={`${inputClass} flex-1 text-xs resize-y`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateContent({
                            achievements: content.achievements.filter((a) => a.id !== ach.id),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 mt-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateContent({
                        achievements: [
                          ...content.achievements,
                          { id: makeId('ach'), text: '', visible: true },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add achievement
                  </button>
                </div>
              )}
            </div>
          );
        }

        if (key === 'personal') {
          const pd = content.basics.personalDetails;
          const updatePd = (patch: Partial<typeof pd>) =>
            updateBasics({ personalDetails: { ...pd, ...patch } });
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key])}
              {isExpanded && (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <p className="sm:col-span-2 text-[11px] text-slate-500">
                    Optional formal details commonly requested by PSU, government, and campus forms.
                  </p>
                  <div>
                    <label className={labelClass}>Father&apos;s Name</label>
                    <input
                      type="text"
                      value={pd.fatherName}
                      onChange={(e) => updatePd({ fatherName: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Date of Birth</label>
                    <input
                      type="text"
                      placeholder="DD Month YYYY"
                      value={pd.dateOfBirth}
                      onChange={(e) => updatePd({ dateOfBirth: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Nationality</label>
                    <input
                      type="text"
                      value={pd.nationality}
                      onChange={(e) => updatePd({ nationality: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Category (optional)</label>
                    <input
                      type="text"
                      value={pd.category}
                      onChange={(e) => updatePd({ category: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Languages Known</label>
                    <input
                      type="text"
                      placeholder="English, Hindi"
                      value={pd.languagesKnown}
                      onChange={(e) => updatePd({ languagesKnown: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Permanent Address</label>
                    <textarea
                      rows={2}
                      value={pd.permanentAddress}
                      onChange={(e) => updatePd({ permanentAddress: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        }

        if (key === 'declaration') {
          return (
            <div key={key}>
              {renderHeaderRow(key, SECTION_LABELS[key])}
              {isExpanded && (
                <div className="p-4 space-y-2.5">
                  <div>
                    <label className={labelClass}>Declaration Statement</label>
                    <textarea
                      rows={3}
                      value={content.declaration.text}
                      onChange={(e) =>
                        updateContent({
                          declaration: { ...content.declaration, text: e.target.value },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelClass}>Place</label>
                      <input
                        type="text"
                        value={content.declaration.place}
                        onChange={(e) =>
                          updateContent({
                            declaration: { ...content.declaration, place: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Date</label>
                      <input
                        type="text"
                        value={content.declaration.date}
                        onChange={(e) =>
                          updateContent({
                            declaration: { ...content.declaration, date: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // Custom sections
        return (
          <div key={key}>
            {renderHeaderRow(key, SECTION_LABELS[key], content.customSections.length)}
            {isExpanded && (
              <div className="p-4 space-y-4">
                {content.customSections.map((sec) => (
                  <div key={sec.id} className="space-y-2 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.title}
                        placeholder="Section heading (e.g., Publications)"
                        onChange={(e) =>
                          updateContent({
                            customSections: content.customSections.map((s) =>
                              s.id === sec.id ? { ...s, title: e.target.value } : s
                            ),
                          })
                        }
                        className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateContent({
                            customSections: content.customSections.filter((s) => s.id !== sec.id),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {sec.items.map((item) => (
                      <div key={item.id} className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="Title"
                          value={item.title}
                          onChange={(e) =>
                            updateContent({
                              customSections: content.customSections.map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.id === item.id ? { ...it, title: e.target.value } : it
                                      ),
                                    }
                                  : s
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Date / Year"
                          value={item.date}
                          onChange={(e) =>
                            updateContent({
                              customSections: content.customSections.map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.id === item.id ? { ...it, date: e.target.value } : it
                                      ),
                                    }
                                  : s
                              ),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="Details or short description"
                          value={item.details}
                          onChange={(e) =>
                            updateContent({
                              customSections: content.customSections.map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.id === item.id ? { ...it, details: e.target.value } : it
                                      ),
                                    }
                                  : s
                              ),
                            })
                          }
                          className={`${inputClass} sm:col-span-2`}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateContent({
                          customSections: content.customSections.map((s) =>
                            s.id === sec.id
                              ? {
                                  ...s,
                                  items: [
                                    ...s.items,
                                    { id: makeId('ci'), title: '', subtitle: '', date: '', details: '' },
                                  ],
                                }
                              : s
                          ),
                        })
                      }
                      className="text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      + Add item
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextHidden = settings.hiddenSections.filter((s) => s !== 'custom');
                    onChange({
                      ...profile,
                      updatedAt: new Date().toISOString(),
                      settings: { ...settings, hiddenSections: nextHidden },
                      content: {
                        ...content,
                        customSections: [
                          ...content.customSections,
                          {
                            id: makeId('cs'),
                            title: 'Publications',
                            visible: true,
                            items: [
                              { id: makeId('ci'), title: '', subtitle: '', date: '', details: '' },
                            ],
                          },
                        ],
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 rounded-md hover:bg-blue-100/70"
                >
                  <Plus className="w-3.5 h-3.5" /> Add custom section
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
