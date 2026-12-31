import { jsPDF } from 'jspdf';
import { CoverLetterDraft, ResumeProfile, SectionKey } from '../types/resume';
import { drawPdfIcon, ExportIconType, normalizeLinkIconType } from './exportIcons';
import {
  cleanCoverLetterSignOff,
  formatInstitutionWithLocation,
  normalizeUrl,
} from './resumeHelpers';

const PT_TO_MM = 0.352778;

const PDF_DENSITY = {
  cozy: {
    marginX: 16,
    marginTop: 12.5,
    marginBottom: 12.5,
    bodyPt: 9.8,
    leading: 1.34,
    sectionGapMm: 3.1,
    itemGapMm: 2.0,
  },
  balanced: {
    marginX: 14,
    marginTop: 10.5,
    marginBottom: 10.5,
    bodyPt: 9.3,
    leading: 1.24,
    sectionGapMm: 2.1,
    itemGapMm: 1.35,
  },
  dense: {
    marginX: 11,
    marginTop: 8,
    marginBottom: 8,
    bodyPt: 8.6,
    leading: 1.18,
    sectionGapMm: 1.6,
    itemGapMm: 0.95,
  },
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#111827').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [17, 24, 39];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function pdfSafeText(raw: string): string {
  // jsPDF standard fonts support Latin-1 cleanly; normalize smart typography to prevent garbled glyphs
  return (raw || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/ {2,}/g, (m) => (m.length > 3 ? m : ' '))
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

interface LinkSegment {
  text: string;
  url?: string;
  icon?: ExportIconType;
  isSeparator?: boolean;
  iconColor?: [number, number, number];
}

function drawInlineLinksRow(
  doc: jsPDF,
  segments: LinkSegment[],
  startX: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  align: 'left' | 'center',
  linkColor: [number, number, number],
  textColor: [number, number, number],
  sepColor: [number, number, number] = [148, 163, 184]
): number {
  doc.setFontSize(fontSize);
  const iconSize = Math.max(2.35, fontSize * PT_TO_MM * 0.92);
  const iconGap = 1.15;

  const segWidth = (seg: LinkSegment, textOverride?: string) => {
    const t = textOverride !== undefined ? textOverride : pdfSafeText(seg.text);
    const iw = seg.icon ? iconSize + iconGap : 0;
    return iw + doc.getTextWidth(t);
  };

  // Group into wrapped lines cleanly without leaving leading separators
  const lines: LinkSegment[][] = [[]];
  let currentWidth = 0;

  for (const seg of segments) {
    const cleanText = pdfSafeText(seg.text);
    const w = segWidth(seg, cleanText);
    if (lines[lines.length - 1].length > 0 && currentWidth + w > maxWidth) {
      if (seg.isSeparator) continue;
      lines.push([{ ...seg, text: cleanText.trimStart() }]);
      currentWidth = segWidth(seg, cleanText.trimStart());
    } else {
      lines[lines.length - 1].push({ ...seg, text: cleanText });
      currentWidth += w;
    }
  }

  let curY = y;
  for (const line of lines) {
    const totalW = line.reduce((acc, s) => acc + segWidth(s, s.text), 0);
    let x = align === 'center' ? startX + (maxWidth - totalW) / 2 : startX;
    for (const seg of line) {
      const iw = seg.icon ? iconSize + iconGap : 0;
      if (seg.icon) {
        const iconRgb = seg.iconColor || (seg.url ? linkColor : textColor);
        const iconY = curY - iconSize * 0.78;
        drawPdfIcon(doc, seg.icon, x, iconY, iconSize, iconRgb);
      }
      const textX = x + iw;
      const w = doc.getTextWidth(seg.text);
      if (seg.url) {
        doc.setTextColor(linkColor[0], linkColor[1], linkColor[2]);
        doc.textWithLink(seg.text, textX, curY, { url: seg.url });
      } else if (seg.isSeparator) {
        doc.setTextColor(sepColor[0], sepColor[1], sepColor[2]);
        doc.text(seg.text, textX, curY);
      } else {
        doc.setTextColor(textColor[0], textColor[1], textColor[2]);
        doc.text(seg.text, textX, curY);
      }
      x += iw + w;
    }
    curY += lineHeight;
  }
  return curY;
}

function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Resume'
  );
}

