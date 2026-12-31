import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { TEMPLATE_CATALOG } from '../../data/sampleResume';
import { ResumeProfile, TemplateId, TemplateMeta } from '../../types/resume';
import { ResumeTemplateSheet } from '../templates/ResumeTemplates';

interface Props {
  activeProfile: ResumeProfile;
  onSelectTemplate: (templateId: TemplateId) => void;
}

type CategoryFilter = 'all' | 'tech' | 'fresher' | 'photo' | 'global';

function matchesFilter(t: TemplateMeta, f: CategoryFilter): boolean {
  if (f === 'all') return true;
  if (f === 'tech') return ['classic-ats', 'modern-tech', 'latex-swe', 'compact', 'two-column'].includes(t.id);
  if (f === 'fresher') return ['compact', 'fresher-edu', 'classic-ats', 'latex-swe'].includes(t.id);
  if (f === 'photo') return ['gov-psu-photo', 'europass', 'academic', 'executive'].includes(t.id);
  if (f === 'global') return ['europass', 'finance-tabular', 'executive', 'two-column', 'academic'].includes(t.id);
  return true;
}

export const TemplateGalleryView: React.FC<Props> = ({ activeProfile, onSelectTemplate }) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const coreList = useMemo(
    () => TEMPLATE_CATALOG.filter((t) => t.group === 'core' && matchesFilter(t, filter)),
    [filter]
  );
  const extendedList = useMemo(
    () => TEMPLATE_CATALOG.filter((t) => t.group === 'extended' && matchesFilter(t, filter)),
    [filter]
  );

  const renderCard = (tpl: TemplateMeta) => {
    const isCurrent = activeProfile.settings.templateId === tpl.id;
    const preview: ResumeProfile = {
      ...activeProfile,
      settings: {
        ...activeProfile.settings,
        templateId: tpl.id,
        accentColor: tpl.defaultAccent,
        sectionOrder: tpl.defaultSectionOrder,
        hiddenSections:
          tpl.id === 'gov-psu-photo' || tpl.id === 'europass'
            ? ['custom']
            : ['personal', 'declaration', 'custom'],
      },
      content: {
        ...activeProfile.content,
        basics: {
          ...activeProfile.content.basics,
          showPhoto: tpl.supportsPhotoDefault ? true : activeProfile.content.basics.showPhoto,
        },
      },
    };

    return (
      <div
        key={tpl.id}
        className={`rounded-xl sm:rounded-lg border bg-white p-4 flex flex-col gap-3 shadow-[0_1px_2px_rgba(11,18,32,0.03)] hover:shadow-[0_10px_28px_rgba(11,18,32,0.07)] hover:-translate-y-0.5 transition-all duration-150 ${
          isCurrent ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15' : 'border-[#E5E8F0] hover:border-slate-300'
        }`}
      >
        <div
          className="h-[340px] w-full overflow-hidden rounded border border-slate-200 bg-white cursor-pointer flex justify-center"
          onClick={() => onSelectTemplate(tpl.id)}
        >
          <div
            style={{
              transform: 'scale(0.39)',
              transformOrigin: 'top center',
              width: '210mm',
              flexShrink: 0,
            }}
          >
            <ResumeTemplateSheet profile={preview} interactive={false} />
          </div>
        </div>

        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-950">{tpl.name}</h3>
            {isCurrent && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8]">
                <Check className="w-3.5 h-3.5" /> Active
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-slate-500">{tpl.audience}</p>
          <p className="text-xs text-slate-600 leading-relaxed">{tpl.description}</p>
          <p className="text-[11px] text-slate-500 pt-1">
            Best for: {tpl.recommendedFor}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectTemplate(tpl.id)}
          className={`w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg sm:rounded-md transition-colors ${
            isCurrent
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-[#1D4ED8] text-white hover:bg-blue-700'
          }`}
        >
          {isCurrent ? 'Open in Studio' : 'Use This Format'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="flex-1 bg-[#F6F7FB] pb-20 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4 border-b border-slate-200 pb-5 sm:pb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-950 tracking-tight">
              Resume &amp; CV Formats
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Every preview renders live using your active profile. Select a format to apply it in
              the Studio, where sections can be reordered freely.
            </p>
          </div>

          <div className="flex overflow-x-auto no-scrollbar flex-nowrap sm:inline-flex p-1 bg-white border border-slate-200 rounded-lg sm:rounded-md gap-0.5 w-full sm:w-auto">
            {([
              { id: 'all', label: 'All (11)' },
              { id: 'tech', label: 'Engineering' },
              { id: 'fresher', label: 'Entry-Level' },
              { id: 'photo', label: 'Gov / PSU & Photo' },
              { id: 'global', label: 'Global & Finance' },
            ] as { id: CategoryFilter; label: string }[]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md sm:rounded whitespace-nowrap shrink-0 ${
                  filter === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Core 6 Formats */}
        {coreList.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Core Formats (6)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Classic ATS, Modern Tech, Gov / PSU Photo CV, Compact One-Page, Executive, and Academic.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {coreList.map(renderCard)}
            </div>
          </section>
        )}

        {/* Specialized & Global Formats (5) */}
        {extendedList.length > 0 && (
          <section className="pt-8 border-t border-slate-200 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Specialized &amp; Global Formats (5)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Specialized layouts for computer science, early-career graduates, data &amp; product roles, European applications, and analytical finance.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {extendedList.map(renderCard)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
