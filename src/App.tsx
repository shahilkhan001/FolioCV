import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Briefcase,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eraser,
  FileDown,
  FileEdit,
  FileJson,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  Mail,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ResumeEditor } from './components/editor/ResumeEditor';
import { ResumeTemplateSheet } from './components/templates/ResumeTemplates';
import { TemplatePicker } from './components/templates/TemplatePicker';
import { ImportPanel } from './components/tools/ImportPanel';
import { TailorAtsPanel } from './components/tools/TailorAtsPanel';
import { CoverLetterView } from './components/views/CoverLetterView';
import { HomeView } from './components/views/HomeView';
import { JobTrackerView } from './components/views/JobTrackerView';
import { TemplateGalleryView } from './components/views/TemplateGalleryView';
import {
  createBlankProfile,
  createGovPsuSampleProfile,
  createSampleProfile,
  TEMPLATE_CATALOG,
} from './data/sampleResume';
import {
  auth,
  deleteApplicationFromCloud,
  deleteResumeFromCloud,
  loadApplicationsFromCloud,
  loadResumesFromCloud,
  saveApplicationToCloud,
  saveResumeToCloud,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  CoverLetterDraft,
  JobApplication,
  ResumeProfile,
  SectionKey,
  TemplateId,
} from './types/resume';
import { exportResumeToDocx } from './utils/docxExport';
import { exportResumeToPdf } from './utils/pdfExport';
import { exportProfileToJson, makeId } from './utils/resumeHelpers';

type AppView = 'home' | 'studio' | 'templates' | 'cover-letter' | 'tracker';
type StudioPane = 'editor' | 'templates' | 'tailor' | 'import';

const STORAGE_KEY_PROFILES = 'foliocv.profiles.v1';
const STORAGE_KEY_ACTIVE = 'foliocv.activeProfileId.v1';
const STORAGE_KEY_APPS = 'foliocv.applications.v1';
const STORAGE_KEY_COVER = 'foliocv.coverLetter.v1';
const STORAGE_KEY_EXPANDED_SECTION = 'foliocv.expandedSection.v1';
const STORAGE_KEY_MOBILE_VIEW = 'foliocv.mobileView.v1';

const VALID_VIEWS: AppView[] = ['home', 'studio', 'templates', 'cover-letter', 'tracker'];
const VALID_PANES: StudioPane[] = ['editor', 'templates', 'tailor', 'import'];

function parseRouteFromHash(): { view: AppView; pane: StudioPane } {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
    if (!raw) return { view: 'home', pane: 'editor' };
    const [viewPart, panePart] = raw.split('/');
    const view = VALID_VIEWS.includes(viewPart as AppView) ? (viewPart as AppView) : 'home';
    const pane = VALID_PANES.includes(panePart as StudioPane)
      ? (panePart as StudioPane)
      : 'editor';
    return { view, pane };
  } catch {
    return { view: 'home', pane: 'editor' };
  }
}

function buildHashForRoute(view: AppView, pane: StudioPane): string {
  return view === 'studio' ? `#studio/${pane}` : `#${view}`;
}

interface ToastState {
  id: number;
  message: string;
  undoAction?: () => void;
}

function loadInitialProfiles(): ResumeProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.content && parsed[0]?.settings) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [createSampleProfile(), createGovPsuSampleProfile()];
}

function loadInitialApplications(): JobApplication[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_APPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialCoverLetter(defaultResumeId: string): CoverLetterDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_COVER);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.bodyParagraphs)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {
    resumeId: defaultResumeId,
    company: '',
    role: '',
    recipient: 'Hiring Manager',
    tone: 'fresher',
    jobDescription: '',
    subject: 'Application for Software Engineering Role',
    greeting: 'Dear Hiring Manager,',
    bodyParagraphs: [
      'Enter the job details and description to draft a tailored cover letter grounded in your selected resume profile.',
    ],
    signOff: 'Sincerely,',
  };
}

