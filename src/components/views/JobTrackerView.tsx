import React, { useMemo, useState } from 'react';
import { ExternalLink, FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ApplicationStatus, JobApplication, ResumeProfile } from '../../types/resume';
import { makeId, normalizeUrl } from '../../utils/resumeHelpers';

interface Props {
  applications: JobApplication[];
  profiles: ResumeProfile[];
  onSaveApplication: (app: JobApplication) => void;
  onDeleteApplication: (id: string) => void;
  onOpenResume: (resumeId: string) => void;
}

const STATUS_META: Record<ApplicationStatus, { label: string; textClass: string }> = {
  saved: { label: 'Saved', textClass: 'text-slate-700' },
  applied: { label: 'Applied', textClass: 'text-[#1D4ED8]' },
  interviewing: { label: 'Interviewing', textClass: 'text-amber-700' },
  offer: { label: 'Offer', textClass: 'text-emerald-700' },
  rejected: { label: 'Rejected', textClass: 'text-red-700' },
};

const EMPTY_FORM = (defaultResumeId: string): JobApplication => ({
  id: '',
  company: '',
  role: '',
  location: '',
  status: 'applied',
  appliedDate: new Date().toISOString().slice(0, 10),
  jobUrl: '',
  salary: '',
  notes: '',
  linkedResumeId: defaultResumeId,
  updatedAt: new Date().toISOString(),
});

