import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopPosition,
  TabStopType,
  TextRun,
  WidthType,
} from 'docx';
import { CoverLetterDraft, ResumeProfile, SectionKey } from '../types/resume';
import { createIconPngBytes, ExportIconType, normalizeLinkIconType } from './exportIcons';
import {
  cleanCoverLetterSignOff,
  formatInstitutionWithLocation,
  normalizeUrl,
} from './resumeHelpers';

function hexClean(hex: string): string {
  return hex.replace('#', '').toUpperCase() || '111827';
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return {
      bytes,
      type: rawType === 'png' ? 'png' : 'jpg',
    };
  } catch {
    return null;
  }
}

export async function exportResumeToDocx(profile: ResumeProfile): Promise<void> {
  const { content, settings } = profile;
  const hidden = new Set(settings.hiddenSections);
  const accent = hexClean(settings.accentColor);
  const isGov = settings.templateId === 'gov-psu-photo';
  const isModern = settings.templateId === 'modern-tech';
  const isCompact = settings.templateId === 'compact';
  const isAcademic = settings.templateId === 'academic';

  const isLatex = settings.templateId === 'latex-swe';
  const isFinance = settings.templateId === 'finance-tabular';
  const isExecutive = settings.templateId === 'executive';
  const bodyFont =
    settings.templateId === 'modern-tech' ||
    settings.templateId === 'compact' ||
    settings.templateId === 'gov-psu-photo' ||
    settings.templateId === 'europass' ||
    settings.templateId === 'fresher-edu' ||
    settings.templateId === 'two-column'
      ? 'Calibri'
      : isAcademic || settings.templateId === 'classic-ats' || isLatex || isFinance || isExecutive
        ? 'Georgia'
        : 'Calibri';
  const baseSize = isCompact || isLatex ? 17 : settings.density === 'cozy' ? 20 : settings.density === 'dense' ? 17 : 19; // half-points (19 = 9.5pt)
  const headingSize = isCompact || isLatex ? 18 : 19;
  const rightTab = settings.pageSize === 'letter' ? TabStopPosition.MAX : 10460;

  const sectionHeading = (title: string): Paragraph =>
    new Paragraph({
      keepNext: true,
      spacing: { before: isCompact || isLatex ? 120 : 170, after: 55 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: isModern ? 10 : 6,
          color: isModern || isGov ? accent : '374151',
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: headingSize,
          font: bodyFont,
          color: isModern || isGov ? accent : '111827',
        }),
      ],
    });

  const buildBullet = (text: string): Paragraph =>
    new Paragraph({
      bullet: { level: 0 },
      spacing: { before: 15, after: isCompact ? 20 : 35, line: isCompact ? 245 : 265 },
      children: [
        new TextRun({
          text,
          size: baseSize,
          font: bodyFont,
          color: '1F2937',
        }),
      ],
    });

  const docChildren: (Paragraph | Table)[] = [];

  const makeInlineIconRun = (type: ExportIconType, colorHex: string): ImageRun[] => {
    const bytes = createIconPngBytes(type, colorHex, 48);
    if (!bytes) return [];
    return [
      new ImageRun({
        type: 'png',
        data: bytes,
        transformation: { width: 9, height: 9 },
      }),
    ];
  };

  const isClassicOrFinance =
    settings.templateId === 'classic-ats' || settings.templateId === 'finance-tabular';
  const emailColorHex = isClassicOrFinance ? '1D4ED8' : '334155';
  const linkColorHex = isModern || settings.templateId === 'europass' ? accent : '1D4ED8';

  // Header contact lines with crisp inline icons & clickable mailto/tel links
  const contactRuns: (TextRun | ExternalHyperlink | ImageRun)[] = [];
  const pushContactSep = () => {
    if (contactRuns.length > 0) {
      contactRuns.push(new TextRun({ text: '   |   ', size: baseSize - 2, font: bodyFont, color: '94A3B8' }));
    }
  };
  if (content.basics.email.trim()) {
    pushContactSep();
    const iconRuns = makeInlineIconRun('mail', `#${emailColorHex}`);
    if (iconRuns.length > 0) {
      contactRuns.push(...iconRuns, new TextRun({ text: '  ', size: baseSize - 2, font: bodyFont }));
    }
    contactRuns.push(
      new ExternalHyperlink({
        link: `mailto:${content.basics.email.trim()}`,
        children: [
          new TextRun({
            text: content.basics.email.trim(),
            size: baseSize - 2,
            font: bodyFont,
            color: emailColorHex,
            underline: {},
          }),
        ],
      })
    );
  }
  if (content.basics.phone.trim()) {
    pushContactSep();
    const iconRuns = makeInlineIconRun('phone', '#475569');
    if (iconRuns.length > 0) {
      contactRuns.push(...iconRuns, new TextRun({ text: '  ', size: baseSize - 2, font: bodyFont }));
    }
    contactRuns.push(
      new ExternalHyperlink({
        link: `tel:${content.basics.phone.replace(/\s+/g, '')}`,
        children: [
          new TextRun({
            text: content.basics.phone.trim(),
            size: baseSize - 2,
            font: bodyFont,
            color: '334155',
          }),
        ],
      })
    );
  }
  if (content.basics.location.trim()) {
    pushContactSep();
    const iconRuns = makeInlineIconRun('location', '#475569');
    if (iconRuns.length > 0) {
      contactRuns.push(...iconRuns, new TextRun({ text: '  ', size: baseSize - 2, font: bodyFont }));
    }
    contactRuns.push(
      new TextRun({
        text: content.basics.location.trim(),
        size: baseSize - 2,
        font: bodyFont,
        color: '334155',
      })
    );
  }

  const linkRuns: (TextRun | ExternalHyperlink | ImageRun)[] = [];
  content.basics.links
    .filter((l) => l.label.trim() || l.url.trim())
    .forEach((l, idx) => {
      if (idx > 0) {
        linkRuns.push(new TextRun({ text: '   |   ', size: baseSize - 2, font: bodyFont, color: '94A3B8' }));
      }
      const iconRuns = makeInlineIconRun(normalizeLinkIconType(l.type), `#${linkColorHex}`);
      if (iconRuns.length > 0) {
        linkRuns.push(...iconRuns, new TextRun({ text: '  ', size: baseSize - 2, font: bodyFont }));
      }
      const href = normalizeUrl(l.url || l.label);
      linkRuns.push(
        new ExternalHyperlink({
          link: href,
          children: [
            new TextRun({
              text: l.label || l.url,
              size: baseSize - 2,
              font: bodyFont,
              color: linkColorHex,
              underline: {},
            }),
          ],
        })
      );
    });

  const parsedPhoto =
    (content.basics.showPhoto || isGov) && content.basics.photoUrl
      ? dataUrlToUint8Array(content.basics.photoUrl)
      : null;

  if (parsedPhoto || isGov) {
    const headerLeftParagraphs: Paragraph[] = [
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: content.basics.fullName || 'Your Name',
            bold: true,
            size: 38,
            font: bodyFont,
            color: '0F172A',
          }),
        ],
      }),
    ];
    if (content.basics.headline) {
      headerLeftParagraphs.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: content.basics.headline,
              bold: true,
              size: baseSize,
              font: bodyFont,
              color: accent,
            }),
          ],
        })
      );
    }
    if (contactRuns.length > 0) {
      headerLeftParagraphs.push(
        new Paragraph({
          spacing: { after: 30 },
          children: contactRuns,
        })
      );
    }
    if (linkRuns.length > 0) {
      headerLeftParagraphs.push(
        new Paragraph({
          spacing: { after: 30 },
          children: linkRuns,
        })
      );
    }

    const photoCellChildren: Paragraph[] = parsedPhoto
      ? [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new ImageRun({
                type: parsedPhoto.type,
                data: parsedPhoto.bytes,
                transformation: { width: 92, height: 115 },
              }),
            ],
          }),
        ]
      : [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 280, after: 280 },
            children: [
              new TextRun({
                text: 'Passport Photo\n(35 x 45 mm)',
                size: 16,
                font: bodyFont,
                color: '64748B',
              }),
            ],
          }),
        ];

    docChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE },
          bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE },
          right: { style: BorderStyle.NONE },
          insideVertical: { style: BorderStyle.NONE },
          insideHorizontal: { style: BorderStyle.NONE },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 78, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE },
                },
                children: headerLeftParagraphs,
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                borders: parsedPhoto
                  ? {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    }
                  : {
                      top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                      bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                      left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                      right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                    },
                children: photoCellChildren,
              }),
            ],
          }),
        ],
      })
    );
  } else {
    const headerAlign = isModern ? AlignmentType.LEFT : AlignmentType.CENTER;
    docChildren.push(
      new Paragraph({
        alignment: headerAlign,
        spacing: { after: 30 },
        children: [
          new TextRun({
            text: content.basics.fullName || 'Your Name',
            bold: true,
            size: 40,
            font: bodyFont,
            color: '0F172A',
          }),
        ],
      })
    );
    if (content.basics.headline) {
      docChildren.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: content.basics.headline,
              bold: true,
              size: baseSize,
              font: bodyFont,
              color: isModern ? accent : '334155',
            }),
          ],
        })
      );
    }
    if (contactRuns.length > 0) {
      docChildren.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { after: 25 },
          children: contactRuns,
        })
      );
    }
    if (linkRuns.length > 0) {
      docChildren.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { after: 40 },
          children: linkRuns,
        })
      );
    }
  }

  const renderSection = (key: SectionKey) => {
    if (hidden.has(key)) return;

    switch (key) {
      case 'summary': {
        if (!content.summary.trim()) return;
        docChildren.push(sectionHeading(isGov ? 'Career Objective' : 'Summary'));
        docChildren.push(
          new Paragraph({
            spacing: { after: 60, line: isCompact ? 245 : 265 },
            children: [
              new TextRun({
                text: content.summary.trim(),
                size: baseSize,
                font: bodyFont,
                color: '1F2937',
              }),
            ],
          })
        );
        break;
      }
      case 'skills': {
        const groups = content.skillGroups.filter((g) => g.visible && g.items.length > 0);
        if (groups.length === 0) return;
        docChildren.push(
          sectionHeading(
            settings.templateId === 'europass' ? 'Digital & Technical Skills' : 'Technical Skills'
          )
        );
        const noBorder = {
          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        };
        const skillRows = groups.map(
          (group) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 23, type: WidthType.PERCENTAGE },
                  borders: noBorder,
                  margins: {
                    top: isCompact || isLatex ? 22 : 34,
                    bottom: isCompact || isLatex ? 22 : 34,
                    left: 0,
                    right: 100,
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: isCompact || isLatex ? 235 : 255 },
                      children: [
                        new TextRun({
                          text: `${group.category}:`,
                          bold: true,
                          size: baseSize,
                          font: bodyFont,
                          color: settings.templateId === 'europass' ? accent : '0F172A',
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 77, type: WidthType.PERCENTAGE },
                  borders: noBorder,
                  margins: {
                    top: isCompact || isLatex ? 22 : 34,
                    bottom: isCompact || isLatex ? 22 : 34,
                    left: 60,
                    right: 0,
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: isCompact || isLatex ? 235 : 255 },
                      children: [
                        new TextRun({
                          text: group.items.join(', '),
                          size: baseSize,
                          font: isModern ? 'Consolas' : bodyFont,
                          color: '1F2937',
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        );
        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorder,
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
            rows: skillRows,
          })
        );
        break;
      }
      case 'experience': {
        const items = content.experience.filter((e) => e.visible);
        if (items.length === 0) return;
        docChildren.push(sectionHeading('Relevant Experience'));
        for (const exp of items) {
          const dateRange = [exp.startDate, exp.endDate].filter(Boolean).join(' – ');
          const noBorder = {
            top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          };
          docChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                ...noBorder,
                insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: 77, type: WidthType.PERCENTAGE },
                      borders: noBorder,
                      margins: { top: 70, bottom: 18, left: 0, right: 80 },
                      children: [
                        new Paragraph({
                          keepNext: true,
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: `${exp.company}${exp.role ? ` — ${exp.role}` : ''}`,
                              bold: true,
                              size: baseSize,
                              font: bodyFont,
                              color: '0F172A',
                            }),
                            ...(exp.location
                              ? [
                                  new TextRun({
                                    text: `  |  ${exp.location}`,
                                    size: baseSize - 1,
                                    font: bodyFont,
                                    color: '475569',
                                  }),
                                ]
                              : []),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 23, type: WidthType.PERCENTAGE },
                      borders: noBorder,
                      margins: { top: 70, bottom: 18, left: 40, right: 0 },
                      children: [
                        new Paragraph({
                          keepNext: true,
                          alignment: AlignmentType.RIGHT,
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: dateRange,
                              size: baseSize - 1,
                              font: bodyFont,
                              color: '334155',
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
          exp.bullets.filter((b) => b.trim()).forEach((b) => docChildren.push(buildBullet(b.trim())));
        }
        break;
      }
      case 'projects': {
        const items = content.projects.filter((p) => p.visible);
        if (items.length === 0) return;
        docChildren.push(
          sectionHeading(
            settings.templateId === 'academic'
              ? 'Research & Technical Projects'
              : settings.templateId === 'fresher-edu'
                ? 'Academic & Personal Projects'
                : 'Projects'
          )
        );
        const noBorder = {
          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        };
        for (const proj of items) {
          docChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                ...noBorder,
                insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: 77, type: WidthType.PERCENTAGE },
                      borders: noBorder,
                      margins: { top: 70, bottom: 18, left: 0, right: 80 },
                      children: [
                        new Paragraph({
                          keepNext: true,
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: proj.title,
                              bold: true,
                              size: baseSize,
                              font: bodyFont,
                              color: '0F172A',
                            }),
                            ...(proj.techStack
                              ? [
                                  new TextRun({
                                    text: `  |  ${proj.techStack}`,
                                    size: baseSize - 2,
                                    font: bodyFont,
                                    color: '475569',
                                  }),
                                ]
                              : []),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 23, type: WidthType.PERCENTAGE },
                      borders: noBorder,
                      margins: { top: 70, bottom: 18, left: 40, right: 0 },
                      children: [
                        new Paragraph({
                          keepNext: true,
                          alignment: AlignmentType.RIGHT,
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: proj.dateRange || '',
                              size: baseSize - 1,
                              font: bodyFont,
                              color: '334155',
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
          proj.bullets.filter((b) => b.trim()).forEach((b) => docChildren.push(buildBullet(b.trim())));
          if (proj.linkLabel || proj.linkUrl) {
            docChildren.push(
              new Paragraph({
                spacing: { before: 10, after: 30 },
                children: [
                  new TextRun({
                    text: 'Link: ',
                    bold: true,
                    size: baseSize - 2,
                    font: bodyFont,
                    color: '0F172A',
                  }),
                  new ExternalHyperlink({
                    link: normalizeUrl(proj.linkUrl || proj.linkLabel),
                    children: [
                      new TextRun({
                        text: proj.linkLabel || proj.linkUrl,
                        size: baseSize - 2,
                        font: bodyFont,
                        color: accent,
                        underline: {},
                      }),
                    ],
                  }),
                ],
              })
            );
          }
        }
        break;
      }
      case 'education': {
        const items = content.education.filter((e) => e.visible);
        if (items.length === 0) return;
        docChildren.push(sectionHeading(isGov ? 'Educational Qualifications' : 'Education'));
        if (isGov) {
          const tableRows = [
            new TableRow({
              children: ['Degree / Exam', 'Institution', 'Year', 'CGPA / %'].map(
                (label) =>
                  new TableCell({
                    shading: { fill: 'F1F5F9', type: ShadingType.CLEAR },
                    children: [
                      new Paragraph({
                        spacing: { before: 40, after: 40 },
                        children: [
                          new TextRun({ text: label, bold: true, size: baseSize - 2, font: bodyFont }),
                        ],
                      }),
                    ],
                  })
              ),
            }),
            ...items.map(
              (edu) =>
                new TableRow({
                  children: [
                    edu.degree,
                    formatInstitutionWithLocation(edu.institution, edu.location),
                    edu.dateRange,
                    edu.score || '—',
                  ].map(
                    (val) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            spacing: { before: 35, after: 35 },
                            children: [
                              new TextRun({ text: val || '—', size: baseSize - 2, font: bodyFont }),
                            ],
                          }),
                        ],
                      })
                  ),
                })
            ),
          ];
          docChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: tableRows,
            })
          );
        } else {
          for (const edu of items) {
            docChildren.push(
              new Paragraph({
                keepNext: true,
                tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
                spacing: { before: 65, after: 12 },
                children: [
                  new TextRun({
                    text: edu.institution,
                    bold: true,
                    size: baseSize,
                    font: bodyFont,
                    color: '0F172A',
                  }),
                  new TextRun({
                    text: `\t${edu.location || ''}`,
                    size: baseSize - 1,
                    font: bodyFont,
                    color: '334155',
                  }),
                ],
              })
            );
            docChildren.push(
              new Paragraph({
                keepNext: Boolean(edu.details),
                tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
                spacing: { after: edu.details ? 10 : 22 },
                children: [
                  new TextRun({
                    text: `${edu.degree}${edu.score ? `  |  ${edu.score}` : ''}`,
                    italics: true,
                    size: baseSize - 1,
                    font: bodyFont,
                    color: '334155',
                  }),
                  new TextRun({
                    text: `\t${edu.dateRange || ''}`,
                    size: baseSize - 1,
                    font: bodyFont,
                    color: '334155',
                  }),
                ],
              })
            );
            if (edu.details) {
              docChildren.push(
                new Paragraph({
                  spacing: { after: 30 },
                  children: [
                    new TextRun({
                      text: edu.details,
                      size: baseSize - 2,
                      font: bodyFont,
                      color: '475569',
                    }),
                  ],
                })
              );
            }
          }
        }
        break;
      }
      case 'certificates': {
        const items = content.certificates.filter((c) => c.visible);
        if (items.length === 0) return;
        docChildren.push(sectionHeading('Certificates'));
        for (const cert of items) {
          docChildren.push(
            new Paragraph({
              tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
              spacing: { before: 24, after: 24 },
              children: [
                new TextRun({
                  text: cert.title,
                  bold: true,
                  size: baseSize,
                  font: bodyFont,
                  color: '0F172A',
                }),
                ...(cert.issuer
                  ? [
                      new TextRun({
                        text: `  |  ${cert.issuer}`,
                        size: baseSize - 1,
                        font: bodyFont,
                        color: '334155',
                      }),
                    ]
                  : []),
                new TextRun({
                  text: `\t${cert.date || ''}`,
                  size: baseSize - 1,
                  font: bodyFont,
                  color: '334155',
                }),
              ],
            })
          );
        }
        break;
      }
      case 'achievements': {
        const items = content.achievements.filter((a) => a.visible && a.text.trim());
        if (items.length === 0) return;
        docChildren.push(sectionHeading('Achievements & Profiles'));
        items.forEach((a) => docChildren.push(buildBullet(a.text.trim())));
        break;
      }
      case 'custom': {
        for (const sec of content.customSections.filter((s) => s.visible && s.items.length > 0)) {
          docChildren.push(sectionHeading(sec.title || 'Additional Information'));
          for (const item of sec.items) {
            docChildren.push(
              new Paragraph({
                tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
                spacing: { before: 50, after: 15 },
                children: [
                  new TextRun({
                    text: item.title,
                    bold: true,
                    size: baseSize,
                    font: bodyFont,
                  }),
                  ...(item.subtitle
                    ? [new TextRun({ text: ` — ${item.subtitle}`, size: baseSize - 1, font: bodyFont })]
                    : []),
                  new TextRun({ text: `\t${item.date || ''}`, size: baseSize - 1, font: bodyFont }),
                ],
              })
            );
            if (item.details) {
              docChildren.push(buildBullet(item.details));
            }
          }
        }
        break;
      }
      case 'personal': {
        const pd = content.basics.personalDetails;
        const pairs: [string, string][] = [
          ["Father's Name", pd.fatherName],
          ['Date of Birth', pd.dateOfBirth],
          ['Nationality', pd.nationality],
          ['Category', pd.category],
          ['Languages Known', pd.languagesKnown],
          ['Permanent Address', pd.permanentAddress],
        ].filter((pair): pair is [string, string] => Boolean(pair[1]?.trim()));
        if (pairs.length === 0) return;
        docChildren.push(sectionHeading('Personal Details'));
        for (const [k, v] of pairs) {
          docChildren.push(
            new Paragraph({
              spacing: { before: 15, after: 20 },
              children: [
                new TextRun({ text: `${k}: `, bold: true, size: baseSize - 1, font: bodyFont }),
                new TextRun({ text: v, size: baseSize - 1, font: bodyFont }),
              ],
            })
          );
        }
        break;
      }
      case 'declaration': {
        if (!content.declaration.text.trim()) return;
        docChildren.push(sectionHeading('Declaration'));
        docChildren.push(
          new Paragraph({
            spacing: { before: 30, after: 80 },
            children: [
              new TextRun({
                text: content.declaration.text.trim(),
                size: baseSize - 1,
                font: bodyFont,
              }),
            ],
          })
        );
        docChildren.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: `Place: ${content.declaration.place || '__________'}    Date: ${content.declaration.date || '__________'}`,
                size: baseSize - 1,
                font: bodyFont,
              }),
              new TextRun({
                text: `\t${content.basics.fullName || 'Signature'}`,
                bold: true,
                size: baseSize - 1,
                font: bodyFont,
              }),
            ],
          })
        );
        break;
      }
    }
  };

  for (const key of settings.sectionOrder) {
    renderSection(key);
  }

  const marginSize = isCompact ? 540 : 720; // twips (720 = 0.5in)
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size:
              settings.pageSize === 'letter'
                ? { width: 12240, height: 15840 }
                : { width: 11906, height: 16838 },
            margin: {
              top: marginSize,
              bottom: marginSize,
              left: marginSize,
              right: marginSize,
            },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (content.basics.fullName || profile.name || 'resume')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName || 'resume'}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportCoverLetterToDocx(
  draft: CoverLetterDraft,
  profile: ResumeProfile
): Promise<void> {
  const { basics } = profile.content;
  const accent = hexClean(profile.settings.accentColor || '1D4ED8');
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: basics.fullName || 'Your Name',
          bold: true,
          size: 36,
          font: 'Calibri',
          color: '0F172A',
        }),
      ],
    }),
  ];
  if (basics.headline) {
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: basics.headline,
            size: 20,
            font: 'Calibri',
            color: accent,
          }),
        ],
      })
    );
  }
  const contactRuns: (TextRun | ExternalHyperlink)[] = [];
  if (basics.email) {
    contactRuns.push(
      new ExternalHyperlink({
        link: `mailto:${basics.email}`,
        children: [
          new TextRun({ text: basics.email, size: 18, font: 'Calibri', color: accent, underline: {} }),
        ],
      })
    );
  }
  if (basics.phone) {
    if (contactRuns.length) contactRuns.push(new TextRun({ text: '  |  ', size: 18, color: '64748B' }));
    contactRuns.push(
      new ExternalHyperlink({
        link: `tel:${basics.phone.replace(/\s+/g, '')}`,
        children: [new TextRun({ text: basics.phone, size: 18, font: 'Calibri', color: '334155' })],
      })
    );
  }
  if (basics.location) {
    if (contactRuns.length) contactRuns.push(new TextRun({ text: '  |  ', size: 18, color: '64748B' }));
    contactRuns.push(new TextRun({ text: basics.location, size: 18, font: 'Calibri', color: '334155' }));
  }
  if (contactRuns.length) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: accent } },
        children: contactRuns,
      })
    );
  }

  const today = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  children.push(
    new Paragraph({
      spacing: { before: 160, after: 140 },
      children: [new TextRun({ text: today, size: 20, font: 'Calibri', color: '475569' })],
    })
  );
  if (draft.recipient) {
    children.push(
      new Paragraph({
        spacing: { after: 20 },
        children: [new TextRun({ text: draft.recipient, size: 20, font: 'Calibri' })],
      })
    );
  }
  if (draft.company) {
    children.push(
      new Paragraph({
        spacing: { after: 140 },
        children: [new TextRun({ text: draft.company, bold: true, size: 20, font: 'Calibri' })],
      })
    );
  }
  if (draft.subject) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: `Subject: ${draft.subject}`,
            bold: true,
            size: 21,
            font: 'Calibri',
            color: '0F172A',
          }),
        ],
      })
    );
  }
  children.push(
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({ text: draft.greeting || 'Dear Hiring Manager,', size: 21, font: 'Calibri' }),
      ],
    })
  );
  for (const p of draft.bodyParagraphs.filter((x) => x.trim())) {
    children.push(
      new Paragraph({
        spacing: { after: 140, line: 285 },
        children: [new TextRun({ text: p.trim(), size: 21, font: 'Calibri', color: '1E293B' })],
      })
    );
  }
  const cleanedSignOff = cleanCoverLetterSignOff(draft.signOff || 'Sincerely,', basics.fullName || '');
  children.push(
    new Paragraph({
      spacing: { before: 120, after: 180 },
      children: [new TextRun({ text: cleanedSignOff, size: 21, font: 'Calibri' })],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: basics.fullName || 'Your Name',
          bold: true,
          size: 21,
          font: 'Calibri',
          color: '0F172A',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 960, bottom: 960, left: 1080, right: 1080 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = `${basics.fullName || 'Cover_Letter'}_${draft.company || 'Application'}`
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}_Cover_Letter.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
