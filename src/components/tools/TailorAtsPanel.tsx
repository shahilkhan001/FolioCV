import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  BulletSuggestion,
  ResumeProfile,
  SectionKey,
  TailorAnalysis,
} from '../../types/resume';
import { evaluateAts } from '../../utils/atsChecker';

const STORAGE_KEY_SUBTAB = 'foliocv.tailorSubTab.v1';
const STORAGE_KEY_TAILOR_STATE = 'foliocv.tailorState.v1';

interface SavedTailorEntry {
  jobDescription: string;
  targetRole: string;
  analysis: TailorAnalysis | null;
  dismissedKeys: string[];
}

function loadSubTab(): 'ats' | 'tailor' {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_SUBTAB);
    if (saved === 'ats' || saved === 'tailor') return saved;
  } catch {
    // ignore
  }
  return 'ats';
}

function loadAllTailorStates(): Record<string, SavedTailorEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TAILOR_STATE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveTailorEntry(profileId: string, entry: SavedTailorEntry) {
  try {
    const all = loadAllTailorStates();
    all[profileId] = entry;
    localStorage.setItem(STORAGE_KEY_TAILOR_STATE, JSON.stringify(all));
  } catch {
    // quota safeguard
  }
}

function readTailorEntry(profile: ResumeProfile): SavedTailorEntry {
  const saved = loadAllTailorStates()[profile.id];
  if (saved) {
    return {
      jobDescription: typeof saved.jobDescription === 'string' ? saved.jobDescription : profile.lastJobDescription || '',
      targetRole: typeof saved.targetRole === 'string' ? saved.targetRole : profile.targetRole || '',
      analysis: saved.analysis || null,
      dismissedKeys: Array.isArray(saved.dismissedKeys) ? saved.dismissedKeys : [],
    };
  }
  return {
    jobDescription: profile.lastJobDescription || '',
    targetRole: profile.targetRole || '',
    analysis: null,
    dismissedKeys: [],
  };
}

interface Props {
  profile: ResumeProfile;
  onChange: (next: ResumeProfile) => void;
  onJumpToSection: (section: SectionKey | 'basics') => void;
  onNotify: (msg: string) => void;
}

