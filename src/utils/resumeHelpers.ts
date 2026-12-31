import { DEFAULT_SECTION_ORDER } from '../data/sampleResume';
import { ResumeContent, ResumeProfile } from '../types/resume';

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '#';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function sanitizePastedLine(text: string): string {
  return text
    .replace(/[\u2022\u2023\u25E6\u2043\u2219\uF0B7]/g, ' ')
    .replace(/[\r\t]+/g, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-*]\s+/, '')
    .trim();
}

export function sanitizeBulletsBlock(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => sanitizePastedLine(line))
    .filter(Boolean);
}

export function buildProfileFromParsed(
  parsed: Record<string, any>,
  name = 'Imported Resume',
  existingPhoto = ''
): ResumeProfile {
  const basics = parsed?.basics || {};
  const pd = basics?.personalDetails || {};

  const content: ResumeContent = {
    basics: {
      fullName: String(basics.fullName || '').trim(),
      headline: String(basics.headline || '').trim(),
      email: String(basics.email || '').trim(),
      phone: String(basics.phone || '').trim(),
      location: String(basics.location || '').trim(),
      links: Array.isArray(basics.links)
        ? basics.links
            .filter((l: any) => l && (l.label || l.url))
            .slice(0, 8)
            .map((l: any) => ({
              id: makeId('lnk'),
              label: String(l.label || l.url || '').trim(),
              url: String(l.url || l.label || '').trim(),
              type: ['linkedin', 'github', 'portfolio', 'leetcode', 'other'].includes(l.type)
                ? l.type
                : 'other',
            }))
        : [],
      photoUrl: existingPhoto,
      showPhoto: Boolean(existingPhoto),
      personalDetails: {
        dateOfBirth: String(pd.dateOfBirth || '').trim(),
        fatherName: String(pd.fatherName || '').trim(),
        nationality: String(pd.nationality || '').trim(),
        languagesKnown: String(pd.languagesKnown || '').trim(),
        permanentAddress: String(pd.permanentAddress || '').trim(),
        category: String(pd.category || '').trim(),
      },
    },
    summary: String(parsed?.summary || '').trim(),
    skillGroups: Array.isArray(parsed?.skillGroups)
      ? parsed.skillGroups
          .filter((g: any) => g && g.category)
          .slice(0, 12)
          .map((g: any) => ({
            id: makeId('sk'),
            category: String(g.category).trim(),
            items: Array.isArray(g.items)
              ? g.items.map((x: any) => String(x).trim()).filter(Boolean)
              : [],
            visible: true,
          }))
      : [],
    experience: Array.isArray(parsed?.experience)
      ? parsed.experience.slice(0, 12).map((e: any) => ({
          id: makeId('exp'),
          company: String(e.company || '').trim(),
          role: String(e.role || '').trim(),
          location: String(e.location || '').trim(),
          startDate: String(e.startDate || '').trim(),
          endDate: String(e.endDate || '').trim(),
          bullets: Array.isArray(e.bullets)
            ? e.bullets.map((b: any) => sanitizePastedLine(String(b))).filter(Boolean)
            : [],
          visible: true,
        }))
      : [],
    projects: Array.isArray(parsed?.projects)
      ? parsed.projects.slice(0, 12).map((p: any) => ({
          id: makeId('proj'),
          title: String(p.title || '').trim(),
          techStack: String(p.techStack || '').trim(),
          dateRange: String(p.dateRange || '').trim(),
          linkLabel: String(p.linkLabel || '').trim(),
          linkUrl: String(p.linkUrl || '').trim(),
          bullets: Array.isArray(p.bullets)
            ? p.bullets.map((b: any) => sanitizePastedLine(String(b))).filter(Boolean)
            : [],
          visible: true,
        }))
      : [],
    education: Array.isArray(parsed?.education)
      ? parsed.education.slice(0, 8).map((ed: any) => ({
          id: makeId('edu'),
          institution: String(ed.institution || '').trim(),
          degree: String(ed.degree || '').trim(),
          location: String(ed.location || '').trim(),
          dateRange: String(ed.dateRange || '').trim(),
          score: String(ed.score || '').trim(),
          details: String(ed.details || '').trim(),
          visible: true,
        }))
      : [],
    certificates: Array.isArray(parsed?.certificates)
      ? parsed.certificates.slice(0, 14).map((c: any) => ({
          id: makeId('cert'),
          title: String(c.title || '').trim(),
          issuer: String(c.issuer || '').trim(),
          date: String(c.date || '').trim(),
          credentialUrl: String(c.credentialUrl || '').trim(),
          visible: true,
        }))
      : [],
    achievements: Array.isArray(parsed?.achievements)
      ? parsed.achievements
          .map((a: any) => sanitizePastedLine(typeof a === 'string' ? a : String(a?.text || '')))
          .filter(Boolean)
          .slice(0, 14)
          .map((text: string) => ({ id: makeId('ach'), text, visible: true }))
      : [],
    customSections: [],
    declaration: {
      text: 'I hereby declare that the information furnished above is true, complete, and correct to the best of my knowledge and belief.',
      place: '',
      date: '',
    },
  };

  const hasPersonal = Object.values(content.basics.personalDetails).some(Boolean);

  return {
    id: makeId('cv'),
    name,
    targetRole: content.basics.headline || '',
    isMaster: false,
    isImported: true,
    parentId: null,
    updatedAt: new Date().toISOString(),
    settings: {
      templateId: hasPersonal ? 'gov-psu-photo' : 'classic-ats',
      pageSize: 'a4',
      density: 'balanced',
      accentColor: hasPersonal ? '#1E293B' : '#111827',
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: hasPersonal ? ['custom'] : ['personal', 'declaration', 'custom'],
    },
    content,
  };
}

export function exportProfileToJson(profile: ResumeProfile): void {
  const safeName = (profile.content.basics.fullName || profile.name || 'resume')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'resume'}.foliocv.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isValidProfileObject(data: unknown): data is ResumeProfile {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.settings === 'object' &&
    obj.settings !== null &&
    typeof obj.content === 'object' &&
    obj.content !== null
  );
}

/**
 * Combines institution name and location without repeating the city
 * (e.g., "National Institute of Technology, Jaipur" + "Jaipur, India" -> avoids ", Jaipur, Jaipur, India").
 */
export function formatInstitutionWithLocation(institution: string, location?: string): string {
  const inst = (institution || '').trim();
  const loc = (location || '').trim();
  if (!loc) return inst;
  if (!inst) return loc;
  const cityToken = loc.split(',')[0].trim();
  if (cityToken.length >= 3 && inst.toLowerCase().includes(cityToken.toLowerCase())) {
    const rest = loc.slice(cityToken.length).replace(/^[,\s]+/, '').trim();
    return rest ? `${inst}, ${rest}` : inst;
  }
  return `${inst}, ${loc}`;
}

/**
 * Strips a trailing applicant full name from cover-letter sign-offs like "Warm regards, Aarav Sharma"
 * so the printed bold signature block never duplicates the name.
 */
export function cleanCoverLetterSignOff(signOff: string, fullName: string): string {
  const clean = (signOff || 'Sincerely,').trim();
  const name = (fullName || '').trim();
  if (!name) return clean;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = clean.replace(new RegExp(`[,\\s\\n]+${escaped}\\s*$`, 'i'), '').trim();
  if (!stripped) return 'Sincerely,';
  return /[,:;!]$/.test(stripped) ? stripped : `${stripped},`;
}

