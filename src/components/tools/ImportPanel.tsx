import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, RotateCcw, Upload, CheckCircle2, FileJson } from 'lucide-react';
import { ResumeProfile } from '../../types/resume';
import { buildProfileFromParsed, isValidProfileObject } from '../../utils/resumeHelpers';

const STORAGE_KEY_IMPORT_DRAFT = 'foliocv.importDraft.v1';

interface ImportDraft {
  rawText: string;
  previewProfile: ResumeProfile | null;
}

function loadImportDraft(): ImportDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_IMPORT_DRAFT);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        rawText: typeof parsed?.rawText === 'string' ? parsed.rawText : '',
        previewProfile: isValidProfileObject(parsed?.previewProfile)
          ? parsed.previewProfile
          : null,
      };
    }
  } catch {
    // ignore
  }
  return { rawText: '', previewProfile: null };
}

interface Props {
  activeProfile: ResumeProfile;
  isActiveImported?: boolean;
  onImportProfile: (profile: ResumeProfile, mode: 'new' | 'replace') => void;
  onRemoveImported?: () => void;
  onNotify: (msg: string) => void;
}

export const ImportPanel: React.FC<Props> = ({
  activeProfile,
  isActiveImported = false,
  onImportProfile,
  onRemoveImported,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const jsonRef = useRef<HTMLInputElement>(null);

  const initialDraft = loadImportDraft();
  const [rawText, setRawText] = useState(initialDraft.rawText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewProfile, setPreviewProfile] = useState<ResumeProfile | null>(
    initialDraft.previewProfile
  );
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    try {
      const lightPreview = previewProfile
        ? {
            ...previewProfile,
            content: {
              ...previewProfile.content,
              basics: {
                ...previewProfile.content.basics,
                photoUrl: '',
              },
            },
          }
        : null;
      localStorage.setItem(
        STORAGE_KEY_IMPORT_DRAFT,
        JSON.stringify({ rawText, previewProfile: lightPreview })
      );
    } catch {
      // quota safeguard
    }
  }, [rawText, previewProfile]);

  const processFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      setError('File exceeds the 8 MB limit.');
      return;
    }
    setLoading(true);
    setError('');
    setPreviewProfile(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not parse resume file.');
        return;
      }

      const cleanBaseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const built = buildProfileFromParsed(
        data.parsed,
        cleanBaseName || 'Imported Resume',
        activeProfile.content.basics.photoUrl
      );
      setPreviewProfile(built);
    } catch {
      setError('Network error while uploading resume.');
    } finally {
      setLoading(false);
    }
  };

  const handleParseText = async () => {
    if (rawText.trim().length < 40) {
      setError('Paste at least a few lines of your resume before parsing.');
      return;
    }
    setLoading(true);
    setError('');
    setPreviewProfile(null);
    try {
      const resp = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: rawText.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not parse pasted text.');
        return;
      }
      const built = buildProfileFromParsed(
        data.parsed,
        'Imported from Text',
        activeProfile.content.basics.photoUrl
      );
      setPreviewProfile(built);
    } catch {
      setError('Network error while parsing text.');
    } finally {
      setLoading(false);
    }
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!isValidProfileObject(parsed)) {
          setError('Invalid FolioCV JSON backup file.');
          return;
        }
        onImportProfile(
          {
            ...parsed,
            id: `json-${Date.now()}`,
            isImported: true,
            updatedAt: new Date().toISOString(),
          },
          'new'
        );
        onNotify('Restored resume from JSON backup.');
      } catch {
        setError('Could not read JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="p-4 space-y-5 bg-white">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Import Existing Resume</h3>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
          Upload a PDF, DOCX, or TXT file. FolioCV extracts every section into a structured layout without inheriting formatting inconsistencies from word processors.
        </p>
      </div>

      {isActiveImported && onRemoveImported && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex flex-col gap-2">
          <div className="text-xs text-amber-950 leading-snug">
            <span className="font-semibold">Imported resume active:</span>{' '}
            <span>{activeProfile.name}</span>
          </div>
          <button
            type="button"
            onClick={onRemoveImported}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100/70"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Remove Imported Resume
          </button>
        </div>
      )}

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) processFile(f);
        }}
        onClick={() => !loading && fileRef.current?.click()}
        className={`rounded-lg border border-dashed p-6 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-[#1D4ED8] bg-blue-50/50'
            : 'border-slate-300 bg-slate-50 hover:border-slate-400'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) processFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-slate-600">
            <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
            <span className="text-xs font-medium">Reading and structuring resume...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <Upload className="w-6 h-6 text-slate-400 mb-1" />
            <p className="text-xs font-semibold text-slate-800">
              Drop PDF or DOCX here, or click to browse
            </p>
            <p className="text-[11px] text-slate-500">
              Supports .pdf · .docx · .txt (max 8 MB)
            </p>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
          {error}
        </p>
      )}

      {/* Parsed Preview Confirmation */}
      {previewProfile && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Ready to import: {previewProfile.content.basics.fullName || previewProfile.name}
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                {previewProfile.content.skillGroups.length} skill groups ·{' '}
                {previewProfile.content.experience.length} experience ·{' '}
                {previewProfile.content.projects.length} projects ·{' '}
                {previewProfile.content.education.length} education ·{' '}
                {previewProfile.content.certificates.length} certificates
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onImportProfile(
                  {
                    ...previewProfile,
                    content: {
                      ...previewProfile.content,
                      basics: {
                        ...previewProfile.content.basics,
                        photoUrl:
                          previewProfile.content.basics.photoUrl ||
                          activeProfile.content.basics.photoUrl,
                      },
                    },
                  },
                  'new'
                );
                setPreviewProfile(null);
              }}
              className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700"
            >
              Create New Profile
            </button>
            <button
              type="button"
              onClick={() => {
                onImportProfile(
                  {
                    ...previewProfile,
                    content: {
                      ...previewProfile.content,
                      basics: {
                        ...previewProfile.content.basics,
                        photoUrl:
                          previewProfile.content.basics.photoUrl ||
                          activeProfile.content.basics.photoUrl,
                      },
                    },
                  },
                  'replace'
                );
                setPreviewProfile(null);
              }}
              className="flex-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Replace Current
            </button>
          </div>
        </div>
      )}

      {/* Paste Raw Text Fallback */}
      <div className="pt-4 border-t border-slate-200 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <FileText className="w-3.5 h-3.5 text-slate-500" />
          Paste Plain Text
        </div>
        <textarea
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste the full plain text of your resume. Extra spacing and layout artifacts are automatically normalized."
          className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs leading-relaxed resize-y focus:border-[#1D4ED8] focus:outline-none"
        />
        <button
          type="button"
          disabled={loading}
          onClick={handleParseText}
          className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200/70 disabled:opacity-50"
        >
          Structure Pasted Text
        </button>
      </div>

      {/* JSON Restore */}
      <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-800">Restore JSON Backup</p>
          <p className="text-[11px] text-slate-500">Load a previously saved .foliocv.json file.</p>
        </div>
        <input
          ref={jsonRef}
          type="file"
          accept=".json"
          onChange={handleJsonUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => jsonRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <FileJson className="w-3.5 h-3.5" />
          Load JSON
        </button>
      </div>
    </div>
  );
};