export function exportResumeToPdf(profile: ResumeProfile): void {
  const { content, settings } = profile;
  const hidden = new Set(settings.hiddenSections);
  const templateId = settings.templateId;
  const isLetter = settings.pageSize === 'letter';
  const pageW = isLetter ? 215.9 : 210;
  const pageH = isLetter ? 279.4 : 297;

  const isCompact = templateId === 'compact' || templateId === 'latex-swe';
  const isGov = templateId === 'gov-psu-photo';
  const isModern = templateId === 'modern-tech';
  const isTwoCol = templateId === 'two-column';
  const isEuropass = templateId === 'europass';
  const isSerif =
    templateId === 'classic-ats' ||
    templateId === 'academic' ||
    templateId === 'executive' ||
    templateId === 'latex-swe' ||
    templateId === 'finance-tabular';

  const baseFont = isSerif ? 'times' : 'helvetica';
  const accentRgb = hexToRgb(settings.accentColor || '#111827');
  const darkInk: [number, number, number] = [15, 23, 42];
  const bodyInk: [number, number, number] = [30, 41, 59];
  const mutedInk: [number, number, number] = [71, 85, 105];
  const linkInk: [number, number, number] =
    templateId === 'classic-ats' || templateId === 'finance-tabular'
      ? [29, 78, 216]
      : accentRgb;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isLetter ? 'letter' : 'a4',
    compress: true,
  });

  // Match live HTML paper canvas geometry 1:1 — zero auto-shrinking
  const baseDensity = PDF_DENSITY[settings.density] || PDF_DENSITY.balanced;
  const marginX = isCompact ? PDF_DENSITY.dense.marginX : baseDensity.marginX;
  const marginTop = isCompact ? PDF_DENSITY.dense.marginTop : baseDensity.marginTop;
  const marginBottom = isCompact ? PDF_DENSITY.dense.marginBottom : baseDensity.marginBottom;
  const baseFontSize = isCompact ? 8.5 : baseDensity.bodyPt;
  const leading = isCompact ? 1.2 : baseDensity.leading;
  const smallFontSize = isCompact ? 7.9 : Math.max(8.0, baseFontSize - 0.9);
  const lineH = baseFontSize * leading * PT_TO_MM;
  const sectionGap = isCompact ? 1.55 : baseDensity.sectionGapMm;
  const itemGap = isCompact ? 0.9 : baseDensity.itemGapMm;
  const bulletGap = isCompact ? 0.1 : 0.18;
  const headerLinkInk: [number, number, number] =
    templateId === 'modern-tech' || templateId === 'europass' ? accentRgb : [29, 78, 216];
  const emailInk: [number, number, number] =
    templateId === 'classic-ats' || templateId === 'finance-tabular' ? [29, 78, 216] : bodyInk;

  // Build clickable header segments WITH matching vector icons
  const contactSegments: LinkSegment[] = [];
  if (content.basics.email.trim()) {
    contactSegments.push({
      text: content.basics.email.trim(),
      url: `mailto:${content.basics.email.trim()}`,
      icon: 'mail',
      iconColor: emailInk,
    });
  }
  if (content.basics.phone.trim()) {
    if (contactSegments.length) contactSegments.push({ text: '  |  ', isSeparator: true });
    contactSegments.push({
      text: content.basics.phone.trim(),
      url: `tel:${content.basics.phone.replace(/\s+/g, '')}`,
      icon: 'phone',
      iconColor: mutedInk,
    });
  }
  if (content.basics.location.trim()) {
    if (contactSegments.length) contactSegments.push({ text: '  |  ', isSeparator: true });
    contactSegments.push({
      text: content.basics.location.trim(),
      icon: 'location',
      iconColor: mutedInk,
    });
  }

  const linkSegments: LinkSegment[] = [];
  content.basics.links
    .filter((l) => l.label.trim() || l.url.trim())
    .forEach((l, idx) => {
      if (idx > 0) linkSegments.push({ text: '  |  ', isSeparator: true });
      linkSegments.push({
        text: (l.label || l.url).trim(),
        url: normalizeUrl(l.url || l.label),
        icon: normalizeLinkIconType(l.type),
        iconColor: headerLinkInk,
      });
    });

  // Helper to embed passport photo cleanly
  const drawPhoto = (x: number, y: number, w: number, h: number) => {
    const src = content.basics.photoUrl;
    if (src && src.startsWith('data:image/')) {
      const fmt = src.includes('image/png') ? 'PNG' : 'JPEG';
      try {
        doc.addImage(src, fmt, x, y, w, h, undefined, 'FAST');
        doc.setDrawColor(...accentRgb);
        doc.setLineWidth(0.3);
        doc.rect(x, y, w, h);
      } catch {
        // Skip invalid image safely
      }
    } else if (isGov || isEuropass) {
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.3);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.rect(x, y, w, h);
      doc.setLineDashPattern([], 0);
      doc.setFont(baseFont, 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...mutedInk);
      doc.text('Passport Photo', x + w / 2, y + h / 2 - 1, { align: 'center' });
      doc.text('35 x 45 mm', x + w / 2, y + h / 2 + 2.5, { align: 'center' });
    }
  };

  // Dedicated Two-Column Sidebar PDF Layout
  if (isTwoCol) {
    const sideW = 63;
    const mainX = sideW + 8;
    const mainW = pageW - mainX - 11;

    // Tinted sidebar backdrop on page 1
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, sideW, pageH, 'F');
    doc.setFillColor(...accentRgb);
    doc.rect(0, 0, 2.2, pageH, 'F');

    let sy = 14;
    if (content.basics.showPhoto && content.basics.photoUrl) {
      drawPhoto((sideW - 28) / 2 + 1, sy, 28, 35);
      sy += 40;
    }

    // Sidebar heading helper
    const sideHeading = (label: string) => {
      sy += 3.5;
      doc.setFont(baseFont, 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...accentRgb);
      doc.text(pdfSafeText(label.toUpperCase()), 7, sy);
      sy += 1.4;
      doc.setDrawColor(...accentRgb);
      doc.setLineWidth(0.35);
      doc.line(7, sy, sideW - 5, sy);
      sy += 3.8;
    };

    sideHeading('Contact');
    doc.setFont(baseFont, 'normal');
    doc.setFontSize(7.6);
    const sideMaxW = sideW - 12;
    const addSideLink = (txt: string, url?: string, icon?: ExportIconType) => {
      if (!txt.trim()) return;
      const iconSz = 2.6;
      const textX = icon ? 7 + iconSz + 1.3 : 7;
      const wrapped = doc.splitTextToSize(pdfSafeText(txt), sideMaxW - (icon ? iconSz + 1.3 : 0)) as string[];
      wrapped.forEach((ln, idx) => {
        if (idx === 0 && icon) {
          drawPdfIcon(doc, icon, 7, sy - iconSz * 0.78, iconSz, url ? accentRgb : mutedInk);
        }
        if (url && idx === 0) {
          doc.setTextColor(...linkInk);
          doc.textWithLink(ln, textX, sy, { url });
        } else {
          doc.setTextColor(...(url ? linkInk : bodyInk));
          doc.text(ln, textX, sy);
        }
        sy += 3.6;
      });
      sy += 0.9;
    };
    addSideLink(content.basics.email, content.basics.email ? `mailto:${content.basics.email}` : undefined, 'mail');
    addSideLink(content.basics.phone, content.basics.phone ? `tel:${content.basics.phone.replace(/\s+/g, '')}` : undefined, 'phone');
    addSideLink(content.basics.location, undefined, 'location');
    content.basics.links.forEach((l) =>
      addSideLink(l.label || l.url, normalizeUrl(l.url || l.label), normalizeLinkIconType(l.type))
    );

    if (!hidden.has('skills')) {
      const groups = content.skillGroups.filter((g) => g.visible && g.items.length > 0);
      if (groups.length > 0) {
        sideHeading('Skills');
        for (const g of groups) {
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(7.6);
          doc.setTextColor(...darkInk);
          doc.text(pdfSafeText(g.category), 7, sy);
          sy += 3.2;
          doc.setFont(baseFont, 'normal');
          doc.setFontSize(7.3);
          doc.setTextColor(...bodyInk);
          const lines = doc.splitTextToSize(pdfSafeText(g.items.join(', ')), sideMaxW) as string[];
          lines.forEach((ln) => {
            doc.text(ln, 7, sy);
            sy += 3.1;
          });
          sy += 1.6;
        }
      }
    }

    if (!hidden.has('certificates')) {
      const certs = content.certificates.filter((c) => c.visible);
      if (certs.length > 0) {
        sideHeading('Certificates');
        for (const c of certs) {
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(7.3);
          doc.setTextColor(...darkInk);
          const lines = doc.splitTextToSize(pdfSafeText(c.title), sideMaxW) as string[];
          lines.forEach((ln) => {
            doc.text(ln, 7, sy);
            sy += 3;
          });
          if (c.issuer || c.date) {
            doc.setFont(baseFont, 'normal');
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText([c.issuer, c.date].filter(Boolean).join(' · ')), 7, sy);
            sy += 3.2;
          }
          sy += 1.2;
        }
      }
    }

    // Main column
    let y = 14;
    const ensureMainPage = (needed = 12) => {
      if (y + needed > pageH - marginBottom) {
        doc.addPage();
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, sideW, pageH, 'F');
        doc.setFillColor(...accentRgb);
        doc.rect(0, 0, 2.2, pageH, 'F');
        y = 14;
      }
    };

    doc.setFont(baseFont, 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...darkInk);
    doc.text(pdfSafeText(content.basics.fullName || 'Your Name'), mainX, y);
    y += 5.5;
    if (content.basics.headline) {
      doc.setFont(baseFont, 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...accentRgb);
      const hl = doc.splitTextToSize(pdfSafeText(content.basics.headline), mainW) as string[];
      hl.forEach((ln) => {
        doc.text(ln, mainX, y);
        y += 4;
      });
    }
    y += 2;

    const drawMainHeading = (title: string) => {
      ensureMainPage(12);
      y += sectionGap * 0.7;
      doc.setFont(baseFont, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...accentRgb);
      doc.text(pdfSafeText(title.toUpperCase()), mainX, y);
      y += 1.3;
      doc.setDrawColor(...accentRgb);
      doc.setLineWidth(0.4);
      doc.line(mainX, y, mainX + mainW, y);
      y += 3.8;
    };

    const drawWrapped = (text: string, size: number, style: 'normal' | 'bold' | 'italic', color: [number, number, number], indent = 0) => {
      doc.setFont(baseFont, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(pdfSafeText(text), mainW - indent) as string[];
      lines.forEach((ln) => {
        ensureMainPage(lineH + 2);
        doc.text(ln, mainX + indent, y);
        y += lineH;
      });
    };

    for (const key of settings.sectionOrder) {
      if (hidden.has(key) || key === 'skills' || key === 'certificates') continue;
      if (key === 'summary' && content.summary.trim()) {
        drawMainHeading('Summary');
        drawWrapped(content.summary.trim(), baseFontSize * 0.96, 'normal', bodyInk);
      } else if (key === 'experience') {
        const items = content.experience.filter((e) => e.visible);
        if (!items.length) continue;
        drawMainHeading('Experience');
        for (const exp of items) {
          ensureMainPage(14);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          doc.text(pdfSafeText(`${exp.company}${exp.role ? ` - ${exp.role}` : ''}`), mainX, y);
          doc.setFont(baseFont, 'normal');
          doc.setFontSize(smallFontSize);
          doc.setTextColor(...mutedInk);
          doc.text(
            pdfSafeText([exp.startDate, exp.endDate].filter(Boolean).join(' - ')),
            mainX + mainW,
            y,
            { align: 'right' }
          );
          y += lineH;
          if (exp.location) {
            doc.setFont(baseFont, 'italic');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(exp.location), mainX, y);
            y += lineH * 0.9;
          }
          for (const b of exp.bullets.filter((x) => x.trim())) {
            ensureMainPage(lineH + 1.5);
            doc.setFillColor(...bodyInk);
            doc.circle(mainX + 1.8, y - baseFontSize * PT_TO_MM * 0.34, 0.52, 'F');
            drawWrapped(b.trim(), baseFontSize, 'normal', bodyInk, 4.2);
            y += bulletGap * 0.5;
          }
          y += itemGap;
        }
      } else if (key === 'projects') {
        const items = content.projects.filter((p) => p.visible);
        if (!items.length) continue;
        drawMainHeading('Projects');
        for (const proj of items) {
          ensureMainPage(14);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          doc.text(pdfSafeText(proj.title), mainX, y);
          if (proj.dateRange) {
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(proj.dateRange), mainX + mainW, y, { align: 'right' });
          }
          y += lineH;
          if (proj.techStack) {
            drawWrapped(proj.techStack, smallFontSize, 'italic', accentRgb);
          }
          for (const b of proj.bullets.filter((x) => x.trim())) {
            ensureMainPage(lineH + 1.5);
            doc.setFillColor(...bodyInk);
            doc.circle(mainX + 1.8, y - baseFontSize * PT_TO_MM * 0.34, 0.52, 'F');
            drawWrapped(b.trim(), baseFontSize, 'normal', bodyInk, 4.2);
            y += bulletGap * 0.5;
          }
          if (proj.linkLabel || proj.linkUrl) {
            ensureMainPage(5);
            doc.setFont(baseFont, 'bold');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...darkInk);
            doc.text('Link: ', mainX, y);
            const lw = doc.getTextWidth('Link: ');
            doc.setFont(baseFont, 'normal');
            doc.setTextColor(...linkInk);
            doc.textWithLink(pdfSafeText(proj.linkLabel || proj.linkUrl), mainX + lw, y, {
              url: normalizeUrl(proj.linkUrl || proj.linkLabel),
            });
            y += lineH;
          }
          y += itemGap;
        }
      } else if (key === 'education') {
        const items = content.education.filter((e) => e.visible);
        if (!items.length) continue;
        drawMainHeading('Education');
        for (const edu of items) {
          ensureMainPage(11);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          doc.text(pdfSafeText(edu.institution), mainX, y);
          doc.setFont(baseFont, 'normal');
          doc.setFontSize(smallFontSize);
          doc.setTextColor(...mutedInk);
          doc.text(pdfSafeText(edu.dateRange || ''), mainX + mainW, y, { align: 'right' });
          y += lineH;
          drawWrapped(
            `${edu.degree}${edu.score ? `  (${edu.score})` : ''}`,
            smallFontSize + 0.4,
            'normal',
            bodyInk
          );
          if (edu.details) drawWrapped(edu.details, smallFontSize, 'italic', mutedInk);
          y += 1.2;
        }
      } else if (key === 'achievements') {
        const items = content.achievements.filter((a) => a.visible && a.text.trim());
        if (!items.length) continue;
        drawMainHeading('Achievements & Profiles');
        for (const a of items) {
          ensureMainPage(lineH + 1.5);
          doc.setFillColor(...bodyInk);
          doc.circle(mainX + 1.8, y - baseFontSize * PT_TO_MM * 0.34, 0.52, 'F');
          drawWrapped(a.text.trim(), baseFontSize, 'normal', bodyInk, 4.2);
          y += bulletGap * 0.5;
        }
      }
    }

    const safeName = sanitizeFileName(content.basics.fullName || profile.name);
    doc.save(`${safeName}.pdf`);
    return;
  }

  // Standard Single-Column, Gov/PSU Photo, Europass & LaTeX SWE Vector PDF Flow
  const contentW = pageW - marginX * 2;
  let y = marginTop;

  const ensurePage = (needed = 10) => {
    if (y + needed > pageH - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Top accent bar for Europass
  if (isEuropass) {
    doc.setFillColor(...accentRgb);
    doc.rect(0, 0, pageW, 3.2, 'F');
    y = marginTop + 2;
  }

  const showPhoto = (content.basics.showPhoto || isGov) && (Boolean(content.basics.photoUrl) || isGov);
  const headerAlign: 'left' | 'center' =
    showPhoto || isModern || isEuropass ? 'left' : 'center';
  const headerTextW = showPhoto ? contentW - 31 : contentW;

  // Draw Header Name & Headline (matching ResumeTemplates.tsx pt sizes 1:1)
  doc.setFont(baseFont, 'bold');
  const titlePt = isCompact
    ? 17.5
    : templateId === 'executive'
      ? 21
      : isModern
        ? 19.5
        : 20;
  doc.setFontSize(titlePt);
  doc.setTextColor(...(isGov || isEuropass ? accentRgb : darkInk));
  const displayName = pdfSafeText(content.basics.fullName || 'Your Name');
  const photoTopY = y;
  y += titlePt * PT_TO_MM * 0.92;
  if (headerAlign === 'center') {
    doc.text(displayName, pageW / 2, y, { align: 'center' });
  } else {
    doc.text(displayName, marginX, y);
  }
  y += isCompact ? 3.8 : 4.6;

  if (content.basics.headline.trim()) {
    doc.setFont(baseFont, 'bold');
    const headlinePt = isCompact ? 9 : 9.7;
    doc.setFontSize(headlinePt);
    doc.setTextColor(
      ...(isModern || templateId === 'executive' || isGov || isEuropass || templateId === 'fresher-edu'
        ? accentRgb
        : darkInk)
    );
    const hl = doc.splitTextToSize(pdfSafeText(content.basics.headline.trim()), headerTextW) as string[];
    hl.forEach((ln) => {
      if (headerAlign === 'center') {
        doc.text(ln, pageW / 2, y, { align: 'center' });
      } else {
        doc.text(ln, marginX, y);
      }
      y += headlinePt * 1.32 * PT_TO_MM;
    });
  }

  y += 0.9;
  doc.setFont(baseFont, 'normal');
  const contactPt = isCompact ? 7.8 : 8.4;
  const linkRowPt = isCompact ? 7.7 : 8.2;
  if (contactSegments.length) {
    y = drawInlineLinksRow(
      doc,
      contactSegments,
      marginX,
      y,
      headerTextW,
      contactPt,
      contactPt * 1.48 * PT_TO_MM,
      headerAlign,
      emailInk,
      bodyInk
    );
  }
  if (linkSegments.length) {
    y = drawInlineLinksRow(
      doc,
      linkSegments,
      marginX,
      y,
      headerTextW,
      linkRowPt,
      linkRowPt * 1.48 * PT_TO_MM,
      headerAlign,
      headerLinkInk,
      bodyInk
    );
  }

  if (showPhoto) {
    drawPhoto(pageW - marginX - 26, photoTopY, 26, 33);
    if (y < photoTopY + 35) y = photoTopY + 35;
  }

  if (isModern || isGov || isEuropass) {
    doc.setDrawColor(...accentRgb);
    doc.setLineWidth(isModern ? 0.65 : 0.4);
    doc.line(marginX, y + 0.4, pageW - marginX, y + 0.4);
    y += 3.0;
  } else {
    y += 1.4;
  }

  const drawSectionHeading = (title: string) => {
    ensurePage(22);
    y += sectionGap;
    doc.setFont(baseFont, 'bold');
    const headingPt = isCompact ? 8.6 : templateId === 'executive' ? 9.5 : 9.1;
    doc.setFontSize(headingPt);
    const headingColor: [number, number, number] =
      isModern || isGov || templateId === 'executive' || isEuropass || templateId === 'fresher-edu'
        ? accentRgb
        : darkInk;
    doc.setTextColor(headingColor[0], headingColor[1], headingColor[2]);
    doc.text(pdfSafeText(title.toUpperCase()), marginX, y);
    y += 1.25;
    const ruleColor: [number, number, number] =
      isModern || isGov || templateId === 'executive' || isEuropass || templateId === 'fresher-edu'
        ? accentRgb
        : [31, 41, 55];
    doc.setDrawColor(ruleColor[0], ruleColor[1], ruleColor[2]);
    doc.setLineWidth(templateId === 'latex-swe' ? 0.28 : isModern || isEuropass ? 0.52 : 0.35);
    doc.line(marginX, y, pageW - marginX, y);
    y += isCompact ? 3.1 : 3.5;
  };

  const drawWrappedLine = (
    text: string,
    size: number,
    style: 'normal' | 'bold' | 'italic',
    color: [number, number, number],
    indent = 0
  ) => {
    doc.setFont(baseFont, style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(pdfSafeText(text), contentW - indent) as string[];
    lines.forEach((ln) => {
      ensurePage(lineH + 1.5);
      doc.text(ln, marginX + indent, y);
      y += lineH;
    });
  };

  const drawBullet = (text: string) => {
    ensurePage(lineH + 1.5);
    doc.setFillColor(...bodyInk);
    doc.circle(marginX + 2.1, y - baseFontSize * PT_TO_MM * 0.34, 0.54, 'F');
    drawWrappedLine(text, baseFontSize, 'normal', bodyInk, 4.8);
    y += bulletGap;
  };

  const renderSection = (key: SectionKey) => {
    if (hidden.has(key)) return;

    switch (key) {
      case 'summary': {
        if (!content.summary.trim()) return;
        drawSectionHeading(
          isGov ? 'Career Objective' : templateId === 'executive' ? 'Executive Summary' : 'Summary'
        );
        drawWrappedLine(content.summary.trim(), baseFontSize, 'normal', bodyInk);
        break;
      }

      case 'skills': {
        const groups = content.skillGroups.filter((g) => g.visible && g.items.length > 0);
        if (!groups.length) return;
        drawSectionHeading(isEuropass ? 'Digital & Technical Skills' : 'Technical Skills');
        const labelColW = isEuropass ? 44 : isModern || isCompact ? 37 : 41;
        for (const g of groups) {
          ensurePage(lineH + 1.5);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...(isEuropass ? accentRgb : darkInk));
          doc.text(pdfSafeText(`${g.category}:`), marginX, y);
          doc.setFont(baseFont, 'normal');
          doc.setTextColor(...bodyInk);
          const wrapped = doc.splitTextToSize(
            pdfSafeText(g.items.join(', ')),
            contentW - labelColW
          ) as string[];
          wrapped.forEach((ln, idx) => {
            if (idx > 0) ensurePage(lineH + 1.5);
            doc.text(ln, marginX + labelColW, y);
            y += lineH;
          });
          y += 0.65;
        }
        break;
      }

      case 'experience': {
        const items = content.experience.filter((e) => e.visible);
        if (!items.length) return;
        drawSectionHeading('Relevant Experience');
        for (const exp of items) {
          ensurePage(14);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          const leftHead = `${exp.company || 'Organization'}${exp.role ? ` - ${exp.role}` : ''}`;
          const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(' - ');
          doc.text(pdfSafeText(leftHead), marginX, y);
          doc.setFont(baseFont, 'normal');
          doc.setFontSize(smallFontSize);
          doc.setTextColor(...mutedInk);
          doc.text(pdfSafeText(dateStr), pageW - marginX, y, { align: 'right' });
          y += lineH;
          if (exp.location) {
            doc.setFont(baseFont, 'italic');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(exp.location), marginX, y);
            y += lineH * 0.92;
          }
          exp.bullets.filter((b) => b.trim()).forEach((b) => drawBullet(b.trim()));
          y += itemGap;
        }
        break;
      }

      case 'projects': {
        const items = content.projects.filter((p) => p.visible);
        if (!items.length) return;
        drawSectionHeading(
          templateId === 'academic'
            ? 'Research & Technical Projects'
            : templateId === 'fresher-edu'
              ? 'Academic & Personal Projects'
              : 'Projects'
        );
        for (const proj of items) {
          // Estimate full project height so Link never splits onto the next page alone
          doc.setFont(baseFont, 'normal');
          doc.setFontSize(baseFontSize);
          const estBulletLines = proj.bullets
            .filter((b) => b.trim())
            .reduce(
              (acc, b) => acc + (doc.splitTextToSize(pdfSafeText(b.trim()), contentW - 4.8) as string[]).length,
              0
            );
          const estHeight =
            lineH + estBulletLines * lineH + proj.bullets.filter((b) => b.trim()).length * bulletGap + (proj.linkLabel || proj.linkUrl ? lineH + 1 : 0) + 2;
          ensurePage(Math.min(estHeight, pageH - marginTop - marginBottom - 4));
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          const titleTxt = pdfSafeText(proj.title || 'Project');
          const dateW = proj.dateRange ? 28 : 0;
          doc.text(titleTxt, marginX, y);
          const tw = doc.getTextWidth(titleTxt);
          if (proj.techStack) {
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...(isModern ? accentRgb : mutedInk));
            const maxTech = contentW - tw - dateW - 6;
            if (maxTech > 22) {
              const sepText = '  |  ';
              const sepW = doc.getTextWidth(sepText);
              const clipped = doc.splitTextToSize(pdfSafeText(proj.techStack), Math.max(10, maxTech - sepW)) as string[];
              doc.text(sepText + (clipped[0] || ''), marginX + tw + 0.5, y);
            }
          }
          if (proj.dateRange) {
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(proj.dateRange), pageW - marginX, y, { align: 'right' });
          }
          y += lineH;
          proj.bullets.filter((b) => b.trim()).forEach((b) => drawBullet(b.trim()));
          if (proj.linkLabel || proj.linkUrl) {
            ensurePage(5);
            doc.setFont(baseFont, 'bold');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...darkInk);
            doc.text('Link: ', marginX, y);
            const lw = doc.getTextWidth('Link: ');
            doc.setFont(baseFont, 'normal');
            doc.setTextColor(...headerLinkInk);
            doc.textWithLink(pdfSafeText(proj.linkLabel || proj.linkUrl), marginX + lw, y, {
              url: normalizeUrl(proj.linkUrl || proj.linkLabel),
            });
            y += lineH;
          }
          y += itemGap;
        }
        break;
      }

      case 'education': {
        const items = content.education.filter((e) => e.visible);
        if (!items.length) return;
        drawSectionHeading(isGov ? 'Educational Qualifications' : 'Education');
        if (isGov) {
          const cols = [contentW * 0.34, contentW * 0.38, contentW * 0.13, contentW * 0.15];
          const headers = ['Degree / Exam', 'Board / University', 'Year', 'CGPA / %'];
          ensurePage(14);
          // Table header
          doc.setFillColor(241, 245, 249);
          doc.setDrawColor(148, 163, 184);
          doc.setLineWidth(0.25);
          let cx = marginX;
          doc.rect(marginX, y - 3.2, contentW, 6.2, 'FD');
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(smallFontSize);
          doc.setTextColor(...darkInk);
          headers.forEach((h, i) => {
            doc.text(h, cx + 1.8, y + 0.8);
            if (i > 0) doc.line(cx, y - 3.2, cx, y + 3);
            cx += cols[i];
          });
          y += 3;

          for (const edu of items) {
            const cells = [
              pdfSafeText(edu.degree || '-'),
              pdfSafeText(formatInstitutionWithLocation(edu.institution, edu.location)),
              pdfSafeText(edu.dateRange || '-'),
              pdfSafeText(edu.score || '-'),
            ];
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize - 0.3);
            const wrappedCols = cells.map((c, i) => doc.splitTextToSize(c, cols[i] - 3.2) as string[]);
            const maxLines = Math.max(...wrappedCols.map((w) => w.length), 1);
            const rowH = maxLines * 3.5 + 2.5;
            ensurePage(rowH + 2);
            let rx = marginX;
            doc.setDrawColor(203, 213, 225);
            doc.rect(marginX, y, contentW, rowH);
            wrappedCols.forEach((lines, i) => {
              if (i > 0) doc.line(rx, y, rx, y + rowH);
              doc.setTextColor(...(i === 0 ? darkInk : bodyInk));
              lines.forEach((ln, li) => {
                doc.text(ln, rx + 1.6, y + 3.6 + li * 3.4);
              });
              rx += cols[i];
            });
            y += rowH;
          }
          y += 1.5;
        } else {
          for (const edu of items) {
            ensurePage(16);
            doc.setFont(baseFont, 'bold');
            doc.setFontSize(baseFontSize);
            doc.setTextColor(...darkInk);
            doc.text(pdfSafeText(edu.institution || 'Institution'), marginX, y);
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(edu.location || ''), pageW - marginX, y, { align: 'right' });
            y += lineH;
            doc.setFont(baseFont, 'italic');
            doc.setFontSize(baseFontSize);
            doc.setTextColor(...bodyInk);
            doc.text(
              pdfSafeText(`${edu.degree}${edu.score ? `  |  ${edu.score}` : ''}`),
              marginX,
              y
            );
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(edu.dateRange || ''), pageW - marginX, y, { align: 'right' });
            y += lineH;
            if (edu.details) {
              drawWrappedLine(edu.details, smallFontSize, 'normal', mutedInk);
            }
            y += isCompact ? 1 : 1.8;
          }
        }
        break;
      }

      case 'certificates': {
        const items = content.certificates.filter((c) => c.visible);
        if (!items.length) return;
        drawSectionHeading('Certificates');
        for (const c of items) {
          ensurePage(lineH + 2);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(baseFontSize);
          doc.setTextColor(...darkInk);
          const head = pdfSafeText(c.title);
          doc.text(head, marginX, y);
          const hw = doc.getTextWidth(head);
          if (c.issuer) {
            doc.setFont(baseFont, 'normal');
            doc.setTextColor(...bodyInk);
            doc.text(pdfSafeText(`  |  ${c.issuer}`), marginX + hw + 0.6, y);
          }
          if (c.date) {
            doc.setFont(baseFont, 'normal');
            doc.setFontSize(smallFontSize);
            doc.setTextColor(...mutedInk);
            doc.text(pdfSafeText(c.date), pageW - marginX, y, { align: 'right' });
          }
          y += lineH;
        }
        break;
      }

      case 'achievements': {
        const items = content.achievements.filter((a) => a.visible && a.text.trim());
        if (!items.length) return;
        drawSectionHeading('Achievements & Profiles');
        items.forEach((a) => drawBullet(a.text.trim()));
        break;
      }

      case 'custom': {
        for (const sec of content.customSections.filter((s) => s.visible && s.items.length > 0)) {
          drawSectionHeading(sec.title || 'Additional');
          for (const item of sec.items) {
            ensurePage(9);
            doc.setFont(baseFont, 'bold');
            doc.setFontSize(baseFontSize);
            doc.setTextColor(...darkInk);
            doc.text(
              pdfSafeText(`${item.title}${item.subtitle ? ` - ${item.subtitle}` : ''}`),
              marginX,
              y
            );
            if (item.date) {
              doc.setFont(baseFont, 'normal');
              doc.setFontSize(smallFontSize);
              doc.setTextColor(...mutedInk);
              doc.text(pdfSafeText(item.date), pageW - marginX, y, { align: 'right' });
            }
            y += lineH;
            if (item.details) {
              drawWrappedLine(item.details, baseFontSize * 0.96, 'normal', bodyInk);
            }
          }
        }
        break;
      }

      case 'personal': {
        const pd = content.basics.personalDetails;
        const pairs = [
          ["Father's Name", pd.fatherName],
          ['Date of Birth', pd.dateOfBirth],
          ['Nationality', pd.nationality],
          ['Category', pd.category],
          ['Languages Known', pd.languagesKnown],
          ['Permanent Address', pd.permanentAddress],
        ].filter(([, v]) => Boolean(v?.trim()));
        if (!pairs.length) return;
        drawSectionHeading('Personal Details');
        for (const [k, v] of pairs) {
          ensurePage(lineH + 1.5);
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(smallFontSize + 0.4);
          doc.setTextColor(...darkInk);
          doc.text(pdfSafeText(`${k}: `), marginX, y);
          doc.setFont(baseFont, 'normal');
          doc.setTextColor(...bodyInk);
          const lines = doc.splitTextToSize(pdfSafeText(v), contentW - 36) as string[];
          lines.forEach((ln, idx) => {
            if (idx > 0) ensurePage(lineH + 1);
            doc.text(ln, marginX + 36, y);
            y += lineH * 0.95;
          });
        }
        break;
      }

      case 'declaration': {
        if (!content.declaration.text.trim()) return;
        drawSectionHeading('Declaration');
        drawWrappedLine(content.declaration.text.trim(), smallFontSize + 0.4, 'normal', bodyInk);
        ensurePage(16);
        y += 8;
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(smallFontSize + 0.3);
        doc.setTextColor(...bodyInk);
        doc.text(pdfSafeText(`Place: ${content.declaration.place || '____________'}`), marginX, y);
        doc.setFont(baseFont, 'bold');
        doc.setTextColor(...darkInk);
        doc.text(pdfSafeText(content.basics.fullName || 'Signature'), pageW - marginX, y, {
          align: 'right',
        });
        y += lineH;
        doc.setFont(baseFont, 'normal');
        doc.setTextColor(...bodyInk);
        doc.text(pdfSafeText(`Date: ${content.declaration.date || '____________'}`), marginX, y);
        doc.setFontSize(7.2);
        doc.setTextColor(...mutedInk);
        doc.text('Applicant Signature', pageW - marginX, y, { align: 'right' });
        break;
      }
    }
  };

  for (const key of settings.sectionOrder) {
    renderSection(key);
  }

  const safeName = sanitizeFileName(content.basics.fullName || profile.name);
  doc.save(`${safeName}.pdf`);
}

