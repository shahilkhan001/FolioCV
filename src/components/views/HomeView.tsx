import React from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  GripVertical,
  Layers,
  Link2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { TEMPLATE_CATALOG } from '../../data/sampleResume';
import { ResumeProfile, TemplateId } from '../../types/resume';
import { ResumeTemplateSheet } from '../templates/ResumeTemplates';

interface Props {
  profiles: ResumeProfile[];
  activeProfile: ResumeProfile;
  onOpenStudio: (profileId?: string) => void;
  onSelectTemplate: (templateId: TemplateId) => void;
  onStartBlank: () => void;
  onCloneProfile: (profile: ResumeProfile) => void;
  onExportPdf: (profile: ResumeProfile) => void;
  onNavigate: (view: 'templates' | 'cover-letter' | 'tracker' | 'import') => void;
}

export const HomeView: React.FC<Props> = ({
  profiles,
  activeProfile,
  onOpenStudio,
  onSelectTemplate,
  onStartBlank,
  onCloneProfile,
  onExportPdf,
  onNavigate,
}) => {
  const coreSampleIds: TemplateId[] = ['classic-ats', 'modern-tech', 'gov-psu-photo'];
  const featuredTemplates = coreSampleIds
    .map((id) => TEMPLATE_CATALOG.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const previewProfile = (templateId: TemplateId): ResumeProfile => ({
    ...activeProfile,
    settings: {
      ...activeProfile.settings,
      templateId,
      accentColor:
        TEMPLATE_CATALOG.find((t) => t.id === templateId)?.defaultAccent ||
        activeProfile.settings.accentColor,
      hiddenSections:
        templateId === 'gov-psu-photo'
          ? ['custom']
          : activeProfile.settings.hiddenSections,
    },
    content: {
      ...activeProfile.content,
      basics: {
        ...activeProfile.content.basics,
        showPhoto: templateId === 'gov-psu-photo',
      },
    },
  });

  return (
    <div className="flex-1 bg-[#F6F7FB] text-[#0B1220]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E5E8F0] bg-white hero-ambient">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.28]"
          style={{
            backgroundImage:
              'radial-gradient(#CBD5E1 0.85px, transparent 0.85px)',
            backgroundSize: '22px 22px',
          }}
        />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-8 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
            <p className="text-xs font-medium tracking-wide text-[#1D4ED8]">
              Free to use · Zero watermarks · Clickable PDF &amp; DOCX exports
            </p>
            <h1
              className="font-bold tracking-tight text-slate-950 leading-[1.08]"
              style={{
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                fontSize: 'clamp(1.95rem, 4.2vw, 3.4rem)',
                textWrap: 'balance',
              }}
            >
              Update your CV in minutes without breaking a single margin.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-[56ch]">
              Engineered for students, recent graduates, software engineers, and government or PSU
              applicants. Maintain one structured master profile, switch effortlessly between eleven
              precision-locked formats, reorder sections with drag-and-drop, and export
              publication-ready files with live hyperlinks.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenStudio()}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] rounded-lg sm:rounded-md shadow-[0_1px_2px_rgba(29,78,216,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#1D4ED8] hover:to-[#1E40AF] hover:shadow-[0_6px_18px_rgba(29,78,216,0.28)] whitespace-nowrap"
              >
                Open Resume Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-[#0B1220] bg-white border border-slate-300 rounded-lg sm:rounded-md shadow-[0_1px_2px_rgba(11,18,32,0.04)] hover:bg-slate-50 hover:border-slate-400 whitespace-nowrap"
              >
                Browse 11 Formats
              </button>
              <button
                type="button"
                onClick={onStartBlank}
                className="min-h-[40px] px-2 py-2 text-sm font-medium text-slate-600 hover:text-slate-950 underline underline-offset-4 whitespace-nowrap text-center"
              >
                Start Blank
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 pt-3 border-t border-slate-200 text-xs text-slate-600">
              <span>6 Core ATS &amp; Photo Formats</span>
              <span aria-hidden="true">·</span>
              <span>5 Specialized &amp; Global Formats</span>
              <span aria-hidden="true">·</span>
              <span>Drag-and-drop Section Order</span>
            </div>
          </div>

          {/* Live Rendered Paper Sheet Showcase (Zero fake screenshots) */}
          <div className="lg:col-span-6 relative h-[380px] sm:h-[440px] flex items-center justify-center">
            {/* Back Left Sheet: Modern Tech */}
            <div className="hidden sm:block absolute left-0 top-8 w-[240px] h-[338px] overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.08)] -rotate-3 origin-bottom-left pointer-events-none">
              <div
                style={{
                  transform: 'scale(0.302)',
                  transformOrigin: 'top left',
                  width: '210mm',
                }}
              >
                <ResumeTemplateSheet
                  profile={previewProfile('modern-tech')}
                  interactive={false}
                />
              </div>
            </div>

            {/* Back Right Sheet: Gov/PSU Photo CV */}
            <div className="hidden sm:block absolute right-0 top-10 w-[240px] h-[338px] overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.08)] rotate-3 origin-bottom-right pointer-events-none">
              <div
                style={{
                  transform: 'scale(0.302)',
                  transformOrigin: 'top left',
                  width: '210mm',
                }}
              >
                <ResumeTemplateSheet
                  profile={previewProfile('gov-psu-photo')}
                  interactive={false}
                />
              </div>
            </div>

            {/* Center Foreground Sheet: Classic ATS */}
            <button
              type="button"
              onClick={() => onOpenStudio()}
              aria-label="Open active resume in Studio"
              className="relative z-10 w-[270px] sm:w-[290px] h-[380px] sm:h-[408px] overflow-hidden rounded-md border border-slate-300 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.14)] hover:-translate-y-1 transition-transform text-left"
            >
              <div
                style={{
                  transform: 'scale(0.365)',
                  transformOrigin: 'top left',
                  width: '210mm',
                }}
              >
                <ResumeTemplateSheet
                  profile={previewProfile(activeProfile.settings.templateId)}
                  interactive={false}
                />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Saved Resumes Shelf */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-10 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-950 tracking-tight">
              Your Resume Profiles
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Maintain a master resume and create tailored variants for each target role.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg sm:rounded-md hover:bg-slate-50 whitespace-nowrap text-center"
            >
              Import PDF / DOCX
            </button>
            <button
              type="button"
              onClick={onStartBlank}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg sm:rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Blank CV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {profiles.map((p) => {
            const tplMeta = TEMPLATE_CATALOG.find((t) => t.id === p.settings.templateId);
            return (
              <div
                key={p.id}
                className="bg-white border border-[#E5E8F0] rounded-xl sm:rounded-lg p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(11,18,32,0.03)] hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(11,18,32,0.06)] hover:-translate-y-0.5 transition-all duration-150"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-950 leading-snug">
                      {p.name}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 uppercase whitespace-nowrap shrink-0">
                      {p.settings.pageSize}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {tplMeta?.name || p.settings.templateId} · {p.targetRole || 'General Role'}
                  </p>
                  <p className="text-xs text-slate-600 pt-1 line-clamp-2">
                    {p.content.basics.fullName || 'Untitled'}
                    {p.content.basics.headline ? ` — ${p.content.basics.headline}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenStudio(p.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Edit in Studio <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Clone variant"
                      onClick={() => onCloneProfile(p)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Download PDF"
                      onClick={() => onExportPdf(p)}
                      className="p-1.5 text-slate-500 hover:text-[#1D4ED8] rounded hover:bg-blue-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Obsidian Contrast Band: Featured Formats */}
      <section className="relative overflow-hidden bg-[#0B1220] text-white py-12 sm:py-16 border-y border-white/5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(640px circle at 20% 0%, rgba(37, 99, 235, 0.16), transparent 60%), radial-gradient(520px circle at 85% 95%, rgba(15, 118, 110, 0.12), transparent 60%)',
          }}
        />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
            <div className="max-w-xl">
              <h2
                className="text-2xl lg:text-3xl font-bold tracking-tight text-white"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                One resume schema. Eleven accepted layouts.
              </h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Choose from six core ATS and photo-ready formats, alongside five specialized
                international and analytical layouts. Reorder any section freely without disrupting
                margins or typography.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold text-[#0B1220] bg-white rounded-md hover:bg-blue-50 whitespace-nowrap shadow-sm"
            >
              View All 11 Formats
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {featuredTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-4 hover:bg-white/[0.06] hover:border-white/20 transition-all duration-150"
              >
                <div className="h-[260px] overflow-hidden rounded border border-slate-700 bg-white flex justify-center">
                  <div
                    style={{
                      transform: 'scale(0.39)',
                      transformOrigin: 'top center',
                      width: '210mm',
                      flexShrink: 0,
                    }}
                  >
                    <ResumeTemplateSheet
                      profile={previewProfile(tpl.id)}
                      interactive={false}
                    />
                  </div>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{tpl.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{tpl.audience}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className="text-xs font-semibold text-blue-300 hover:text-white whitespace-nowrap shrink-0 pt-0.5"
                  >
                    Use Format
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-12 sm:py-16">
        <div className="mb-10 max-w-xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">
            Every step from raw draft to submitted application.
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Replace fragile word-processor layouts with structured editing, live hyperlinks across
            PDF and DOCX exports, and integrated application tools.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <Link2 className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-slate-950">
              Clickable Vector PDF &amp; DOCX Exports
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed max-w-[58ch]">
              Export directly to your device with selectable text, embedded passport photographs,
              and live hyperlinks across email, LinkedIn, GitHub, portfolio, and project URLs.
              Free of watermarks, browser print headers, and broken text wrapping.
            </p>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <Camera className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-slate-950">
              Gov / PSU Passport Photo CV
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Upload any portrait and FolioCV auto-crops it to a locked 35×45 mm box alongside an
              academic CGPA/percentage table, personal details, and signed declaration.
            </p>
          </div>

          <div className="md:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <GripVertical className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-slate-950">
              Drag-and-Drop Section Order
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Reorder any section to suit your institution or target role without altering font
              scales, spacing rhythm, or page margins.
            </p>
          </div>

          <div className="md:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <Sparkles className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-slate-950">
              Cover Letter &amp; Role Tailoring
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Compare your resume against any job description, identify missing keywords, refine
              bullet phrasing, and generate a tailored cover letter in your preferred tone.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('cover-letter')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline pt-1 inline-block"
            >
              Open Cover Letter Generator →
            </button>
          </div>

          <div className="md:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <Layers className="w-5 h-5 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-slate-950">
              Job Application Tracker
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Record each company, status, date, and compensation alongside the exact resume
              variant submitted—synced across devices when signed in.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline pt-1 inline-block"
            >
              Open Job Tracker →
            </button>
          </div>
        </div>

        {/* 3-Step Workflow Row */}
        <div className="mt-14 pt-10 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              num: '01. Import or select a format',
              body: 'Begin with a blank slate, import an existing PDF or DOCX, or choose from eleven precision-locked formats for engineering, graduate, Gov/PSU, international, and finance roles.',
            },
            {
              num: '02. Tailor without formatting drift',
              body: 'Create variants per target role, reorder sections via drag-and-drop, audit ATS readiness, and draft a matching cover letter.',
            },
            {
              num: '03. Export & track applications',
              body: 'Export watermark-free PDF and DOCX files with live hyperlinks, then log each submission in your Application Tracker.',
            },
          ].map((step) => (
            <div key={step.num} className="space-y-2">
              <h3 className="text-sm font-bold text-slate-950">{step.num}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        {/* Quiet Check Strip */}
        <div className="mt-12 rounded-lg bg-slate-100 border border-slate-200 px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-700" /> No account required
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-700" /> Zero watermarks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-700" /> Live clickable links
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-700" /> Optional cloud sync
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenStudio()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Launch Studio
          </button>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white pb-20 md:pb-0">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-bold text-slate-900 text-sm">FolioCV</span>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => onOpenStudio()} className="hover:text-slate-900">
              Studio
            </button>
            <button type="button" onClick={() => onNavigate('templates')} className="hover:text-slate-900">
              Templates
            </button>
            <button type="button" onClick={() => onNavigate('cover-letter')} className="hover:text-slate-900">
              Cover Letter
            </button>
            <button type="button" onClick={() => onNavigate('tracker')} className="hover:text-slate-900">
              Tracker
            </button>
          </div>
          <span>Precision resume studio · Local-first privacy with optional cloud sync</span>
        </div>
      </footer>
    </div>
  );
};