export const JobTrackerView: React.FC<Props> = ({
  applications,
  profiles,
  onSaveApplication,
  onDeleteApplication,
  onOpenResume,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [editing, setEditing] = useState<JobApplication | null>(null);

  const counts = useMemo(() => {
    const map = { total: applications.length, applied: 0, interviewing: 0, offer: 0 };
    applications.forEach((a) => {
      if (a.status === 'applied') map.applied++;
      if (a.status === 'interviewing') map.interviewing++;
      if (a.status === 'offer') map.offer++;
    });
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications
      .filter((a) => statusFilter === 'all' || a.status === statusFilter)
      .filter(
        (a) =>
          !q ||
          a.company.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q)
      )
      .sort((a, b) => (b.appliedDate || b.updatedAt).localeCompare(a.appliedDate || a.updatedAt));
  }, [applications, search, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.company.trim() || !editing.role.trim()) return;
    onSaveApplication({
      ...editing,
      id: editing.id || makeId('app'),
      company: editing.company.trim(),
      role: editing.role.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditing(null);
  };

  return (
    <div className="flex-1 bg-[#F6F7FB] pb-20 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-5 lg:px-8 py-6 sm:py-10 space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-950 tracking-tight">
              Job Application Tracker
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Keep every job submission paired with the exact tailored resume profile you sent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(EMPTY_FORM(profiles[0]?.id || ''))}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg sm:rounded-md hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Application
          </button>
        </div>

        {/* Summary KPI Strip (tabular numerals, flat hairline cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Tracked', val: counts.total },
            { label: 'Applied', val: counts.applied },
            { label: 'Interviewing', val: counts.interviewing },
            { label: 'Offers', val: counts.offer },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-[#E5E8F0] rounded-xl sm:rounded-lg px-5 py-4 shadow-[0_1px_2px_rgba(11,18,32,0.03)] hover:border-slate-300 transition-colors"
            >
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1">
                {stat.val}
              </p>
            </div>
          ))}
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, or city..."
              className="w-full min-h-[40px] rounded-lg sm:rounded-md border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="flex overflow-x-auto no-scrollbar flex-nowrap sm:inline-flex p-1 bg-white border border-slate-200 rounded-lg sm:rounded-md gap-0.5 w-full sm:w-auto">
            {(['all', 'saved', 'applied', 'interviewing', 'offer', 'rejected'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[34px] px-2.5 py-1.5 text-xs font-medium rounded-md sm:rounded whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_META[st].label}
                </button>
              )
            )}
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                {applications.length === 0
                  ? 'No applications tracked yet'
                  : 'No matching applications found'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {applications.length === 0
                  ? 'Record each application and link the exact resume variant you submitted for quick interview preparation.'
                  : 'Try clearing the search query or switching the status filter.'}
              </p>
              {applications.length === 0 && (
                <button
                  type="button"
                  onClick={() => setEditing(EMPTY_FORM(profiles[0]?.id || ''))}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Log First Application
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Application Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filtered.map((app) => {
                  const linked = profiles.find((p) => p.id === app.linkedResumeId);
                  return (
                    <div key={app.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-950 truncate">
                              {app.company}
                            </span>
                            {app.jobUrl && (
                              <a
                                href={normalizeUrl(app.jobUrl)}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="Open job posting"
                                className="text-slate-400 hover:text-[#1D4ED8] shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">{app.role}</p>
                          {(app.location || app.salary || app.appliedDate) && (
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {[app.location, app.salary, app.appliedDate]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Edit application"
                            onClick={() => setEditing(app)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete application"
                            onClick={() => onDeleteApplication(app.id)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <select
                          aria-label={`Status for ${app.company}`}
                          value={app.status}
                          onChange={(e) =>
                            onSaveApplication({
                              ...app,
                              status: e.target.value as ApplicationStatus,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`min-h-[36px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold focus:border-[#1D4ED8] focus:outline-none ${
                            STATUS_META[app.status].textClass
                          }`}
                        >
                          {Object.entries(STATUS_META).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>

                        {linked ? (
                          <button
                            type="button"
                            onClick={() => onOpenResume(linked.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] font-medium hover:underline min-w-0"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[165px]">{linked.name}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Unlinked</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Company</th>
                      <th className="py-3 px-4 font-semibold">Role</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Linked Resume</th>
                    <th className="py-3 px-4 font-semibold text-right">Date</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((app) => {
                    const linked = profiles.find((p) => p.id === app.linkedResumeId);
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-950">
                          <div className="flex items-center gap-1.5">
                            <span>{app.company}</span>
                            {app.jobUrl && (
                              <a
                                href={normalizeUrl(app.jobUrl)}
                                target="_blank"
                                rel="noreferrer"
                                title="Open job posting"
                                className="text-slate-400 hover:text-[#1D4ED8]"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          {app.location && (
                            <span className="text-[11px] font-normal text-slate-500">
                              {app.location}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-800">
                          <div>{app.role}</div>
                          {app.salary && (
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {app.salary}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Status for ${app.company}`}
                            value={app.status}
                            onChange={(e) =>
                              onSaveApplication({
                                ...app,
                                status: e.target.value as ApplicationStatus,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className={`rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold focus:border-[#1D4ED8] focus:outline-none ${
                              STATUS_META[app.status].textClass
                            }`}
                          >
                            {Object.entries(STATUS_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          {linked ? (
                            <button
                              type="button"
                              onClick={() => onOpenResume(linked.id)}
                              className="inline-flex items-center gap-1 text-[#1D4ED8] font-medium hover:underline"
                            >
                              <FileText className="w-3 h-3 shrink-0" />
                              <span className="max-w-[160px] truncate">{linked.name}</span>
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {app.appliedDate || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Edit application"
                              onClick={() => setEditing(app)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete application"
                              onClick={() => onDeleteApplication(app.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Modal (Bottom Sheet on Mobile) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="animate-sheet-in w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-lg px-5 pt-3 pb-6 sm:p-5 space-y-4 shadow-2xl pb-safe"
          >
            <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950">
                {editing.id ? 'Edit Application' : 'Log Job Application'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditing(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Company *</label>
                <input
                  required
                  type="text"
                  value={editing.company}
                  onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Role *</label>
                <input
                  required
                  type="text"
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as ApplicationStatus })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                >
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Date Applied</label>
                <input
                  type="date"
                  value={editing.appliedDate}
                  onChange={(e) => setEditing({ ...editing, appliedDate: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Location</label>
                <input
                  type="text"
                  value={editing.location}
                  onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                  placeholder="Bengaluru / Remote"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Package / CTC</label>
                <input
                  type="text"
                  value={editing.salary}
                  onChange={(e) => setEditing({ ...editing, salary: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 mb-1">Linked Resume Variant</label>
                <select
                  value={editing.linkedResumeId}
                  onChange={(e) => setEditing({ ...editing, linkedResumeId: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 sm:py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">None</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 mb-1">Job Portal URL</label>
                <input
                  type="text"
                  value={editing.jobUrl}
                  onChange={(e) => setEditing({ ...editing, jobUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-md border border-slate-300 px-2.5 py-2 sm:py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editing.notes}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  placeholder="Referral contact, assessment date, follow-up reminder..."
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700"
              >
                Save Application
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