export function exportCoverLetterToPdf(draft: CoverLetterDraft, profile: ResumeProfile): void {
  const { basics } = profile.content;
  const accentRgb = hexToRgb(profile.settings.accentColor || '#1D4ED8');
  const darkInk: [number, number, number] = [15, 23, 42];
  const bodyInk: [number, number, number] = [30, 41, 59];
  const mutedInk: [number, number, number] = [71, 85, 105];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: profile.settings.pageSize === 'letter' ? 'letter' : 'a4',
    compress: true,
  });

  const pageW = profile.settings.pageSize === 'letter' ? 215.9 : 210;
  const marginX = 20;
  const contentW = pageW - marginX * 2;
  let y = 20;

  // Letterhead
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...darkInk);
  doc.text(pdfSafeText(basics.fullName || 'Your Name'), marginX, y);
  y += 6;
  if (basics.headline) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...accentRgb);
    doc.text(pdfSafeText(basics.headline), marginX, y);
    y += 5;
  }

  const contactSegs: LinkSegment[] = [];
  if (basics.email) {
    contactSegs.push({
      text: basics.email,
      url: `mailto:${basics.email}`,
      icon: 'mail',
      iconColor: accentRgb,
    });
  }
  if (basics.phone) {
    if (contactSegs.length) contactSegs.push({ text: '  |  ', isSeparator: true });
    contactSegs.push({
      text: basics.phone,
      url: `tel:${basics.phone.replace(/\s+/g, '')}`,
      icon: 'phone',
      iconColor: mutedInk,
    });
  }
  if (basics.location) {
    if (contactSegs.length) contactSegs.push({ text: '  |  ', isSeparator: true });
    contactSegs.push({
      text: basics.location,
      icon: 'location',
      iconColor: mutedInk,
    });
  }
  if (contactSegs.length) {
    y = drawInlineLinksRow(doc, contactSegs, marginX, y, contentW, 8.8, 4.4, 'left', accentRgb, mutedInk);
  }

  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.5);
  doc.line(marginX, y + 1.5, pageW - marginX, y + 1.5);
  y += 12;

  const today = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...mutedInk);
  doc.text(today, marginX, y);
  y += 8;

  doc.setTextColor(...darkInk);
  if (draft.recipient) {
    doc.text(pdfSafeText(draft.recipient), marginX, y);
    y += draft.company ? 5.2 : 8;
  }
  if (draft.company) {
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafeText(draft.company), marginX, y);
    y += 8;
  }

  if (draft.subject) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(pdfSafeText(`Subject: ${draft.subject}`), marginX, y);
    y += 9;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.3);
  doc.setTextColor(...bodyInk);
  doc.text(pdfSafeText(draft.greeting || 'Dear Hiring Manager,'), marginX, y);
  y += 7.5;

  for (const para of draft.bodyParagraphs.filter((p) => p.trim())) {
    const lines = doc.splitTextToSize(pdfSafeText(para.trim()), contentW) as string[];
    for (const ln of lines) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.text(ln, marginX, y);
      y += 5.4;
    }
    y += 4;
  }

  y += 4;
  const cleanedSignOff = cleanCoverLetterSignOff(draft.signOff || 'Sincerely,', basics.fullName || '');
  doc.text(pdfSafeText(cleanedSignOff), marginX, y);
  y += 7.5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkInk);
  doc.text(pdfSafeText(basics.fullName || 'Your Name'), marginX, y);

  const safeName = sanitizeFileName(`${basics.fullName || 'Cover_Letter'}_${draft.company || 'Application'}`);
  doc.save(`${safeName}_Cover_Letter.pdf`);
}
