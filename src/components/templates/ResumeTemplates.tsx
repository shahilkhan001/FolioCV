import React from 'react';
import { Globe, Linkedin, Mail, MapPin, Phone, Code2, Github, Camera } from 'lucide-react';
import { ResumeProfile, SectionKey } from '../../types/resume';
import { formatInstitutionWithLocation, normalizeUrl } from '../../utils/resumeHelpers';

interface TemplateProps {
  profile: ResumeProfile;
  onSelectSection?: (section: SectionKey | 'basics') => void;
  interactive?: boolean;
}

const DENSITY_CONFIG = {
  cozy: {
    padClass: 'px-[17mm] py-[14mm]',
    bodySize: '10.1pt',
    leading: '1.46',
    sectionGap: '13pt',
    itemGap: '8pt',
  },
  balanced: {
    padClass: 'px-[14mm] py-[11mm]',
    bodySize: '9.4pt',
    leading: '1.38',
    sectionGap: '10pt',
    itemGap: '6pt',
  },
  dense: {
    padClass: 'px-[11mm] py-[8mm]',
    bodySize: '8.65pt',
    leading: '1.28',
    sectionGap: '7pt',
    itemGap: '4pt',
  },
};

const PRINT_ICON_STYLE: React.CSSProperties = {
  WebkitPrintColorAdjust: 'exact',
  printColorAdjust: 'exact',
  display: 'inline-block',
  flexShrink: 0,
};

function linkIcon(type: string) {
  switch (type) {
    case 'linkedin':
      return <Linkedin className="w-3 h-3 shrink-0 inline-block" style={PRINT_ICON_STYLE} />;
    case 'github':
      return <Github className="w-3 h-3 shrink-0 inline-block" style={PRINT_ICON_STYLE} />;
    case 'leetcode':
      return <Code2 className="w-3 h-3 shrink-0 inline-block" style={PRINT_ICON_STYLE} />;
    default:
      return <Globe className="w-3 h-3 shrink-0 inline-block" style={PRINT_ICON_STYLE} />;
  }
}

