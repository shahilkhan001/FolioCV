import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  GripVertical,
  RotateCcw,
} from 'lucide-react';
import { ACCENT_SWATCHES, TEMPLATE_CATALOG } from '../../data/sampleResume';
import {
  DensityLevel,
  PageSize,
  ResumeProfile,
  SectionKey,
  TemplateId,
  TemplateMeta,
} from '../../types/resume';

interface Props {
  profile: ResumeProfile;
  onChange: (next: ResumeProfile) => void;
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
  personal: 'Personal Details',
  declaration: 'Declaration',
};

function MiniWireframe({ id, accent }: { id: TemplateId; accent: string }) {
  const isGov = id === 'gov-psu-photo';
  const isModern = id === 'modern-tech';
  const isCompact = id === 'compact' || id === 'latex-swe';
  const isTwoCol = id === 'two-column';
  const isEuropass = id === 'europass';

  if (isTwoCol) {
    return (
      <div className="w-full h-24 rounded border border-slate-200 bg-white flex overflow-hidden">
        <div
          className="w-1/3 bg-slate-50 p-1.5 space-y-1 border-r border-slate-200"
          style={{ borderLeft: `2px solid ${accent}` }}
        >
          <div className="h-1.5 w-3/4 rounded-xs" style={{ backgroundColor: accent }} />
          <div className="h-1 w-full bg-slate-300 rounded-xs" />
          <div className="h-1 w-5/6 bg-slate-200 rounded-xs" />
          <div className="pt-1.5 h-1.5 w-2/3 rounded-xs" style={{ backgroundColor: accent }} />
          <div className="h-1 w-full bg-slate-200 rounded-xs" />
          <div className="h-1 w-4/5 bg-slate-200 rounded-xs" />
        </div>
        <div className="flex-1 p-2 space-y-1.5">
          <div className="h-2 w-2/3 bg-slate-900 rounded-xs" />
          <div className="h-1 w-1/2 rounded-xs" style={{ backgroundColor: accent }} />
          <div className="h-[1px] w-full bg-slate-200" />
          <div className="h-1 w-full bg-slate-200 rounded-xs" />
          <div className="h-1 w-5/6 bg-slate-200 rounded-xs" />
          <div className="h-1 w-full bg-slate-200 rounded-xs" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full h-24 rounded border border-slate-200 bg-white p-2.5 flex flex-col justify-between overflow-hidden"
      style={isEuropass ? { borderTop: `3px solid ${accent}` } : undefined}
    >
      <div
        className={`flex ${
          isGov || isEuropass
            ? 'justify-between items-start gap-2'
            : isModern
              ? 'flex-col items-start'
              : 'flex-col items-center'
        }`}
      >
        <div
          className={`space-y-1 ${isGov || isEuropass ? 'flex-1' : 'w-full flex flex-col'} ${
            isModern || isGov || isEuropass ? 'items-start' : 'items-center'
          }`}
        >
          <div className="h-2 rounded-xs w-2/3" style={{ backgroundColor: accent }} />
          <div className="h-1 rounded-xs w-1/2 bg-slate-300" />
        </div>
        {(isGov || isEuropass) && (
          <div className="w-5 h-6 border border-dashed border-slate-400 bg-slate-50 flex items-center justify-center shrink-0">
            <Camera className="w-2.5 h-2.5 text-slate-400" />
          </div>
        )}
      </div>

      <div className="space-y-1.5 mt-1.5">
        <div
          className="h-[1.5px] w-full"
          style={{ backgroundColor: isModern || isGov || isEuropass ? accent : '#CBD5E1' }}
        />
        {isEuropass ? (
          <div className="space-y-1">
            <div className="flex gap-1.5">
              <div className="h-1 w-1/4 rounded-xs" style={{ backgroundColor: accent }} />
              <div className="h-1 flex-1 bg-slate-200 rounded-xs" />
            </div>
            <div className="flex gap-1.5">
              <div className="h-1 w-1/4 rounded-xs" style={{ backgroundColor: accent }} />
              <div className="h-1 flex-1 bg-slate-200 rounded-xs" />
            </div>
          </div>
        ) : isGov ? (
          <div className="grid grid-cols-3 gap-0.5 pt-0.5">
            <div className="h-2 bg-slate-100 border border-slate-300" />
            <div className="h-2 bg-slate-100 border border-slate-300" />
            <div className="h-2 bg-slate-100 border border-slate-300" />
          </div>
        ) : (
          <div className={`space-y-1 ${isCompact ? 'pt-0' : 'pt-0.5'}`}>
            <div className="h-1 w-3/4 bg-slate-300 rounded-xs" />
            <div className="h-1 w-full bg-slate-200 rounded-xs" />
            <div className="h-1 w-4/5 bg-slate-200 rounded-xs" />
          </div>
        )}
      </div>
    </div>
  );
}

export const TemplatePicker: React.FC<Props> = ({ profile, onChange, onNotify }) => {
  const { settings, content } = profile;
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const coreTemplates = TEMPLATE_CATALOG.filter((t) => t.group === 'core');
  const extendedTemplates = TEMPLATE_CATALOG.filter((t) => t.group === 'extended');
  const hiddenSet = new Set(settings.hiddenSections);

  const applyTemplate = (tpl: TemplateMeta) => {
    const nextHidden = new Set(settings.hiddenSections);
    if (tpl.id === 'gov-psu-photo' || tpl.id === 'europass') {
      nextHidden.delete('personal');
      if (tpl.id === 'gov-psu-photo') nextHidden.delete('declaration');
    } else {
      nextHidden.add('personal');
      nextHidden.add('declaration');
    }
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: {
        ...settings,
        templateId: tpl.id,
        accentColor: tpl.defaultAccent,
        sectionOrder: [...tpl.defaultSectionOrder],
        hiddenSections: Array.from(nextHidden),
      },
      content: {
        ...content,
        basics: {
          ...content.basics,
          showPhoto: tpl.supportsPhotoDefault ? true : content.basics.showPhoto,
        },
      },
    });
    onNotify(`Template switched to ${tpl.name}.`);
  };

  const resetSectionOrder = () => {
    const activeTpl = TEMPLATE_CATALOG.find((t) => t.id === settings.templateId);
    if (!activeTpl) return;
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: {
        ...settings,
        sectionOrder: [...activeTpl.defaultSectionOrder],
      },
    });
    onNotify(`Reset section order to ${activeTpl.name} default.`);
  };

  const reorderByIndex = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    const nextOrder = [...settings.sectionOrder];
    const [moved] = nextOrder.splice(from, 1);
    nextOrder.splice(to, 0, moved);
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      settings: { ...settings, sectionOrder: nextOrder },
    });
    onNotify('Section order updated.');
  };

  const renderTemplateCard = (tpl: TemplateMeta) => {
    const active = settings.templateId === tpl.id;
    return (
      <button
        key={tpl.id}
        type="button"
        onClick={() => applyTemplate(tpl)}
        className={`text-left rounded-lg border p-2.5 flex flex-col gap-2 transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600/40 ${
          active
            ? 'border-[#1D4ED8] bg-blue-50/50 shadow-xs'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-xs'
        }`}
      >
        <MiniWireframe id={tpl.id} accent={active ? settings.accentColor : tpl.defaultAccent} />
        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 truncate">{tpl.name}</span>
            {active && <Check className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />}
          </div>
          <p className="text-[11px] font-medium text-slate-500">{tpl.audience}</p>
          <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">{tpl.description}</p>
        </div>
      </button>
    );
  };

  return (
    <div className="p-4 space-y-6 bg-white">
      {/* Core 6 Formats (kept separate at the top) */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Core Formats (6)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Essential single-column, technical, academic, and formal photo-CV layouts.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {coreTemplates.map(renderTemplateCard)}
        </div>
      </div>

      {/* New 5 Specialized & Global Formats (clearly separated below) */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Specialized &amp; Global Formats (5)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Layouts tailored for computer science, early-career graduates, international applications, and finance.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {extendedTemplates.map(renderTemplateCard)}
        </div>
      </div>

      {/* Drag-and-Drop Section Order (without breaking template styling) */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-slate-900">Section Order</h4>
            <p className="text-[11px] text-slate-500">
              Drag sections to reorder them for your institution or target role without affecting typography or margins.
            </p>
          </div>
          <button
            type="button"
            onClick={resetSectionOrder}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Default
          </button>
        </div>

        <div className="border border-slate-200 rounded-md divide-y divide-slate-100 overflow-hidden">
          {settings.sectionOrder.map((key, idx) => {
            const isHidden = hiddenSet.has(key);
            const isDragging = dragIdx === idx;
            const isOver = dragOverIdx === idx && dragIdx !== idx;
            return (
              <div
                key={key}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIdx(idx);
                }}
                onDragLeave={() => setDragOverIdx(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null) reorderByIndex(dragIdx, idx);
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 text-xs cursor-grab active:cursor-grabbing bg-white transition-colors ${
                  isDragging ? 'opacity-40 bg-slate-50' : ''
                } ${isOver ? 'border-t-2 border-t-[#1D4ED8] bg-blue-50/40' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className={`truncate ${isHidden ? 'text-slate-400 line-through' : 'text-slate-800 font-medium'}`}>
                    {SECTION_LABELS[key]}
                  </span>
                  {isHidden && <span className="text-[10px] text-slate-400">hidden</span>}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => reorderByIndex(idx, idx - 1)}
                    className="p-1.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 rounded"
                    aria-label={`Move ${SECTION_LABELS[key]} up`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === settings.sectionOrder.length - 1}
                    onClick={() => reorderByIndex(idx, idx + 1)}
                    className="p-1.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 rounded"
                    aria-label={`Move ${SECTION_LABELS[key]} down`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Guarded Layout Controls */}
      <div className="pt-4 border-t border-slate-200 space-y-4">
        <h4 className="text-xs font-semibold text-slate-900">Page &amp; Typography</h4>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Page Size</label>
          <div className="inline-flex p-1 bg-slate-100 rounded-md w-full">
            {([
              { id: 'a4', label: 'A4 (210 × 297 mm)', shortLabel: 'A4' },
              { id: 'letter', label: 'US Letter (8.5 × 11 in)', shortLabel: 'US Letter' },
            ] as { id: PageSize; label: string; shortLabel: string }[]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({
                    ...profile,
                    updatedAt: new Date().toISOString(),
                    settings: { ...settings, pageSize: opt.id },
                  });
                  onNotify(`Page size set to ${opt.id === 'a4' ? 'A4' : 'US Letter'}.`);
                }}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  settings.pageSize === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <span className="sm:hidden">{opt.shortLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Spacing Density</label>
          <div className="inline-flex p-1 bg-slate-100 rounded-md w-full">
            {([
              { id: 'cozy', label: 'Spacious' },
              { id: 'balanced', label: 'Balanced' },
              { id: 'dense', label: 'Compact' },
            ] as { id: DensityLevel; label: string }[]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({
                    ...profile,
                    updatedAt: new Date().toISOString(),
                    settings: { ...settings, density: opt.id },
                  });
                  onNotify(`Spacing set to ${opt.label}.`);
                }}
                className={`flex-1 px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  settings.density === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Accent Ink</label>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((swatch) => {
              const selected = settings.accentColor.toLowerCase() === swatch.value.toLowerCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.label}
                  onClick={() => {
                    onChange({
                      ...profile,
                      updatedAt: new Date().toISOString(),
                      settings: { ...settings, accentColor: swatch.value },
                    });
                    onNotify(`Accent color set to ${swatch.label.split(' ')[0]}.`);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                    selected
                      ? 'border-[#1D4ED8] bg-blue-50/50 text-slate-900 font-medium shadow-xs'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: swatch.value }}
                  />
                  <span>{swatch.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