export const TailorAtsPanel: React.FC<Props> = ({
  profile,
  onChange,
  onJumpToSection,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'ats' | 'tailor'>(loadSubTab);
  const initialEntry = readTailorEntry(profile);
  const [jobDescription, setJobDescription] = useState(initialEntry.jobDescription);
  const [targetRole, setTargetRole] = useState(initialEntry.targetRole);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<TailorAnalysis | null>(initialEntry.analysis);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(
    () => new Set(initialEntry.dismissedKeys)
  );
  const [loadedProfileId, setLoadedProfileId] = useState(profile.id);

  // Sync sub-tab across refreshes and Studio pane switches
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, subTab);
    } catch {
      // ignore
    }
  }, [subTab]);

  // Reload saved tailoring state when switching between resume profiles
  useEffect(() => {
    if (profile.id === loadedProfileId) return;
    const nextEntry = readTailorEntry(profile);
    setJobDescription(nextEntry.jobDescription);
    setTargetRole(nextEntry.targetRole);
    setAnalysis(nextEntry.analysis);
    setDismissedKeys(new Set(nextEntry.dismissedKeys));
    setError('');
    setLoadedProfileId(profile.id);
  }, [profile, loadedProfileId]);

  // Persist current profile's JD draft, role, latest AI result, and dismissed suggestions
  useEffect(() => {
    if (profile.id !== loadedProfileId) return;
    saveTailorEntry(profile.id, {
      jobDescription,
      targetRole,
      analysis,
      dismissedKeys: Array.from(dismissedKeys),
    });
  }, [profile.id, loadedProfileId, jobDescription, targetRole, analysis, dismissedKeys]);

  const atsReport = useMemo(() => evaluateAts(profile), [profile]);

  const handleAnalyzeJd = async () => {
    if (jobDescription.trim().length < 25) {
      setError('Paste a full job description (at least 25 characters) to analyze alignment.');
      return;
    }
    setLoading(true);
    setError('');
    setDismissedKeys(new Set());
    try {
      const resp = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: profile.content,
          jobDescription: jobDescription.trim(),
          targetRole: targetRole.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not analyze job description.');
      } else {
        setAnalysis(data.analysis);
        onChange({
          ...profile,
          targetRole: targetRole.trim() || profile.targetRole,
          lastJobDescription: jobDescription.trim(),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      setError('Unable to reach the tailoring service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const applyMissingKeyword = (kw: string) => {
    if (profile.content.skillGroups.length === 0) {
      onNotify('Add a skill category in Editor first.');
      return;
    }
    const targetIdx = Math.max(
      0,
      profile.content.skillGroups.findIndex(
        (g) => /framework|backend|tools|other|skills/i.test(g.category)
      )
    );
    const updatedGroups = profile.content.skillGroups.map((g, idx) => {
      if (idx !== targetIdx) return g;
      if (g.items.some((i) => i.toLowerCase() === kw.toLowerCase())) return g;
      return { ...g, items: [...g.items, kw] };
    });
    onChange({
      ...profile,
      updatedAt: new Date().toISOString(),
      content: { ...profile.content, skillGroups: updatedGroups },
    });
    if (analysis) {
      setAnalysis({
        ...analysis,
        missingKeywords: analysis.missingKeywords.filter((k) => k !== kw),
        matchedKeywords: [...analysis.matchedKeywords, kw],
      });
    }
    onNotify(`Added "${kw}" to ${profile.content.skillGroups[targetIdx].category}.`);
  };

  const applyBulletSuggestion = (s: BulletSuggestion, key: string) => {
    if (s.section === 'experience') {
      onChange({
        ...profile,
        updatedAt: new Date().toISOString(),
        content: {
          ...profile.content,
          experience: profile.content.experience.map((exp) =>
            exp.id === s.itemId
              ? {
                  ...exp,
                  bullets: exp.bullets.map((b, i) =>
                    i === s.bulletIndex ? s.suggested : b
                  ),
                }
              : exp
          ),
        },
      });
    } else {
      onChange({
        ...profile,
        updatedAt: new Date().toISOString(),
        content: {
          ...profile.content,
          projects: profile.content.projects.map((p) =>
            p.id === s.itemId
              ? {
                  ...p,
                  bullets: p.bullets.map((b, i) =>
                    i === s.bulletIndex ? s.suggested : b
                  ),
                }
              : p
          ),
        },
      });
    }
    setDismissedKeys((prev) => new Set(prev).add(key));
  };

  const scoreTone = (s: number) =>
    s >= 80 ? 'text-emerald-700' : s >= 60 ? 'text-amber-700' : 'text-red-700';

  return (
    <div className="bg-white">
      <div className="px-4 pt-3 pb-2 border-b border-slate-200">
        <div className="inline-flex p-1 bg-slate-100 rounded-md w-full">
          <button
            type="button"
            onClick={() => setSubTab('ats')}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap ${
              subTab === 'ats' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            ATS Readiness
          </button>
          <button
            type="button"
            onClick={() => setSubTab('tailor')}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap ${
              subTab === 'tailor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Role Tailoring
          </button>
        </div>
      </div>

      {subTab === 'ats' ? (
        <div className="p-4 space-y-5">
          {/* Score summary */}
          <div className="border-b border-slate-200 pb-4 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">ATS Readiness Score</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {atsReport.wordCount} words · {atsReport.quantifiedBulletCount}/
                  {atsReport.bulletCount} quantified bullets
                </p>
              </div>
              <div className={`text-3xl font-bold font-mono tabular-nums ${scoreTone(atsReport.score)}`}>
                {atsReport.score}
                <span className="text-sm font-normal text-slate-400">/100</span>
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  atsReport.score >= 80
                    ? 'bg-emerald-600'
                    : atsReport.score >= 60
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, atsReport.score))}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {atsReport.issues.map((issue) => (
              <div
                key={issue.id}
                className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-100 last:border-0"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {issue.severity === 'critical' ? (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  ) : issue.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{issue.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">{issue.detail}</p>
                  </div>
                </div>
                {issue.severity !== 'pass' && (
                  <button
                    type="button"
                    onClick={() => onJumpToSection(issue.section)}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
                  >
                    Fix <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Target Role (optional)
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Backend Engineer (Node.js / PostgreSQL)"
                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Paste Job Description
              </label>
              <textarea
                rows={5}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job posting responsibilities, required skills, and qualifications here..."
                className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs text-slate-900 leading-relaxed resize-y focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleAnalyzeJd}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing job match...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Analyze Match & Suggest Edits
                </>
              )}
            </button>
            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
                {error}
              </p>
            )}
          </div>

          {analysis && (
            <div className="pt-3 border-t border-slate-200 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">JD Keyword Match</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAnalysis(null);
                        setDismissedKeys(new Set());
                      }}
                      className="text-[11px] text-slate-400 hover:text-slate-700"
                    >
                      Clear result
                    </button>
                    <span
                      className={`text-2xl font-bold font-mono tabular-nums ${scoreTone(
                        analysis.matchScore
                      )}`}
                    >
                      {analysis.matchScore}%
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      analysis.matchScore >= 80
                        ? 'bg-emerald-600'
                        : analysis.matchScore >= 60
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, analysis.matchScore))}%` }}
                  />
                </div>
              </div>

              {analysis.missingKeywords.length > 0 && (
                <div className="space-y-1.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-slate-800">Missing Keywords</p>
                    <p className="text-[11px] text-slate-500">Select a keyword to add it directly to your skills.</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.missingKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => applyMissingKeyword(kw)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-800 bg-slate-100 border border-slate-200 rounded hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                      >
                        <Plus className="w-3 h-3" />
                        {kw}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {analysis.matchedKeywords.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-800 mb-1">Matched Keywords</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {analysis.matchedKeywords.join(' · ')}
                  </p>
                </div>
              )}

              {analysis.recommendedHeadline && (
                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">Suggested Headline</span>
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          ...profile,
                          updatedAt: new Date().toISOString(),
                          content: {
                            ...profile.content,
                            basics: {
                              ...profile.content.basics,
                              headline: analysis.recommendedHeadline,
                            },
                          },
                        });
                        onNotify('Headline updated.');
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                  <p className="text-xs text-slate-700">{analysis.recommendedHeadline}</p>
                </div>
              )}

              {analysis.recommendedSummary && (
                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">Tailored Summary</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextHidden = profile.settings.hiddenSections.filter(
                          (s) => s !== 'summary'
                        );
                        onChange({
                          ...profile,
                          updatedAt: new Date().toISOString(),
                          settings: { ...profile.settings, hiddenSections: nextHidden },
                          content: { ...profile.content, summary: analysis.recommendedSummary },
                        });
                        onNotify('Summary updated.');
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {analysis.recommendedSummary}
                  </p>
                </div>
              )}

              {analysis.bulletSuggestions.length > 0 && (
                <div className="border-t border-slate-100 pt-3 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800">Bullet Alignment Edits</p>
                  {analysis.bulletSuggestions.map((s, idx) => {
                    const key = `${s.section}-${s.itemId}-${s.bulletIndex}-${idx}`;
                    if (dismissedKeys.has(key)) return null;
                    return (
                      <div
                        key={key}
                        className="rounded-md border border-slate-200 p-2.5 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 truncate">
                            {s.itemTitle}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => applyBulletSuggestion(s, key)}
                              className="text-xs font-medium text-[#1D4ED8] hover:underline"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDismissedKeys((prev) => new Set(prev).add(key))
                              }
                              className="text-xs text-slate-400 hover:text-slate-700"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 line-through">{s.original}</p>
                        <p className="text-slate-900 leading-snug">{s.suggested}</p>
                        <p className="text-[11px] text-slate-500">{s.reason}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
