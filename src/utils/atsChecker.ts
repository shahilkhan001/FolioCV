import { AtsIssue, AtsReport, ResumeProfile } from '../types/resume';

const STRONG_ACTION_VERBS = new Set([
  'achieved', 'architected', 'automated', 'built', 'created', 'debugged', 'delivered',
  'deployed', 'designed', 'developed', 'drove', 'eliminated', 'engineered', 'enhanced',
  'established', 'executed', 'expanded', 'generated', 'implemented', 'improved',
  'increased', 'integrated', 'launched', 'led', 'maintained', 'migrated', 'modeled',
  'monitored', 'optimized', 'orchestrated', 'parsed', 'planned', 'produced', 'published',
  'raised', 'reduced', 'refactored', 'resolved', 'scaled', 'secured', 'shipped',
  'simplified', 'solved', 'standardized', 'streamlined', 'tested', 'trained', 'unified',
  'validated', 'won', 'conducted', 'containerized', 'benchmarked', 'collaborated',
  'authored', 'analyzed', 'accelerated', 'boosted', 'configured', 'migrated', 'processed',
]);

const WEAK_OPENERS = ['worked on', 'helped with', 'responsible for', 'assisted in', 'tasked with', 'made a', 'did ', 'handled '];

export function evaluateAts(profile: ResumeProfile): AtsReport {
  const { content, settings } = profile;
  const hidden = new Set(settings.hiddenSections);
  const issues: AtsIssue[] = [];
  let score = 100;

  // 1. Contact basics
  const { fullName, email, phone, location, links } = content.basics;
  if (!fullName.trim()) {
    score -= 18;
    issues.push({
      id: 'name-missing',
      severity: 'critical',
      section: 'basics',
      title: 'Full name is missing',
      detail: 'Add your full name so recruiters and ATS parsers can index your profile.',
    });
  }
  if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    score -= 12;
    issues.push({
      id: 'email-issue',
      severity: 'critical',
      section: 'basics',
      title: 'Valid email address missing',
      detail: 'Include a professional email address in the header.',
    });
  }
  if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
    score -= 8;
    issues.push({
      id: 'phone-issue',
      severity: 'warning',
      section: 'basics',
      title: 'Phone number incomplete',
      detail: 'Provide a reachable 10+ digit phone number with country code.',
    });
  }
  if (!location.trim()) {
    score -= 3;
    issues.push({
      id: 'location-missing',
      severity: 'warning',
      section: 'basics',
      title: 'City/location not listed',
      detail: 'Adding your city helps recruiters filter for regional or hybrid eligibility.',
    });
  }
  if (links.filter((l) => l.url.trim()).length === 0) {
    score -= 6;
    issues.push({
      id: 'links-missing',
      severity: 'warning',
      section: 'basics',
      title: 'No GitHub or LinkedIn link',
      detail: 'Technical recruiters expect at least a LinkedIn or GitHub profile link.',
    });
  } else {
    issues.push({
      id: 'contact-ok',
      severity: 'pass',
      section: 'basics',
      title: 'Contact details verified',
      detail: `${links.filter((l) => l.url.trim()).length} clickable profile link(s) included in header.`,
    });
  }

  // 2. Photo check for Gov/PSU template
  if (settings.templateId === 'gov-psu-photo' && !content.basics.photoUrl) {
    score -= 4;
    issues.push({
      id: 'gov-photo-missing',
      severity: 'warning',
      section: 'basics',
      title: 'Passport-size photo not uploaded',
      detail: 'The Gov / PSU Photo CV layout reserves a top-right frame for a passport-size photo.',
    });
  }

  // 3. Summary check
  if (!hidden.has('summary')) {
    const sumWords = content.summary.trim().split(/\s+/).filter(Boolean).length;
    if (sumWords === 0) {
      score -= 4;
      issues.push({
        id: 'summary-empty',
        severity: 'warning',
        section: 'summary',
        title: 'Summary section is enabled but empty',
        detail: 'Add a concise 2–3 sentence summary or hide this section to eliminate blank space.',
      });
    } else if (sumWords > 65) {
      score -= 3;
      issues.push({
        id: 'summary-long',
        severity: 'warning',
        section: 'summary',
        title: 'Summary exceeds recommended length',
        detail: `Currently ${sumWords} words. Keep it under 55 words for rapid recruiter review.`,
      });
    }
  }

  // 4. Skills check
  const activeSkills = hidden.has('skills')
    ? []
    : content.skillGroups.filter((g) => g.visible).flatMap((g) => g.items.filter(Boolean));
  if (activeSkills.length < 6) {
    score -= 8;
    issues.push({
      id: 'skills-low',
      severity: 'warning',
      section: 'skills',
      title: 'Few technical skills listed',
      detail: 'Add at least 8–12 categorized skills (Languages, Frameworks, CS Fundamentals, Tools).',
    });
  } else {
    issues.push({
      id: 'skills-ok',
      severity: 'pass',
      section: 'skills',
      title: 'Categorized skills ready for ATS matching',
      detail: `${activeSkills.length} distinct skills organized cleanly by category.`,
    });
  }

  // 5. Bullets audit (action verbs, quantification, length, weak openers)
  const expBullets = hidden.has('experience')
    ? []
    : content.experience.filter((e) => e.visible).flatMap((e) => e.bullets.filter((b) => b.trim()));
  const projBullets = hidden.has('projects')
    ? []
    : content.projects.filter((p) => p.visible).flatMap((p) => p.bullets.filter((b) => b.trim()));
  const allBullets = [...expBullets, ...projBullets];

  const quantifiedBulletCount = allBullets.filter((b) =>
    /(\d+%|\d+\+|\b\d{2,}\b|\$\d+|ms\b|sec\b|x\b|kb\b|mb\b|gb\b)/i.test(b)
  ).length;
  const strongVerbCount = allBullets.filter((b) => {
    const first = b.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, '').toLowerCase() || '';
    return STRONG_ACTION_VERBS.has(first);
  }).length;
  const weakOpenerCount = allBullets.filter((b) => {
    const lower = b.trim().toLowerCase();
    return WEAK_OPENERS.some((w) => lower.startsWith(w));
  }).length;
  const longBulletCount = allBullets.filter((b) => b.trim().split(/\s+/).length > 32).length;

  if (allBullets.length === 0) {
    score -= 18;
    issues.push({
      id: 'bullets-missing',
      severity: 'critical',
      section: 'projects',
      title: 'No experience or project bullets found',
      detail: 'Add concrete bullet points under Experience or Projects explaining what you built and its impact.',
    });
  } else {
    if (weakOpenerCount > 0) {
      score -= Math.min(8, weakOpenerCount * 3);
      issues.push({
        id: 'weak-openers',
        severity: 'warning',
        section: 'experience',
        title: `${weakOpenerCount} bullet(s) start with passive phrasing`,
        detail: 'Replace "Worked on" or "Responsible for" with strong verbs like Built, Engineered, or Reduced.',
      });
    }
    const quantRatio = quantifiedBulletCount / allBullets.length;
    if (quantRatio < 0.3) {
      score -= 8;
      issues.push({
        id: 'low-metrics',
        severity: 'warning',
        section: 'experience',
        title: 'Quantifiable impact recommended',
        detail: `${quantifiedBulletCount} of ${allBullets.length} bullet points include measurable metrics (percentage, latency, scale, or users).`,
      });
    } else {
      issues.push({
        id: 'metrics-ok',
        severity: 'pass',
        section: 'experience',
        title: 'Strong quantified results',
        detail: `${quantifiedBulletCount} of ${allBullets.length} bullets include measurable metrics.`,
      });
    }
    if (longBulletCount > 0) {
      score -= Math.min(5, longBulletCount * 2);
      issues.push({
        id: 'long-bullets',
        severity: 'warning',
        section: 'projects',
        title: `${longBulletCount} bullet(s) exceed 32 words`,
        detail: 'Condense extended bullet points to 1–2 concise lines for improved readability.',
      });
    }
    if (strongVerbCount / allBullets.length >= 0.65) {
      issues.push({
        id: 'verbs-ok',
        severity: 'pass',
        section: 'experience',
        title: 'Strong action verbs across bullets',
        detail: `${strongVerbCount} of ${allBullets.length} bullets open with recruiter-preferred action verbs.`,
      });
    }
  }

  // 6. Education & CGPA
  const activeEdu = hidden.has('education') ? [] : content.education.filter((e) => e.visible);
  if (activeEdu.length === 0) {
    score -= 10;
    issues.push({
      id: 'edu-missing',
      severity: 'critical',
      section: 'education',
      title: 'Education section is empty',
      detail: 'List your degree, institution, graduation year, and CGPA/percentage.',
    });
  } else if (activeEdu.every((e) => !e.score.trim())) {
    score -= 3;
    issues.push({
      id: 'edu-score-missing',
      severity: 'warning',
      section: 'education',
      title: 'Academic score omitted',
      detail: 'Campus recruiting and government/PSU applications typically expect CGPA or percentage.',
    });
  }

  // 7. Word count balance
  const textBlob = [
    content.basics.fullName,
    content.basics.headline,
    hidden.has('summary') ? '' : content.summary,
    activeSkills.join(' '),
    ...allBullets,
    ...content.education.filter((e) => e.visible).map((e) => `${e.institution} ${e.degree} ${e.details}`),
    ...content.certificates.filter((c) => c.visible).map((c) => `${c.title} ${c.issuer}`),
    ...content.achievements.filter((a) => a.visible).map((a) => a.text),
  ]
    .join(' ')
    .trim();
  const wordCount = textBlob ? textBlob.split(/\s+/).filter(Boolean).length : 0;

  if (wordCount > 780) {
    score -= 5;
    issues.push({
      id: 'word-count-high',
      severity: 'warning',
      section: 'summary',
      title: 'Resume may exceed a single page',
      detail: `Approximately ${wordCount} words. Consider Compact One-Page or trimming secondary entries if targeting one page.`,
    });
  } else if (wordCount >= 220) {
    issues.push({
      id: 'word-count-ok',
      severity: 'pass',
      section: 'summary',
      title: 'Balanced content length',
      detail: `Approximately ${wordCount} words — within the recommended range for a focused resume.`,
    });
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const severityOrder = { critical: 0, warning: 1, pass: 2 };
  issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return {
    score: clampedScore,
    wordCount,
    bulletCount: allBullets.length,
    quantifiedBulletCount,
    issues,
  };
}