export default function App() {
  const [profiles, setProfiles] = useState<ResumeProfile[]>(loadInitialProfiles);
  const [activeId, setActiveId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return '';
  });

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeId) || profiles[0],
    [profiles, activeId]
  );

  useEffect(() => {
    if (activeProfile && activeProfile.id !== activeId) {
      setActiveId(activeProfile.id);
    }
  }, [activeProfile, activeId]);

  const [applications, setApplications] = useState<JobApplication[]>(loadInitialApplications);
  const [coverDraft, setCoverDraft] = useState<CoverLetterDraft>(() =>
    loadInitialCoverLetter(activeProfile?.id || '')
  );

  const initialRoute = useMemo(() => parseRouteFromHash(), []);
  const [appView, setAppView] = useState<AppView>(initialRoute.view);
  const [pane, setPane] = useState<StudioPane>(initialRoute.pane);
  const [expandedSection, setExpandedSection] = useState<SectionKey | 'basics' | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_EXPANDED_SECTION);
      if (saved === '__none__') return null;
      if (saved) return saved as SectionKey | 'basics';
    } catch {
      // ignore
    }
    return 'basics';
  });
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MOBILE_VIEW);
      if (saved === 'edit' || saved === 'preview') return saved;
    } catch {
      // ignore
    }
    return 'edit';
  });
  const isFirstHashSyncRef = useRef(true);

  // Undo / Redo history for active profile
  const [past, setPast] = useState<ResumeProfile[]>([]);
  const [future, setFuture] = useState<ResumeProfile[]>([]);

  // Inline Profile dialog & confirmation modal
  const [showProfileDialog, setShowProfileDialog] = useState<'new' | 'duplicate' | 'rename' | null>(null);
  const [dialogName, setDialogName] = useState('');
  const [dialogRole, setDialogRole] = useState('');
  const [confirmAction, setConfirmAction] = useState<'restore-default' | 'remove-imported' | null>(null);

  // Zoom & Page measurement
  const canvasOuterRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [fitScale, setFitScale] = useState(0.75);
  const [pageCount, setPageCount] = useState(1);
  const [onePagePx, setOnePagePx] = useState(1123);

  // Firebase Auth & Sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const saveTimerRef = useRef<number | null>(null);
  const saveErrorNotifiedRef = useRef(false);

  const [docxBusy, setDocxBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, undoAction?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, undoAction });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, undoAction ? 7000 : 3500);
  }, []);

  // Local persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(profiles));
      if (activeProfile) {
        localStorage.setItem(STORAGE_KEY_ACTIVE, activeProfile.id);
      }
    } catch {
      // quota safeguard
    }
  }, [profiles, activeProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(applications));
    } catch {
      // ignore
    }
  }, [applications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COVER, JSON.stringify(coverDraft));
    } catch {
      // ignore
    }
  }, [coverDraft]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_EXPANDED_SECTION,
        expandedSection === null ? '__none__' : expandedSection
      );
    } catch {
      // ignore
    }
  }, [expandedSection]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MOBILE_VIEW, mobileView);
    } catch {
      // ignore
    }
  }, [mobileView]);

  // Keep URL hash in sync so refreshing stays on the current page & Studio tab
  useEffect(() => {
    const nextHash = buildHashForRoute(appView, pane);
    if (isFirstHashSyncRef.current) {
      isFirstHashSyncRef.current = false;
      if (window.location.hash && window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      } else if (!window.location.hash && appView !== 'home') {
        window.history.replaceState(null, '', nextHash);
      }
      return;
    }
    if (window.location.hash !== nextHash) {
      if (appView === 'home' && !window.location.hash) return;
      window.location.hash = nextHash;
    }
  }, [appView, pane]);

  // Support browser back/forward navigation across views and Studio tabs
  useEffect(() => {
    const onHashChange = () => {
      const { view, pane: nextPane } = parseRouteFromHash();
      setAppView(view);
      setPane(nextPane);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const markCloudSaveError = useCallback(() => {
    setSaveStatus('error');
    if (!saveErrorNotifiedRef.current) {
      saveErrorNotifiedRef.current = true;
      notify('Cloud save failed. Your edits are still saved locally.');
    }
  }, [notify]);

  // Firebase Auth & initial cloud hydration
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setSaveStatus('saving');
        try {
          const [cloudProfiles, cloudApps] = await Promise.all([
            loadResumesFromCloud(nextUser.uid),
            loadApplicationsFromCloud(nextUser.uid),
          ]);
          if (cloudProfiles.length > 0) {
            setProfiles((prev) => {
              const cloudIds = new Set(cloudProfiles.map((c) => c.id));
              const localOnly = prev.filter(
                (p) => !cloudIds.has(p.id) && p.id !== 'sample-master-cv' && !p.id.startsWith('gov-psu-')
              );
              const merged = [...cloudProfiles, ...localOnly];
              return merged.length > 0 ? merged : prev;
            });
          }
          if (cloudApps.length > 0) {
            setApplications((prev) => {
              const cloudIds = new Set(cloudApps.map((a) => a.id));
              const localOnly = prev.filter((a) => !cloudIds.has(a.id));
              return [...cloudApps, ...localOnly];
            });
          }
          saveErrorNotifiedRef.current = false;
          setSaveStatus('saved');
          notify('Signed in with Google. Cloud sync is active.');
        } catch {
          markCloudSaveError();
        }
      } else {
        saveErrorNotifiedRef.current = false;
        setSaveStatus('idle');
      }
    });
    return unsub;
  }, [notify, markCloudSaveError]);

  const scheduleCloudSave = useCallback(
    (profileToSave: ResumeProfile) => {
      if (!authReady || !user) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      setSaveStatus('saving');
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          await saveResumeToCloud(user.uid, profileToSave);
          saveErrorNotifiedRef.current = false;
          setSaveStatus('saved');
        } catch {
          markCloudSaveError();
        }
      }, 1500);
    },
    [authReady, user, markCloudSaveError]
  );

  // Fit scale observer
  useEffect(() => {
    if (appView !== 'studio') return;
    const outer = canvasOuterRef.current;
    if (!outer) return;
    const calc = () => {
      const sheetW =
        activeProfile?.settings.pageSize === 'letter' ? 8.5 * 96 : (210 / 25.4) * 96;
      const isNarrow = window.innerWidth < 640;
      const available = outer.clientWidth - (isNarrow ? 20 : 48);
      if (available <= 0) return;
      const minScale = isNarrow ? 0.32 : 0.38;
      setFitScale(Number(Math.min(1.05, Math.max(minScale, available / sheetW)).toFixed(3)));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [appView, activeProfile?.settings.pageSize, mobileView]);

  // Page overflow indicator
  useEffect(() => {
    if (appView !== 'studio') return;
    const sheet = sheetMeasureRef.current;
    if (!sheet) return;
    const pxPerPage =
      activeProfile?.settings.pageSize === 'letter' ? 11 * 96 : (297 / 25.4) * 96;
    setOnePagePx(pxPerPage);

    const measure = () => {
      const h = sheet.scrollHeight;
      setPageCount(Math.max(1, Math.ceil((h - 6) / pxPerPage)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [appView, activeProfile, mobileView]);

  const effectiveZoom = zoomMode === 'fit' ? fitScale : zoomMode;

  const updateActiveProfile = useCallback(
    (next: ResumeProfile, recordHistory = true) => {
      if (recordHistory && activeProfile) {
        setPast((prev) => [...prev.slice(-24), activeProfile]);
        setFuture([]);
      }
      setProfiles((prev) => prev.map((p) => (p.id === next.id ? next : p)));
      scheduleCloudSave(next);
    },
    [activeProfile, scheduleCloudSave]
  );

  const handleUndo = () => {
    if (past.length === 0 || !activeProfile) return;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [activeProfile, ...prev.slice(0, 24)]);
    setProfiles((prev) => prev.map((p) => (p.id === activeProfile.id ? previous : p)));
    scheduleCloudSave(previous);
  };

  const handleRedo = () => {
    if (future.length === 0 || !activeProfile) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev.slice(-24), activeProfile]);
    setProfiles((prev) => prev.map((p) => (p.id === activeProfile.id ? next : p)));
    scheduleCloudSave(next);
  };

  const handleClearStartBlank = () => {
    if (!activeProfile) return;
    const snapshot = activeProfile;
    const blank = createBlankProfile(
      activeProfile.name === 'Master CV (Sample)' ? 'My Resume' : activeProfile.name
    );
    blank.id = activeProfile.id;
    blank.settings = {
      ...blank.settings,
      templateId: activeProfile.settings.templateId,
      pageSize: activeProfile.settings.pageSize,
      accentColor: activeProfile.settings.accentColor,
    };
    setPast((prev) => [...prev.slice(-24), snapshot]);
    setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? blank : p)));
    setAppView('studio');
    setPane('editor');
    setExpandedSection('basics');
    scheduleCloudSave(blank);
    notify('Cleared resume to start blank.', () => {
      setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? snapshot : p)));
      scheduleCloudSave(snapshot);
      notify('Restored previous content.');
    });
  };

  const handleLoadSample = () => {
    const sample = createSampleProfile();
    sample.id = makeId('sample');
    sample.name = 'B.Tech CSE Sample';
    setProfiles((prev) => [sample, ...prev]);
    setActiveId(sample.id);
    setAppView('studio');
    setPane('editor');
    setExpandedSection('basics');
    scheduleCloudSave(sample);
    notify('Loaded fictional B.Tech CSE sample resume.');
  };

  const isDefaultSampleProfile = useCallback((p?: ResumeProfile | null) => {
    if (!p) return false;
    return (
      p.id === 'sample-master-cv' ||
      p.id.startsWith('gov-psu-') ||
      p.id.startsWith('sample-') ||
      p.name.includes('(Sample)')
    );
  }, []);

  const isImportedProfile = useCallback((p?: ResumeProfile | null) => {
    if (!p) return false;
    return Boolean(
      p.isImported ||
        p.id.startsWith('json-') ||
        p.name === 'Imported from Text'
    );
  }, []);

  const buildRestoredSampleFor = (target: ResumeProfile): ResumeProfile => {
    const useGovSample =
      target.id.startsWith('gov-psu-') || target.name === 'Gov / PSU Tech CV (Sample)';
    const restored = useGovSample ? createGovPsuSampleProfile() : createSampleProfile();
    restored.id = target.id;
    restored.isImported = false;
    restored.updatedAt = new Date().toISOString();
    return restored;
  };

  const handleRestoreDefaultResume = () => {
    if (!activeProfile) return;
    const snapshot = activeProfile;
    const restored = buildRestoredSampleFor(snapshot);
    setPast((prev) => [...prev.slice(-24), snapshot]);
    setFuture([]);
    setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? restored : p)));
    setAppView('studio');
    setPane('editor');
    setExpandedSection('basics');
    scheduleCloudSave(restored);
    setConfirmAction(null);
    notify('Default sample resume restored.', () => {
      setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? snapshot : p)));
      scheduleCloudSave(snapshot);
      notify('Restored previous resume content.');
    });
  };

  const handleRemoveImportedResume = async () => {
    if (!activeProfile) return;
    const snapshot = activeProfile;
    setConfirmAction(null);

    const overwroteSample =
      snapshot.id === 'sample-master-cv' ||
      snapshot.id.startsWith('gov-psu-') ||
      snapshot.id.startsWith('sample-') ||
      profiles.length <= 1;

    if (overwroteSample) {
      const restored = buildRestoredSampleFor(snapshot);
      setPast((prev) => [...prev.slice(-24), snapshot]);
      setFuture([]);
      setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? restored : p)));
      setAppView('studio');
      setPane('editor');
      setExpandedSection('basics');
      scheduleCloudSave(restored);
      notify('Imported resume removed. Default sample restored.', () => {
        setProfiles((prev) => prev.map((p) => (p.id === snapshot.id ? snapshot : p)));
        scheduleCloudSave(snapshot);
        notify('Restored imported resume.');
      });
      return;
    }

    const remaining = profiles.filter((p) => p.id !== snapshot.id);
    const existingSample =
      remaining.find((p) => p.id === 'sample-master-cv') ||
      remaining.find((p) => isDefaultSampleProfile(p));

    if (existingSample) {
      setProfiles(remaining);
      setActiveId(existingSample.id);
    } else {
      const freshSample = createSampleProfile();
      setProfiles([freshSample, ...remaining]);
      setActiveId(freshSample.id);
      scheduleCloudSave(freshSample);
    }

    setPast([]);
    setFuture([]);
    setAppView('studio');
    setPane('editor');
    setExpandedSection('basics');

    if (user) {
      setSaveStatus('saving');
      try {
        await deleteResumeFromCloud(user.uid, snapshot.id);
        saveErrorNotifiedRef.current = false;
        setSaveStatus('saved');
      } catch {
        markCloudSaveError();
      }
    }

    notify(`Removed "${snapshot.name}" and switched to the default sample.`, () => {
      setProfiles((prev) => (prev.some((p) => p.id === snapshot.id) ? prev : [snapshot, ...prev]));
      setActiveId(snapshot.id);
      scheduleCloudSave(snapshot);
      notify(`Restored "${snapshot.name}".`);
    });
  };

  const handleCloneDirect = (source: ResumeProfile) => {
    const clone: ResumeProfile = JSON.parse(JSON.stringify(source));
    clone.id = makeId('cv');
    clone.name = `${source.name} (Variant)`;
    clone.isMaster = false;
    clone.parentId = source.id;
    clone.updatedAt = new Date().toISOString();
    setProfiles((prev) => [clone, ...prev]);
    setActiveId(clone.id);
    setAppView('studio');
    scheduleCloudSave(clone);
    notify(`Cloned "${clone.name}".`);
  };

  const handleDeleteProfile = async (idToDelete: string) => {
    if (profiles.length <= 1) {
      handleClearStartBlank();
      return;
    }
    const target = profiles.find((p) => p.id === idToDelete);
    const remaining = profiles.filter((p) => p.id !== idToDelete);
    setProfiles(remaining);
    setActiveId(remaining[0].id);
    setPast([]);
    setFuture([]);
    if (user && target) {
      setSaveStatus('saving');
      try {
        await deleteResumeFromCloud(user.uid, target.id);
        saveErrorNotifiedRef.current = false;
        setSaveStatus('saved');
      } catch {
        markCloudSaveError();
      }
    }
    notify(`Deleted "${target?.name || 'profile'}".`);
  };

  const openProfileDialog = (mode: 'new' | 'duplicate' | 'rename') => {
    setShowProfileDialog(mode);
    if (mode === 'rename' && activeProfile) {
      setDialogName(activeProfile.name);
      setDialogRole(activeProfile.targetRole || '');
    } else if (mode === 'duplicate' && activeProfile) {
      setDialogName(`${activeProfile.name} (Copy)`);
      setDialogRole(activeProfile.targetRole || '');
    } else {
      setDialogName('Backend Engineer CV');
      setDialogRole('Software Engineer');
    }
  };

  const confirmProfileDialog = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = dialogName.trim() || 'Untitled Resume';
    if (showProfileDialog === 'rename' && activeProfile) {
      updateActiveProfile({
        ...activeProfile,
        name: cleanName,
        targetRole: dialogRole.trim(),
        updatedAt: new Date().toISOString(),
      });
      notify(`Renamed to "${cleanName}".`);
    } else if (showProfileDialog === 'duplicate' && activeProfile) {
      const clone: ResumeProfile = JSON.parse(JSON.stringify(activeProfile));
      clone.id = makeId('cv');
      clone.name = cleanName;
      clone.targetRole = dialogRole.trim();
      clone.isMaster = false;
      clone.parentId = activeProfile.id;
      clone.updatedAt = new Date().toISOString();
      setProfiles((prev) => [clone, ...prev]);
      setActiveId(clone.id);
      scheduleCloudSave(clone);
      notify(`Created role variant "${cleanName}".`);
    } else if (showProfileDialog === 'new') {
      const blank = createBlankProfile(cleanName, dialogRole.trim());
      setProfiles((prev) => [blank, ...prev]);
      setActiveId(blank.id);
      setAppView('studio');
      setPane('editor');
      setExpandedSection('basics');
      scheduleCloudSave(blank);
      notify(`Created blank resume "${cleanName}".`);
    }
    setShowProfileDialog(null);
  };

  const handleImportProfile = (imported: ResumeProfile, mode: 'new' | 'replace') => {
    if (mode === 'new') {
      const flagged: ResumeProfile = { ...imported, isImported: true };
      setProfiles((prev) => [flagged, ...prev]);
      setActiveId(flagged.id);
      setPast([]);
      setFuture([]);
      scheduleCloudSave(flagged);
      notify(`Imported as "${flagged.name}".`);
    } else if (activeProfile) {
      updateActiveProfile({
        ...imported,
        id: activeProfile.id,
        name: activeProfile.name,
        isImported: true,
      });
      notify('Replaced current profile with imported resume.');
    }
    setAppView('studio');
    setPane('editor');
    setExpandedSection('basics');
    setMobileView('edit');
  };

  const handleSelectTemplateFromGallery = (templateId: TemplateId) => {
    if (!activeProfile) return;
    const tpl = TEMPLATE_CATALOG.find((t) => t.id === templateId);
    if (!tpl) return;
    const nextHidden = new Set(activeProfile.settings.hiddenSections);
    if (tpl.id === 'gov-psu-photo' || tpl.id === 'europass') {
      nextHidden.delete('personal');
      if (tpl.id === 'gov-psu-photo') nextHidden.delete('declaration');
    } else {
      nextHidden.add('personal');
      nextHidden.add('declaration');
    }
    updateActiveProfile({
      ...activeProfile,
      updatedAt: new Date().toISOString(),
      settings: {
        ...activeProfile.settings,
        templateId: tpl.id,
        accentColor: tpl.defaultAccent,
        sectionOrder: [...tpl.defaultSectionOrder],
        hiddenSections: Array.from(nextHidden),
      },
      content: {
        ...activeProfile.content,
        basics: {
          ...activeProfile.content.basics,
          showPhoto: tpl.supportsPhotoDefault ? true : activeProfile.content.basics.showPhoto,
        },
      },
    });
    setAppView('studio');
    setPane('editor');
  };

  // Direct vector PDF download (1:1 canvas scale, selectable text, vector icons, clickable links, zero watermarks)
  const handleDownloadPdf = (targetProfile?: ResumeProfile) => {
    const p = targetProfile || activeProfile;
    if (!p) return;
    window.setTimeout(() => {
      try {
        exportResumeToPdf(p);
        notify('PDF document downloaded.');
      } catch (err) {
        console.error(err);
        notify('Could not export PDF. Check any uploaded photo format and try again.');
      }
    }, 60);
  };

  // Native window.print() on standalone tab; instant 1:1 PDF download fallback inside sandboxed preview iframes
  // (Chromium silently blocks window.print() inside iframes lacking allow-modals.)
  const handleBrowserPrint = () => {
    if (!activeProfile) return;
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (inIframe) {
      notify('Downloading print-ready PDF (browser print is restricted in embedded view).');
      window.setTimeout(() => {
        try {
          exportResumeToPdf(activeProfile);
          notify('PDF downloaded. Open the file or launch FolioCV in a new tab to print directly.');
        } catch (err) {
          console.error(err);
          notify('Could not export PDF. Check any uploaded photo format and try again.');
        }
      }, 60);
      return;
    }

    const prevTitle = document.title;
    document.title =
      (activeProfile.content.basics.fullName || 'Resume').replace(/[^a-zA-Z0-9 _-]+/g, '').trim() ||
      'Resume';
    try {
      window.print();
    } catch {
      exportResumeToPdf(activeProfile);
      notify('Print unavailable — downloaded 1:1 PDF instead.');
    } finally {
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 600);
    }
  };

  const handleExportDocx = async () => {
    if (!activeProfile) return;
    setDocxBusy(true);
    try {
      await exportResumeToDocx(activeProfile);
      notify('DOCX document downloaded.');
    } catch (err) {
      console.error(err);
      notify('Could not export DOCX file.');
    } finally {
      setDocxBusy(false);
    }
  };

  // Job Application Tracker CRUD
  const handleSaveApplication = async (app: JobApplication) => {
    setApplications((prev) => {
      const exists = prev.some((x) => x.id === app.id);
      return exists ? prev.map((x) => (x.id === app.id ? app : x)) : [app, ...prev];
    });
    if (user) {
      setSaveStatus('saving');
      try {
        await saveApplicationToCloud(user.uid, app);
        saveErrorNotifiedRef.current = false;
        setSaveStatus('saved');
      } catch {
        markCloudSaveError();
      }
    }
    notify(`Saved application for ${app.company}.`);
  };

  const handleDeleteApplication = async (id: string) => {
    setApplications((prev) => prev.filter((x) => x.id !== id));
    if (user) {
      setSaveStatus('saving');
      try {
        await deleteApplicationFromCloud(user.uid, id);
        saveErrorNotifiedRef.current = false;
        setSaveStatus('saved');
      } catch {
        markCloudSaveError();
      }
    }
    notify('Deleted application entry.');
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      console.error('Google sign-in failed:', code || err);
      if (code === 'auth/unauthorized-domain') {
        notify('This domain is not authorized in Firebase Auth. Add it under Authorized Domains.');
      } else if (code === 'auth/popup-blocked') {
        notify('Sign-in popup was blocked by your browser. Allow popups and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        notify('Google sign-in is not enabled in your Firebase project.');
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        notify('Sign-in popup closed or cancelled.');
      } else if (code === 'auth/network-request-failed') {
        notify('Network error while connecting to Google sign-in.');
      } else {
        notify(
          code
            ? `Google sign-in failed (${code}).`
            : 'Google sign-in failed. Please try again.'
        );
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    notify('Signed out. Local guest mode remains active.');
  };

  const handleJumpToSection = (section: SectionKey | 'basics') => {
    setAppView('studio');
    setPane('editor');
    setExpandedSection(section);
    setMobileView('edit');
  };

  const topNavItems: { id: AppView; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
    { id: 'studio', label: 'Studio', shortLabel: 'Studio', icon: FileEdit },
    { id: 'templates', label: 'Templates', shortLabel: 'Formats', icon: LayoutGrid },
    { id: 'cover-letter', label: 'Cover Letter', shortLabel: 'Letter', icon: Mail },
    { id: 'tracker', label: 'Tracker', shortLabel: 'Tracker', icon: Briefcase },
  ];

  const studioPaneItems: { id: StudioPane; label: string }[] = [
    { id: 'editor', label: 'Editor' },
    { id: 'templates', label: 'Formats' },
    { id: 'tailor', label: 'Tailor & ATS' },
    { id: 'import', label: 'Import' },
  ];

  const isActiveImported = isImportedProfile(activeProfile);
  const isSampleActive = !isActiveImported && isDefaultSampleProfile(activeProfile);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#0B1220]">
      {/* Strict 3-Zone Top Bar */}
      <header className="no-print h-[54px] md:h-[58px] px-4 lg:px-6 bg-white/95 backdrop-blur-md border-b border-[#E5E8F0] flex items-center justify-between gap-4 md:gap-8 sticky top-0 z-30 shrink-0 shadow-[0_1px_2px_rgba(11,18,32,0.03)]">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            setAppView('home');
          }}
          className="inline-flex items-center gap-2 text-[17px] md:text-lg font-bold tracking-tight text-[#0B1220] whitespace-nowrap shrink-0"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 28 28"
            className="w-6 h-6 shrink-0"
            fill="none"
          >
            <rect width="28" height="28" rx="7" fill="#0B1220" />
            <path
              d="M8 7h8.5L20 10.5V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"
              fill="#FFFFFF"
            />
            <path d="M16.5 7v3.5H20" fill="#BFDBFE" />
            <rect x="10" y="13" width="7.5" height="1.8" rx="0.9" fill="#1D4ED8" />
            <rect x="10" y="16.8" width="5.2" height="1.5" rx="0.75" fill="#94A3B8" />
          </svg>
          FolioCV
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {topNavItems.map((item) => {
            const active = appView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setAppView(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'text-[#1D4ED8] border-[#1D4ED8]'
                    : 'text-slate-600 border-transparent hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 h-9 md:h-auto md:py-2 text-xs font-semibold text-white bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] rounded-lg md:rounded-md shadow-[0_1px_2px_rgba(29,78,216,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#1D4ED8] hover:to-[#1E40AF] hover:shadow-[0_4px_12px_rgba(29,78,216,0.28)] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600/40 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="sm:hidden">PDF</span>
            <span className="hidden sm:inline">Download PDF</span>
          </button>
        </div>
      </header>

      {/* Main View Router */}
      {appView === 'home' && activeProfile && (
        <HomeView
          profiles={profiles}
          activeProfile={activeProfile}
          onOpenStudio={(profileId) => {
            if (profileId) {
              setActiveId(profileId);
              setPast([]);
              setFuture([]);
            }
            setAppView('studio');
            setPane('editor');
          }}
          onSelectTemplate={handleSelectTemplateFromGallery}
          onStartBlank={handleClearStartBlank}
          onCloneProfile={handleCloneDirect}
          onExportPdf={handleDownloadPdf}
          onNavigate={(target) => {
            if (target === 'import') {
              setAppView('studio');
              setPane('import');
            } else {
              setAppView(target);
            }
          }}
        />
      )}

      {appView === 'templates' && activeProfile && (
        <TemplateGalleryView
          activeProfile={activeProfile}
          onSelectTemplate={handleSelectTemplateFromGallery}
        />
      )}

      {appView === 'cover-letter' && activeProfile && (
        <CoverLetterView
          profiles={profiles}
          activeProfile={activeProfile}
          draft={coverDraft}
          onChangeDraft={setCoverDraft}
          onNotify={(m) => notify(m)}
        />
      )}

      {appView === 'tracker' && (
        <JobTrackerView
          applications={applications}
          profiles={profiles}
          onSaveApplication={handleSaveApplication}
          onDeleteApplication={handleDeleteApplication}
          onOpenResume={(resumeId) => {
            setActiveId(resumeId);
            setAppView('studio');
            setPane('editor');
          }}
        />
      )}

      {appView === 'studio' && (
        <>
          {/* Secondary Studio Toolbar */}
          <div className="no-print bg-white border-b border-slate-200 px-3 lg:px-6 py-2 flex flex-nowrap md:flex-wrap items-center justify-between gap-2 md:gap-2.5 overflow-x-auto no-scrollbar shrink-0 z-20">
            <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 md:gap-2 shrink-0 md:shrink min-w-0">
              <select
                aria-label="Select resume profile"
                value={activeProfile?.id || ''}
                onChange={(e) => {
                  setActiveId(e.target.value);
                  setPast([]);
                  setFuture([]);
                }}
                className="max-w-[165px] sm:max-w-[200px] min-h-[36px] truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 hover:border-slate-300 hover:bg-white focus:border-[#1D4ED8] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 transition-all duration-150 cursor-pointer"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                title="New blank profile"
                onClick={() => openProfileDialog('new')}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>

              <button
                type="button"
                title="Clone as role-specific variant"
                onClick={() => openProfileDialog('duplicate')}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clone Variant</span>
              </button>

              <button
                type="button"
                onClick={handleClearStartBlank}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-red-300 hover:text-red-700 whitespace-nowrap shrink-0"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear / Start Blank</span>
                <span className="sm:hidden">Clear</span>
              </button>

              {isActiveImported ? (
                <button
                  type="button"
                  title="Remove imported resume and restore default sample"
                  onClick={() => setConfirmAction('remove-imported')}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 hover:border-amber-300 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Remove Imported Resume</span>
                  <span className="sm:hidden">Remove Import</span>
                </button>
              ) : isSampleActive ? (
                <button
                  type="button"
                  title="Restore the original default sample resume"
                  onClick={() => setConfirmAction('restore-default')}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-[#1D4ED8]/50 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Restore Default Resume</span>
                  <span className="sm:hidden">Restore</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="hidden xl:inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Sample
                </button>
              )}

              <button
                type="button"
                onClick={() => openProfileDialog('rename')}
                className="hidden md:inline-flex px-2 py-1.5 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Rename
              </button>

              {profiles.length > 1 && (
                <button
                  type="button"
                  title="Delete active profile"
                  aria-label="Delete active profile"
                  onClick={() => activeProfile && handleDeleteProfile(activeProfile.id)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
              <div className="hidden sm:flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
                <button
                  type="button"
                  title="Undo"
                  disabled={past.length === 0}
                  onClick={handleUndo}
                  className="p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Redo"
                  disabled={future.length === 0}
                  onClick={handleRedo}
                  className="p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30 border-l border-slate-200"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={docxBusy}
                onClick={handleExportDocx}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600/40 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-slate-600" />
                {docxBusy ? 'Building...' : 'DOCX'}
              </button>

              <button
                type="button"
                title="Print resume or save PDF via browser print dialog"
                onClick={handleBrowserPrint}
                className="hidden sm:inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600/40 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Print
              </button>

              <button
                type="button"
                title="Export JSON backup"
                onClick={() => {
                  if (!activeProfile) return;
                  exportProfileToJson(activeProfile);
                  notify('Exported .foliocv.json backup.');
                }}
                className="hidden sm:inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileJson className="w-3.5 h-3.5 text-slate-500" />
                JSON
              </button>

              {user ? (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <span
                    role="status"
                    aria-live="polite"
                    title={
                      saveStatus === 'error'
                        ? 'Cloud save failed. Your edits are saved locally and will retry on your next change.'
                        : saveStatus === 'saving'
                          ? 'Saving changes to the cloud…'
                          : 'All changes are saved to the cloud'
                    }
                    className={`items-center gap-1 text-xs whitespace-nowrap ${
                      saveStatus === 'error'
                        ? 'inline-flex text-red-600 font-medium'
                        : 'hidden sm:inline-flex text-slate-500'
                    }`}
                  >
                    {saveStatus === 'saving' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 shrink-0" />
                    ) : saveStatus === 'error' ? (
                      <CloudOff className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                    <span>
                      {saveStatus === 'saving'
                        ? 'Saving…'
                        : saveStatus === 'error'
                          ? 'Cloud save failed'
                          : 'Saved to cloud'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  aria-label="Sync with Google"
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Sync</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Studio Sub-Tabs & Edit/Preview Switch */}
          <div className="no-print lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
              {studioPaneItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPane(item.id);
                    setMobileView('edit');
                  }}
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                    pane === item.id && mobileView === 'edit'
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex items-center p-0.5 bg-slate-100 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setMobileView('edit')}
                className={`px-2.5 py-1 text-xs font-semibold rounded whitespace-nowrap ${
                  mobileView === 'edit' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setMobileView('preview')}
                className={`px-2.5 py-1 text-xs font-semibold rounded whitespace-nowrap ${
                  mobileView === 'preview' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-slate-600'
                }`}
              >
                Preview
              </button>
            </div>
          </div>

          {/* Studio Split Workspace */}
          <main className="flex-1 flex flex-col lg:flex-row lg:h-[calc(100vh-105px)] lg:overflow-hidden pb-20 md:pb-0 print-root">
            {/* Left Studio Pane */}
            <aside
              className={`no-print w-full lg:w-[465px] xl:w-[505px] shrink-0 bg-white border-r border-slate-200 flex flex-col ${
                mobileView === 'preview' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Internal Pane Tabs */}
              <div className="hidden lg:flex items-center gap-1 px-3 py-2 border-b border-slate-200 bg-slate-50/70 shrink-0">
                {studioPaneItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPane(item.id)}
                    className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      pane === item.id
                        ? 'bg-white text-slate-950 shadow-xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 lg:overflow-y-auto studio-scroll">
                {activeProfile && pane === 'editor' && (
                  <ResumeEditor
                    profile={activeProfile}
                    onChange={(next) => updateActiveProfile(next)}
                    expandedSection={expandedSection}
                    onExpandSection={setExpandedSection}
                    onNotify={(m) => notify(m)}
                  />
                )}
                {activeProfile && pane === 'templates' && (
                  <TemplatePicker
                    profile={activeProfile}
                    onChange={(next) => updateActiveProfile(next)}
                  />
                )}
                {activeProfile && pane === 'tailor' && (
                  <TailorAtsPanel
                    profile={activeProfile}
                    onChange={(next) => updateActiveProfile(next)}
                    onJumpToSection={handleJumpToSection}
                    onNotify={(m) => notify(m)}
                  />
                )}
                {activeProfile && pane === 'import' && (
                  <ImportPanel
                    activeProfile={activeProfile}
                    isActiveImported={isActiveImported}
                    onImportProfile={handleImportProfile}
                    onRemoveImported={() => setConfirmAction('remove-imported')}
                    onNotify={(m) => notify(m)}
                  />
                )}
              </div>
            </aside>

            {/* Right Live Paper Canvas */}
            <section
              ref={canvasOuterRef}
              className={`flex-1 bg-[#E5E8EE] lg:overflow-y-auto overflow-x-hidden studio-scroll flex flex-col items-center px-2.5 py-3 sm:p-6 print-root ${
                mobileView === 'edit' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="no-print w-full max-w-[820px] mb-3 flex items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-medium text-slate-900">
                    {activeProfile?.settings.pageSize === 'letter' ? 'US Letter' : 'A4'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={pageCount > 1 ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                    {pageCount} {pageCount === 1 ? 'page' : 'pages'}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline text-slate-500">
                    Drag sections in Editor or Formats to adjust order
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1.5 py-0.5">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() =>
                      setZoomMode(Math.max(0.45, Number((effectiveZoom - 0.1).toFixed(2))))
                    }
                    className="p-1 text-slate-500 hover:text-slate-900"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomMode('fit')}
                    className="px-1.5 text-[11px] font-mono tabular-nums text-slate-700 hover:text-[#1D4ED8]"
                  >
                    {zoomMode === 'fit' ? 'Fit' : `${Math.round(effectiveZoom * 100)}%`}
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      setZoomMode(Math.min(1.3, Number((effectiveZoom + 0.1).toFixed(2))))
                    }
                    className="p-1 text-slate-500 hover:text-slate-900"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div
                className="print-sheet-wrapper relative origin-top shadow-[0_1px_3px_rgba(15,23,42,0.08),0_14px_38px_rgba(15,23,42,0.12)] border border-slate-200/80 mb-8"
                style={{
                  transform: `scale(${effectiveZoom})`,
                  transformOrigin: 'top center',
                  marginBottom:
                    effectiveZoom < 1
                      ? `${Math.max(24, Math.round(onePagePx * pageCount * (effectiveZoom - 1) + 48))}px`
                      : '48px',
                }}
              >
                <div ref={sheetMeasureRef}>
                  {activeProfile && (
                    <ResumeTemplateSheet
                      profile={activeProfile}
                      onSelectSection={handleJumpToSection}
                    />
                  )}
                </div>

                {pageCount > 1 && (
                  <div
                    className="page-break-guide pointer-events-none absolute left-0 right-0 border-t border-dashed border-amber-500/80 flex justify-end"
                    style={{ top: `${onePagePx}px` }}
                  >
                    <span className="bg-amber-50 text-amber-800 text-[10px] font-medium px-2 py-0.5 -mt-2.5 mr-2 rounded border border-amber-200">
                      End of Page 1
                    </span>
                  </div>
                )}
              </div>
            </section>
          </main>
        </>
      )}

      {/* Profile Dialog (Bottom Sheet on Mobile) */}
      {showProfileDialog && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4">
          <form
            onSubmit={confirmProfileDialog}
            className="animate-sheet-in w-full sm:max-w-sm bg-white border border-slate-200 rounded-t-2xl sm:rounded-lg px-5 pt-3 pb-6 sm:p-5 space-y-4 shadow-2xl pb-safe"
          >
            <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {showProfileDialog === 'new'
                ? 'Create Blank Resume'
                : showProfileDialog === 'duplicate'
                  ? 'Clone as Role-Specific Variant'
                  : 'Rename Profile'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Profile Name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={dialogName}
                  onChange={(e) => setDialogName(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-base sm:text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Target Role (optional)
                </label>
                <input
                  type="text"
                  value={dialogRole}
                  onChange={(e) => setDialogRole(e.target.value)}
                  placeholder="e.g., Full Stack Developer / PSU Officer"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-base sm:text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowProfileDialog(null)}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg sm:rounded-md hover:bg-blue-700"
              >
                {showProfileDialog === 'rename' ? 'Save Name' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialog for Restore Default / Remove Imported */}
      {confirmAction && activeProfile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-action-title"
          className="no-print fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmAction(null);
          }}
        >
          <div className="animate-sheet-in w-full sm:max-w-sm bg-white border border-slate-200 rounded-t-2xl sm:rounded-lg px-5 pt-3 pb-6 sm:p-5 space-y-4 shadow-2xl pb-safe">
            <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" aria-hidden="true" />
            <div className="space-y-1.5">
              <h3 id="confirm-action-title" className="text-sm font-semibold text-slate-900">
                {confirmAction === 'remove-imported'
                  ? 'Remove Imported Resume?'
                  : 'Restore Default Sample Resume?'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {confirmAction === 'remove-imported'
                  ? `This will remove the imported resume "${activeProfile.name}" and restore the original FolioCV sample resume. Other saved profiles, job applications, and cover letter drafts will remain untouched.`
                  : `This will replace all edits in "${activeProfile.name}" with the original FolioCV sample resume, including its default template and settings. Other saved profiles, job applications, and cover letter drafts will remain untouched.`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmAction === 'remove-imported'
                    ? handleRemoveImportedResume()
                    : handleRestoreDefaultResume()
                }
                className="min-h-[40px] px-4 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg sm:rounded-md hover:bg-blue-700"
              >
                {confirmAction === 'remove-imported' ? 'Remove & Restore' : 'Restore Default'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {topNavItems.map((item) => {
            const Icon = item.icon;
            const active = appView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setAppView(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#1D4ED8]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className={`text-[10px] leading-none tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div className="animate-toast-in no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)] bg-[#0B1220] text-white text-xs font-medium px-4 py-2.5 rounded-lg md:rounded-md shadow-xl border border-white/10 flex items-center gap-3">
          <span className="truncate">{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              onClick={() => {
                toast.undoAction?.();
                setToast(null);
              }}
              className="text-blue-300 hover:text-white underline font-semibold shrink-0"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