function PassportPhotoFrame({
  photoUrl,
  showEmptyPlaceholder,
  accentColor,
  sizeClass = 'w-[26mm] h-[33mm]',
}: {
  photoUrl: string;
  showEmptyPlaceholder: boolean;
  accentColor: string;
  sizeClass?: string;
}) {
  if (photoUrl) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden bg-slate-50 border border-slate-300`}
        style={{ borderColor: accentColor }}
      >
        <img
          src={photoUrl}
          alt="Passport-size applicant portrait"
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }
  if (!showEmptyPlaceholder) return null;
  return (
    <div
      className={`${sizeClass} shrink-0 border border-dashed border-slate-400 bg-slate-50 flex flex-col items-center justify-center text-center px-1.5 text-slate-500`}
    >
      <Camera className="w-4 h-4 mb-1 opacity-60" />
      <span className="text-[6.8pt] font-medium leading-tight">Passport Photo</span>
      <span className="text-[6pt] opacity-75 leading-tight mt-0.5">35 × 45 mm</span>
    </div>
  );
}

export const ResumeTemplateSheet: React.FC<TemplateProps> = ({
  profile,
  onSelectSection,
  interactive = true,
}) => {
  const { content, settings } = profile;
  const hidden = new Set(settings.hiddenSections);
  const density = DENSITY_CONFIG[settings.density] || DENSITY_CONFIG.balanced;
  const templateId = settings.templateId;
  const accent = settings.accentColor || '#111827';
  const showPhoto =
    content.basics.showPhoto ||
    templateId === 'gov-psu-photo' ||
    templateId === 'europass';

  const isClassic = templateId === 'classic-ats';
  const isModern = templateId === 'modern-tech';
  const isExecutive = templateId === 'executive';
  const isAcademic = templateId === 'academic';
  const isCompact = templateId === 'compact';
  const isGov = templateId === 'gov-psu-photo';
  const isLatex = templateId === 'latex-swe';
  const isFresherEdu = templateId === 'fresher-edu';
  const isTwoCol = templateId === 'two-column';
  const isEuropass = templateId === 'europass';
  const isFinance = templateId === 'finance-tabular';

  const fontFamily =
    isClassic || isLatex || isFinance
      ? '"Source Serif 4", Georgia, serif'
      : isAcademic
        ? '"Lora", Georgia, serif'
        : '"DM Sans", system-ui, sans-serif';

  const displayFont = isExecutive
    ? '"Playfair Display", Georgia, serif'
    : isClassic || isLatex || isFinance
      ? '"Source Serif 4", Georgia, serif'
      : isAcademic
        ? '"Lora", Georgia, serif'
        : '"Plus Jakarta Sans", system-ui, sans-serif';

  const sectionClickClass = interactive
    ? 'cursor-pointer rounded-sm transition-colors hover:bg-blue-50/60 print:hover:bg-transparent'
    : '';

  const effectivePad = isCompact || isLatex ? DENSITY_CONFIG.dense.padClass : density.padClass;
  const effectiveBodySize = isCompact || isLatex ? '8.5pt' : density.bodySize;
  const effectiveLeading = isCompact || isLatex ? '1.28' : density.leading;
  const effectiveSectionGap = isCompact || isLatex ? '6.5pt' : density.sectionGap;
  const effectiveItemGap = isCompact || isLatex ? '3.8pt' : density.itemGap;

  const pageSizeClass =
    settings.pageSize === 'letter' ? 'resume-paper-letter' : 'resume-paper-a4';

  const SectionHeader = ({ label, sectionKey }: { label: string; sectionKey: SectionKey }) => (
    <div
      className={`resume-section-heading ${sectionClickClass}`}
      style={{
        marginTop: effectiveSectionGap,
        marginBottom: isCompact || isLatex ? '3pt' : '4.5pt',
        borderBottom: isModern || isEuropass || isFresherEdu
          ? `1.5px solid ${accent}`
          : isLatex
            ? '0.75px solid #0F172A'
            : isFinance
              ? '1px solid #0F172A'
              : isGov || isExecutive
                ? `1.2px solid ${accent}`
                : '1px solid #1F2937',
        paddingBottom: '1.5pt',
      }}
      onClick={() => interactive && onSelectSection?.(sectionKey)}
    >
      <h2
        style={{
          fontFamily: displayFont,
          fontSize: isCompact || isLatex ? '8.6pt' : isExecutive ? '9.6pt' : '9.2pt',
          fontWeight: isLatex ? 600 : 700,
          letterSpacing: isLatex ? '0.09em' : isModern || isEuropass ? '0.07em' : '0.055em',
          textTransform: 'uppercase',
          color: isModern || isGov || isExecutive || isEuropass || isFresherEdu ? accent : '#0F172A',
          lineHeight: 1.2,
          margin: 0,
        }}
      >
        {label}
      </h2>
    </div>
  );

  // Dedicated Two-Column Sidebar Format (Tech, Data, Product)
  if (isTwoCol) {
    const mainSections = settings.sectionOrder.filter(
      (k) => k !== 'skills' && k !== 'certificates' && !hidden.has(k)
    );
    const skillGroups = hidden.has('skills')
      ? []
      : content.skillGroups.filter((g) => g.visible && g.items.length > 0);
    const certs = hidden.has('certificates')
      ? []
      : content.certificates.filter((c) => c.visible);

    return (
      <div
        className={`resume-paper ${pageSizeClass} flex items-stretch`}
        style={{ fontFamily, fontSize: effectiveBodySize, lineHeight: effectiveLeading }}
      >
        {/* Sidebar */}
        <aside
          className="w-[64mm] shrink-0 bg-slate-50 px-[6.5mm] py-[11mm] flex flex-col gap-4 border-r border-slate-200"
          style={{ borderLeft: `3.5px solid ${accent}` }}
        >
          {showPhoto && content.basics.photoUrl && (
            <div className="flex justify-center">
              <PassportPhotoFrame
                photoUrl={content.basics.photoUrl}
                showEmptyPlaceholder={false}
                accentColor={accent}
                sizeClass="w-[27mm] h-[34mm]"
              />
            </div>
          )}

          {/* Contact */}
          <div
            className={sectionClickClass}
            onClick={() => interactive && onSelectSection?.('basics')}
          >
            <h3
              className="font-bold uppercase tracking-wider pb-1 mb-1.5 border-b"
              style={{ fontSize: '7.8pt', color: accent, borderColor: accent }}
            >
              Contact
            </h3>
            <div className="space-y-1 text-slate-700" style={{ fontSize: '7.5pt' }}>
              {content.basics.email && (
                <a
                  href={`mailto:${content.basics.email}`}
                  className="flex items-start gap-1.5 hover:underline break-all"
                >
                  <Mail className="w-3 h-3 mt-0.5 shrink-0" style={{ color: accent }} />
                  <span>{content.basics.email}</span>
                </a>
              )}
              {content.basics.phone && (
                <a
                  href={`tel:${content.basics.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-1.5 tabular-nums hover:underline"
                >
                  <Phone className="w-3 h-3 shrink-0" style={{ color: accent }} />
                  <span>{content.basics.phone}</span>
                </a>
              )}
              {content.basics.location && (
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3 h-3 mt-0.5 shrink-0" style={{ color: accent }} />
                  <span>{content.basics.location}</span>
                </div>
              )}
              {content.basics.links
                .filter((l) => l.label || l.url)
                .map((lnk) => (
                  <a
                    key={lnk.id}
                    href={normalizeUrl(lnk.url || lnk.label)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start gap-1.5 hover:underline break-all"
                    style={{ color: accent }}
                  >
                    <span className="mt-0.5 shrink-0">{linkIcon(lnk.type)}</span>
                    <span>{lnk.label || lnk.url}</span>
                  </a>
                ))}
            </div>
          </div>

          {/* Skills */}
          {skillGroups.length > 0 && (
            <div
              className={sectionClickClass}
              onClick={() => interactive && onSelectSection?.('skills')}
            >
              <h3
                className="font-bold uppercase tracking-wider pb-1 mb-1.5 border-b"
                style={{ fontSize: '7.8pt', color: accent, borderColor: accent }}
              >
                Skills
              </h3>
              <div className="space-y-2" style={{ fontSize: '7.4pt' }}>
                {skillGroups.map((g) => (
                  <div key={g.id}>
                    <div className="font-bold text-slate-900">{g.category}</div>
                    <div className="text-slate-700 leading-snug">{g.items.join(', ')}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Certificates */}
          {certs.length > 0 && (
            <div
              className={sectionClickClass}
              onClick={() => interactive && onSelectSection?.('certificates')}
            >
              <h3
                className="font-bold uppercase tracking-wider pb-1 mb-1.5 border-b"
                style={{ fontSize: '7.8pt', color: accent, borderColor: accent }}
              >
                Certificates
              </h3>
              <div className="space-y-1.5" style={{ fontSize: '7.3pt' }}>
                {certs.map((c) => (
                  <div key={c.id}>
                    <div className="font-semibold text-slate-900 leading-tight">{c.title}</div>
                    <div className="text-slate-500">
                      {[c.issuer, c.date].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Main Column */}
        <div className="flex-1 px-[9mm] py-[11mm] min-w-0">
          <header
            className={`pb-2.5 border-b border-slate-200 ${sectionClickClass}`}
            onClick={() => interactive && onSelectSection?.('basics')}
          >
            <h1
              className="font-bold text-slate-950 tracking-tight"
              style={{ fontFamily: displayFont, fontSize: '19pt', lineHeight: 1.15, margin: 0 }}
            >
              {content.basics.fullName || 'Your Name'}
            </h1>
            {content.basics.headline && (
              <p
                className="font-semibold mt-1"
                style={{ fontSize: '9.4pt', color: accent, margin: '3pt 0 0 0' }}
              >
                {content.basics.headline}
              </p>
            )}
          </header>

          {mainSections.map((key) => {
            if (key === 'summary' && content.summary.trim()) {
              return (
                <section key={key} className="resume-avoid-break">
                  <SectionHeader label="Summary" sectionKey="summary" />
                  <p className="text-slate-800 m-0" style={{ fontSize: effectiveBodySize }}>
                    {content.summary}
                  </p>
                </section>
              );
            }
            if (key === 'experience' && content.experience.filter((e) => e.visible).length > 0) {
              return (
                <section key={key}>
                  <SectionHeader label="Experience" sectionKey="experience" />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: effectiveItemGap }}>
                    {content.experience
                      .filter((e) => e.visible)
                      .map((exp) => (
                        <div key={exp.id} className="resume-avoid-break">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {exp.company}
                              {exp.role ? ` — ${exp.role}` : ''}
                            </span>
                            <span className="text-[7.9pt] text-slate-600 whitespace-nowrap shrink-0 tabular-nums">
                              {[exp.startDate, exp.endDate].filter(Boolean).join(' – ')}
                            </span>
                          </div>
                          {exp.location && (
                            <div className="text-[7.8pt] text-slate-500 italic">{exp.location}</div>
                          )}
                          <ul className="list-disc pl-4 mt-[2pt] space-y-[1.5pt] text-slate-800">
                            {exp.bullets
                              .filter((b) => b.trim())
                              .map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                          </ul>
                        </div>
                      ))}
                  </div>
                </section>
              );
            }
            if (key === 'projects' && content.projects.filter((p) => p.visible).length > 0) {
              return (
                <section key={key}>
                  <SectionHeader label="Projects" sectionKey="projects" />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: effectiveItemGap }}>
                    {content.projects
                      .filter((p) => p.visible)
                      .map((proj) => (
                        <div key={proj.id} className="resume-avoid-break">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-bold text-slate-900">{proj.title}</span>
                            <span className="text-[7.9pt] text-slate-600 whitespace-nowrap shrink-0 tabular-nums">
                              {proj.dateRange}
                            </span>
                          </div>
                          {proj.techStack && (
                            <div
                              className="text-[7.6pt] font-mono"
                              style={{ color: accent }}
                            >
                              {proj.techStack}
                            </div>
                          )}
                          <ul className="list-disc pl-4 mt-[2pt] space-y-[1.5pt] text-slate-800">
                            {proj.bullets
                              .filter((b) => b.trim())
                              .map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                          </ul>
                          {(proj.linkLabel || proj.linkUrl) && (
                            <div className="text-[7.8pt] mt-[1pt]">
                              <span className="font-semibold text-slate-900">Link: </span>
                              <a
                                href={normalizeUrl(proj.linkUrl || proj.linkLabel)}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:underline"
                                style={{ color: accent }}
                              >
                                {proj.linkLabel || proj.linkUrl}
                              </a>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </section>
              );
            }
            if (key === 'education' && content.education.filter((e) => e.visible).length > 0) {
              return (
                <section key={key} className="resume-avoid-break">
                  <SectionHeader label="Education" sectionKey="education" />
                  <div className="space-y-1.5">
                    {content.education
                      .filter((e) => e.visible)
                      .map((edu) => (
                        <div key={edu.id}>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-bold text-slate-900">{edu.institution}</span>
                            <span className="text-[7.9pt] text-slate-600 tabular-nums whitespace-nowrap">
                              {edu.dateRange}
                            </span>
                          </div>
                          <div className="text-slate-800">
                            {edu.degree}
                            {edu.score ? ` · ${edu.score}` : ''}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              );
            }
            if (
              key === 'achievements' &&
              content.achievements.filter((a) => a.visible && a.text.trim()).length > 0
            ) {
              return (
                <section key={key} className="resume-avoid-break">
                  <SectionHeader label="Achievements & Profiles" sectionKey="achievements" />
                  <ul className="list-disc pl-4 space-y-[1.5pt] text-slate-800">
                    {content.achievements
                      .filter((a) => a.visible && a.text.trim())
                      .map((a) => (
                        <li key={a.id}>{a.text}</li>
                      ))}
                  </ul>
                </section>
              );
            }
            return null;
          })}
        </div>
      </div>
    );
  }

  const hasAnyBasics =
    content.basics.fullName ||
    content.basics.headline ||
    content.basics.email ||
    content.basics.phone ||
    content.basics.location ||
    content.basics.links.length > 0;

  const renderSection = (key: SectionKey) => {
    if (hidden.has(key)) return null;

    switch (key) {
      case 'summary': {
        if (!content.summary.trim()) return null;
        return (
          <section key="summary" className="resume-avoid-break">
            <SectionHeader
              label={
                isGov
                  ? 'Career Objective'
                  : isExecutive
                    ? 'Executive Summary'
                    : isEuropass
                      ? 'About Me'
                      : 'Summary'
              }
              sectionKey="summary"
            />
            <p
              className="text-slate-800"
              style={{
                fontSize: effectiveBodySize,
                lineHeight: effectiveLeading,
                margin: 0,
              }}
            >
              {content.summary}
            </p>
          </section>
        );
      }

      case 'skills': {
        const groups = content.skillGroups.filter((g) => g.visible && g.items.length > 0);
        if (groups.length === 0) return null;
        return (
          <section key="skills" className="resume-avoid-break">
            <SectionHeader
              label={
                isGov
                  ? 'Technical Proficiency'
                  : isEuropass
                    ? 'Digital & Technical Skills'
                    : 'Technical Skills'
              }
              sectionKey="skills"
            />
            <div className="space-y-[2pt]">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="grid items-baseline gap-x-3"
                  style={{
                    gridTemplateColumns:
                      isEuropass ? '42mm 1fr' : isModern || isCompact ? '34mm 1fr' : '38mm 1fr',
                    fontSize: effectiveBodySize,
                    lineHeight: effectiveLeading,
                  }}
                >
                  <span
                    className="font-bold"
                    style={{ color: isEuropass ? accent : '#0F172A' }}
                  >
                    {group.category}:
                  </span>
                  <span
                    className="text-slate-800"
                    style={
                      isModern
                        ? { fontFamily: '"JetBrains Mono", monospace', fontSize: '7.9pt' }
                        : undefined
                    }
                  >
                    {group.items.join(', ')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'experience': {
        const items = content.experience.filter((e) => e.visible);
        if (items.length === 0) return null;
        return (
          <section key="experience">
            <SectionHeader
              label={isEuropass ? 'Work Experience' : 'Relevant Experience'}
              sectionKey="experience"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: effectiveItemGap }}>
              {items.map((exp) => (
                <div
                  key={exp.id}
                  className={`resume-avoid-break ${
                    isEuropass ? 'grid gap-x-4' : ''
                  }`}
                  style={isEuropass ? { gridTemplateColumns: '32mm 1fr' } : undefined}
                >
                  {isEuropass ? (
                    <>
                      <div className="text-[7.9pt] font-semibold tabular-nums pt-[1pt]" style={{ color: accent }}>
                        {[exp.startDate, exp.endDate].filter(Boolean).join(' – ')}
                        {exp.location && (
                          <div className="font-normal text-slate-500 mt-0.5">{exp.location}</div>
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          {exp.role || 'Role'}
                          {exp.company ? ` — ${exp.company}` : ''}
                        </div>
                        {exp.bullets.filter((b) => b.trim()).length > 0 && (
                          <ul className="list-disc pl-4 mt-[2pt] space-y-[1.5pt] text-slate-800">
                            {exp.bullets
                              .filter((b) => b.trim())
                              .map((bullet, idx) => (
                                <li key={idx}>{bullet}</li>
                              ))}
                          </ul>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-3">
                        <div
                          className="text-slate-900"
                          style={{ fontSize: effectiveBodySize, lineHeight: 1.3 }}
                        >
                          <span className="font-bold">{exp.company || 'Organization'}</span>
                          {exp.role && (
                            <span>
                              {' '}
                              — <span className={isLatex ? 'italic' : 'font-medium'}>{exp.role}</span>
                            </span>
                          )}
                          {exp.location && !isLatex && !isFinance && (
                            <span className="text-slate-600"> | {exp.location}</span>
                          )}
                        </div>
                        <span
                          className="text-slate-700 whitespace-nowrap shrink-0 tabular-nums"
                          style={{ fontSize: isCompact || isLatex ? '8pt' : '8.6pt' }}
                        >
                          {[exp.startDate, exp.endDate].filter(Boolean).join(' – ')}
                        </span>
                      </div>
                      {(isLatex || isFinance) && exp.location && (
                        <div className="text-[8pt] italic text-slate-600">{exp.location}</div>
                      )}
                      {exp.bullets.filter((b) => b.trim()).length > 0 && (
                        <ul
                          className="list-disc pl-4.5 mt-[2pt] space-y-[1.5pt] text-slate-800"
                          style={{ fontSize: effectiveBodySize, lineHeight: effectiveLeading }}
                        >
                          {exp.bullets
                            .filter((b) => b.trim())
                            .map((bullet, idx) => (
                              <li key={idx}>{bullet}</li>
                            ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'projects': {
        const items = content.projects.filter((p) => p.visible);
        if (items.length === 0) return null;
        return (
          <section key="projects">
            <SectionHeader
              label={
                isAcademic
                  ? 'Research & Technical Projects'
                  : isFresherEdu
                    ? 'Academic & Personal Projects'
                    : 'Projects'
              }
              sectionKey="projects"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: effectiveItemGap }}>
              {items.map((proj) => (
                <div key={proj.id} className="resume-avoid-break">
                  <div className="flex items-baseline justify-between gap-3">
                    <div
                      className="text-slate-900"
                      style={{ fontSize: effectiveBodySize, lineHeight: 1.3 }}
                    >
                      <span className="font-bold">{proj.title || 'Project Title'}</span>
                      {proj.techStack && (
                        <span
                          className="text-slate-700"
                          style={
                            isModern
                              ? {
                                  fontFamily: '"JetBrains Mono", monospace',
                                  fontSize: '7.5pt',
                                  color: accent,
                                }
                              : isLatex
                                ? { fontStyle: 'italic', fontSize: '8.1pt' }
                                : { fontSize: isCompact ? '7.9pt' : '8.4pt' }
                          }
                        >
                          {' '}
                          | {proj.techStack}
                        </span>
                      )}
                    </div>
                    {proj.dateRange && (
                      <span
                        className="text-slate-700 whitespace-nowrap shrink-0 tabular-nums"
                        style={{ fontSize: isCompact || isLatex ? '8pt' : '8.6pt' }}
                      >
                        {proj.dateRange}
                      </span>
                    )}
                  </div>
                  {proj.bullets.filter((b) => b.trim()).length > 0 && (
                    <ul
                      className="list-disc pl-4.5 mt-[2pt] space-y-[1.5pt] text-slate-800"
                      style={{ fontSize: effectiveBodySize, lineHeight: effectiveLeading }}
                    >
                      {proj.bullets
                        .filter((b) => b.trim())
                        .map((bullet, idx) => (
                          <li key={idx}>{bullet}</li>
                        ))}
                    </ul>
                  )}
                  {(proj.linkLabel || proj.linkUrl) && (
                    <div
                      className="mt-[1.5pt]"
                      style={{ fontSize: isCompact || isLatex ? '7.9pt' : '8.3pt' }}
                    >
                      <span className="font-semibold text-slate-900">Link: </span>
                      <a
                        href={normalizeUrl(proj.linkUrl || proj.linkLabel)}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                        style={{ color: isClassic || isFinance ? '#1D4ED8' : accent }}
                      >
                        {proj.linkLabel || proj.linkUrl}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'education': {
        const items = content.education.filter((e) => e.visible);
        if (items.length === 0) return null;
        return (
          <section key="education" className="resume-avoid-break">
            <SectionHeader
              label={
                isGov
                  ? 'Educational Qualifications'
                  : isEuropass
                    ? 'Education and Training'
                    : 'Education'
              }
              sectionKey="education"
            />
            {isGov ? (
              <table
                className="w-full border-collapse mt-1"
                style={{ fontSize: isCompact ? '8pt' : '8.6pt' }}
              >
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-300 px-2 py-1 text-left font-bold">
                      Examination / Degree
                    </th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-bold">
                      Board / University
                    </th>
                    <th className="border border-slate-300 px-2 py-1 text-center font-bold w-[22mm]">
                      Year
                    </th>
                    <th className="border border-slate-300 px-2 py-1 text-center font-bold w-[26mm]">
                      CGPA / %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((edu) => (
                    <tr key={edu.id}>
                      <td className="border border-slate-300 px-2 py-1 font-medium text-slate-900">
                        {edu.degree}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-slate-800">
                        {formatInstitutionWithLocation(edu.institution, edu.location)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center tabular-nums text-slate-700">
                        {edu.dateRange}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center tabular-nums font-medium text-slate-900">
                        {edu.score || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : isEuropass ? (
              <div className="space-y-2">
                {items.map((edu) => (
                  <div
                    key={edu.id}
                    className="grid gap-x-4"
                    style={{ gridTemplateColumns: '32mm 1fr' }}
                  >
                    <div className="text-[7.9pt] font-semibold tabular-nums" style={{ color: accent }}>
                      {edu.dateRange}
                      {edu.score && (
                        <div className="text-slate-700 font-medium mt-0.5">{edu.score}</div>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{edu.degree}</div>
                      <div className="text-slate-700">
                        {edu.institution}
                        {edu.location ? `, ${edu.location}` : ''}
                      </div>
                      {edu.details && (
                        <p className="text-[7.9pt] text-slate-500 m-0 mt-0.5">{edu.details}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: isCompact || isLatex ? '3.5pt' : '5pt' }}>
                {items.map((edu) => (
                  <div key={edu.id}>
                    <div
                      className="flex items-baseline justify-between gap-3"
                      style={{ fontSize: effectiveBodySize, lineHeight: 1.3 }}
                    >
                      <span className="font-bold text-slate-900">{edu.institution}</span>
                      <span
                        className="text-slate-700 whitespace-nowrap shrink-0"
                        style={{ fontSize: isCompact || isLatex ? '8pt' : '8.6pt' }}
                      >
                        {edu.location}
                      </span>
                    </div>
                    <div
                      className="flex items-baseline justify-between gap-3"
                      style={{ fontSize: effectiveBodySize, lineHeight: 1.3 }}
                    >
                      <span className={`text-slate-800 ${isLatex ? 'italic' : ''}`}>
                        {edu.degree}
                        {edu.score ? (
                          <span className="font-semibold text-slate-900 not-italic"> · {edu.score}</span>
                        ) : null}
                      </span>
                      <span
                        className="text-slate-700 whitespace-nowrap shrink-0 tabular-nums"
                        style={{ fontSize: isCompact || isLatex ? '8pt' : '8.6pt' }}
                      >
                        {edu.dateRange}
                      </span>
                    </div>
                    {edu.details && (
                      <p
                        className="text-slate-600 mt-[1pt]"
                        style={{ fontSize: isCompact || isLatex ? '7.8pt' : '8.2pt', margin: 0 }}
                      >
                        {edu.details}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'certificates': {
        const items = content.certificates.filter((c) => c.visible);
        if (items.length === 0) return null;
        return (
          <section key="certificates" className="resume-avoid-break">
            <SectionHeader label="Certificates" sectionKey="certificates" />
            <div className="space-y-[2pt]" style={{ fontSize: effectiveBodySize, lineHeight: effectiveLeading }}>
              {items.map((cert) => (
                <div key={cert.id} className="flex items-baseline justify-between gap-3">
                  <div className="text-slate-900">
                    <span className="font-bold">{cert.title}</span>
                    {cert.issuer && <span className="text-slate-700"> | {cert.issuer}</span>}
                  </div>
                  {cert.date && (
                    <span
                      className="text-slate-600 whitespace-nowrap shrink-0 tabular-nums"
                      style={{ fontSize: isCompact || isLatex ? '7.9pt' : '8.4pt' }}
                    >
                      {cert.date}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'achievements': {
        const items = content.achievements.filter((a) => a.visible && a.text.trim());
        if (items.length === 0) return null;
        return (
          <section key="achievements" className="resume-avoid-break">
            <SectionHeader label="Achievements & Profiles" sectionKey="achievements" />
            <ul
              className="list-disc pl-4.5 space-y-[1.5pt] text-slate-800"
              style={{ fontSize: effectiveBodySize, lineHeight: effectiveLeading }}
            >
              {items.map((ach) => (
                <li key={ach.id}>{ach.text}</li>
              ))}
            </ul>
          </section>
        );
      }

      case 'custom': {
        const secs = content.customSections.filter((s) => s.visible && s.items.length > 0);
        if (secs.length === 0) return null;
        return (
          <React.Fragment key="custom">
            {secs.map((sec) => (
              <section key={sec.id} className="resume-avoid-break">
                <SectionHeader label={sec.title || 'Additional'} sectionKey="custom" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3pt' }}>
                  {sec.items.map((item) => (
                    <div key={item.id} style={{ fontSize: effectiveBodySize, lineHeight: effectiveLeading }}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {item.title}
                          {item.subtitle ? (
                            <span className="font-normal text-slate-700"> — {item.subtitle}</span>
                          ) : null}
                        </span>
                        {item.date && (
                          <span className="text-slate-600 text-[8.3pt] whitespace-nowrap shrink-0 tabular-nums">
                            {item.date}
                          </span>
                        )}
                      </div>
                      {item.details && <p className="text-slate-800 m-0">{item.details}</p>}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </React.Fragment>
        );
      }

      case 'personal': {
        const pd = content.basics.personalDetails;
        const rows = [
          ["Father's Name", pd.fatherName],
          ['Date of Birth', pd.dateOfBirth],
          ['Nationality', pd.nationality],
          ['Category', pd.category],
          ['Languages Known', pd.languagesKnown],
          ['Permanent Address', pd.permanentAddress],
        ].filter(([, v]) => Boolean(v?.trim()));
        if (rows.length === 0) return null;
        return (
          <section key="personal" className="resume-avoid-break">
            <SectionHeader label="Personal Details" sectionKey="personal" />
            <div
              className="grid grid-cols-2 gap-x-6 gap-y-[2pt]"
              style={{ fontSize: isCompact ? '8pt' : '8.6pt', lineHeight: 1.35 }}
            >
              {rows.map(([label, val]) => (
                <div key={label} className={label === 'Permanent Address' ? 'col-span-2' : ''}>
                  <span className="font-bold text-slate-900">{label}: </span>
                  <span className="text-slate-800">{val}</span>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'declaration': {
        if (!content.declaration.text.trim()) return null;
        return (
          <section key="declaration" className="resume-avoid-break">
            <SectionHeader label="Declaration" sectionKey="declaration" />
            <p
              className="text-slate-800"
              style={{ fontSize: isCompact ? '8pt' : '8.6pt', lineHeight: 1.38, margin: 0 }}
            >
              {content.declaration.text}
            </p>
            <div
              className="flex items-end justify-between mt-6"
              style={{ fontSize: isCompact ? '8pt' : '8.6pt' }}
            >
              <div className="space-y-0.5 text-slate-700">
                <div>
                  <span className="font-semibold text-slate-900">Place:</span>{' '}
                  {content.declaration.place || '_____________'}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Date:</span>{' '}
                  {content.declaration.date || '_____________'}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-slate-900">{content.basics.fullName || 'Signature'}</div>
                <div className="text-[7.5pt] text-slate-500">Applicant Signature</div>
              </div>
            </div>
          </section>
        );
      }
    }
  };

  return (
    <div
      className={`resume-paper ${pageSizeClass} ${effectivePad}`}
      style={{
        fontFamily,
        fontSize: effectiveBodySize,
        lineHeight: effectiveLeading,
        borderTop: isEuropass ? `4px solid ${accent}` : undefined,
      }}
    >
      {/* Header Zone */}
      <header
        className={`${sectionClickClass} ${
          isGov || isEuropass || (showPhoto && content.basics.photoUrl)
            ? 'flex items-start justify-between gap-5 pb-2 border-b border-slate-300'
            : isModern
              ? 'text-left pb-2 border-b-2'
              : 'text-center pb-1.5'
        }`}
        style={
          isModern && !(isGov || isEuropass || (showPhoto && content.basics.photoUrl))
            ? { borderColor: accent }
            : isEuropass
              ? { borderColor: accent }
              : undefined
        }
        onClick={() => interactive && onSelectSection?.('basics')}
      >
        <div
          className={
            isGov || isEuropass || (showPhoto && content.basics.photoUrl)
              ? 'flex-1 min-w-0'
              : 'w-full'
          }
        >
          <h1
            className="text-slate-950 font-bold tracking-tight"
            style={{
              fontFamily: displayFont,
              fontSize:
                isCompact || isLatex ? '17.5pt' : isExecutive ? '21pt' : isModern ? '19.5pt' : '20pt',
              lineHeight: 1.15,
              margin: 0,
              color: isGov || isEuropass ? accent : '#020617',
            }}
          >
            {content.basics.fullName || 'Your Name'}
          </h1>

          {content.basics.headline && (
            <p
              className="font-semibold mt-[2pt]"
              style={{
                fontSize: isCompact || isLatex ? '9pt' : '9.7pt',
                color: isModern || isExecutive || isGov || isEuropass || isFresherEdu ? accent : '#1F2937',
                margin: '2pt 0 0 0',
              }}
            >
              {content.basics.headline}
            </p>
          )}

          {/* Contact Metadata Row */}
          {(content.basics.email || content.basics.phone || content.basics.location) && (
            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-[4pt] text-slate-700 ${
                isGov || isModern || isEuropass || (showPhoto && content.basics.photoUrl)
                  ? 'justify-start'
                  : 'justify-center'
              }`}
              style={{ fontSize: isCompact || isLatex ? '7.8pt' : '8.4pt' }}
            >
              {content.basics.email && (
                <a
                  href={`mailto:${content.basics.email}`}
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: isClassic || isFinance ? '#1D4ED8' : undefined }}
                >
                  <Mail className="w-2.5 h-2.5 shrink-0" style={PRINT_ICON_STYLE} />
                  <span>{content.basics.email}</span>
                </a>
              )}
              {content.basics.email && (content.basics.phone || content.basics.location) && (
                <span className="text-slate-400">|</span>
              )}
              {content.basics.phone && (
                <a
                  href={`tel:${content.basics.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1 tabular-nums hover:underline"
                >
                  <Phone className="w-2.5 h-2.5 shrink-0" style={PRINT_ICON_STYLE} />
                  <span>{content.basics.phone}</span>
                </a>
              )}
              {content.basics.phone && content.basics.location && (
                <span className="text-slate-400">|</span>
              )}
              {content.basics.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-2.5 h-2.5 shrink-0" style={PRINT_ICON_STYLE} />
                  <span>{content.basics.location}</span>
                </span>
              )}
            </div>
          )}

          {/* Links Row */}
          {content.basics.links.filter((l) => l.label || l.url).length > 0 && (
            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-[2.5pt] text-slate-800 ${
                isGov || isModern || isEuropass || (showPhoto && content.basics.photoUrl)
                  ? 'justify-start'
                  : 'justify-center'
              }`}
              style={{ fontSize: isCompact || isLatex ? '7.7pt' : '8.2pt' }}
            >
              {content.basics.links
                .filter((l) => l.label || l.url)
                .map((lnk, idx) => (
                  <React.Fragment key={lnk.id}>
                    {idx > 0 && <span className="text-slate-400">|</span>}
                    <a
                      href={normalizeUrl(lnk.url || lnk.label)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                      style={{ color: isModern || isEuropass ? accent : '#1D4ED8' }}
                    >
                      {linkIcon(lnk.type)}
                      <span>{lnk.label || lnk.url}</span>
                    </a>
                  </React.Fragment>
                ))}
            </div>
          )}
        </div>

        {/* Locked Passport-Size Photo Box */}
        {showPhoto && (content.basics.photoUrl || isGov || isEuropass) && (
          <PassportPhotoFrame
            photoUrl={content.basics.photoUrl}
            showEmptyPlaceholder={isGov || isEuropass}
            accentColor={accent}
          />
        )}
      </header>

      {/* Blank State Guidance */}
      {!hasAnyBasics &&
        !content.summary &&
        content.experience.length === 0 &&
        content.projects.length === 0 &&
        content.education.length === 0 && (
          <div className="mt-16 text-center text-slate-400 px-8 py-12 border border-dashed border-slate-200 rounded-md no-print">
            <p className="text-sm font-medium text-slate-600">Your blank canvas is ready</p>
            <p className="text-xs mt-1">
              Begin typing in the Editor, import an existing file, or load a sample profile to preview the layout.
            </p>
          </div>
        )}

      {/* Ordered Resume Sections */}
      <div className="mt-1">{settings.sectionOrder.map((key) => renderSection(key))}</div>
    </div>
  );
};
