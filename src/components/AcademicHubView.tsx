import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Bot,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import {
  createSafeId,
  db,
  handleFirestoreError,
  isValidHttpOrDataUrl,
  OperationType,
} from '../lib/firebase';
import {
  AcademicResource,
  CAMPUS_IMAGES,
  DEPARTMENTS,
  FIELD_LIMITS,
  ResourceType,
  SEMESTERS,
} from '../types/campus';

interface AcademicHubViewProps {
  resources: AcademicResource[];
  globalSearch: string;
  onRefreshResources: () => Promise<void>;
}

interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  disclaimer?: string;
}

const RESOURCE_TYPES: ResourceType[] = ['Notes', 'PPT', 'Question Paper', 'Lab Manual'];

export const AcademicHubView: React.FC<AcademicHubViewProps> = ({
  resources,
  globalSearch,
  onRefreshResources,
}) => {
  const { profile, privateInfo, isAdmin, toggleSavedResource } = useAuth();
  const [activeTab, setActiveTab] = useState<'materials' | 'assistant'>('materials');

  // Filter State
  const [searchQuery, setSearchQuery] = useState(globalSearch);
  const [deptFilter, setDeptFilter] = useState('All');
  const [semFilter, setSemFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'All'>('All');
  const [savedOnly, setSavedOnly] = useState(false);

  // Upload Modal State
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [department, setDepartment] = useState<string>(profile?.department || DEPARTMENTS[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[2]);
  const [resourceType, setResourceType] = useState<ResourceType>('Notes');
  const [description, setDescription] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('Link');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // AI Study Assistant State
  const [aiSubject, setAiSubject] = useState('Data Structures & Algorithms');
  const [aiMode, setAiMode] = useState<'simple' | 'eli5' | 'step_by_step' | 'exam_prep'>('simple');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [messages, setMessages] = useState<AiMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Ask me any coursework concept, derivation, algorithm, or exam revision topic. I provide clear explanations to complement your verified SRM faculty notes.',
      disclaimer: 'AI-generated study support — always verify key formulas against verified faculty notes.',
    },
  ]);

  const savedIds = new Set(privateInfo?.savedResourceIds || []);

  const handleFileAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    const allowedExtensions = /\.(pdf|txt|md|ppt|pptx|doc|docx)$/i;
    if (!allowedExtensions.test(file.name)) {
      setUploadError('Supported files: PDF, PPT, PPTX, DOC, DOCX, TXT, MD.');
      return;
    }
    if (file.size > 160 * 1024) {
      setUploadError(
        'Direct file uploads in preview are limited to 160 KB. For larger PDFs or PPTs, paste a Google Drive / OneDrive share link below.',
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileUrl(reader.result);
        setFileName(file.name.slice(0, 120));
        setFileSizeLabel(`${Math.max(1, Math.round(file.size / 1024))} KB`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setUploadError('');

    const trimmedUrl = fileUrl.trim();
    if (!isValidHttpOrDataUrl(trimmedUrl)) {
      setUploadError('Please upload a small file or enter a valid https:// resource link.');
      return;
    }

    setUploading(true);
    const resourceId = createSafeId('res');
    try {
      await setDoc(doc(db, 'resources', resourceId), {
        id: resourceId,
        uploaderId: profile.uid,
        uploaderName: profile.fullName,
        title: title.trim().slice(0, FIELD_LIMITS.resourceTitleMax),
        subject: subject.trim().slice(0, 80),
        department,
        semester,
        resourceType,
        description: description.trim().slice(0, FIELD_LIMITS.resourceDescMax),
        fileName: (fileName || `${title.trim()}.pdf`).slice(0, 120),
        fileUrl: trimmedUrl.slice(0, 240000),
        fileSizeLabel: fileSizeLabel || 'External Link',
        verificationStatus: isAdmin ? 'verified' : 'student_shared',
        downloadsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowUpload(false);
      setTitle('');
      setSubject('');
      setDescription('');
      setFileUrl('');
      setFileName('');
      await onRefreshResources();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `resources/${resourceId}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (res: AcademicResource) => {
    try {
      await updateDoc(doc(db, 'resources', res.id), {
        downloadsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      onRefreshResources();
    } catch {
      // Non-blocking download increment
    }

    if (res.fileUrl.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = res.fileUrl;
      link.download = res.fileName || 'srmapexa-resource';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else if (isValidHttpOrDataUrl(res.fileUrl)) {
      const link = document.createElement('a');
      link.href = res.fileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    }
  };

  const handleDeleteResource = async (resourceId: string) => {
    try {
      await deleteDoc(doc(db, 'resources', resourceId));
      await onRefreshResources();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `resources/${resourceId}`);
    }
  };

  const handleFlagResource = async (res: AcademicResource) => {
    if (!profile) return;
    const reportId = createSafeId('rep');
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: profile.uid,
        targetType: 'resource',
        targetId: res.id,
        reason: `Flagged academic resource "${res.title}" for moderation review.`,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setUploadError('Resource flagged for admin review.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuestion.trim() || aiLoading) return;
    const questionText = aiQuestion.trim();
    setAiQuestion('');
    setAiError('');

    const userMsg: AiMessage = {
      id: createSafeId('q'),
      role: 'user',
      text: questionText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setAiLoading(true);

    try {
      const response = await fetch('/api/study-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText,
          subject: aiSubject,
          contextMode: aiMode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get AI Study Assistant response.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: createSafeId('a'),
          role: 'assistant',
          text: data.answer,
          disclaimer: data.disclaimer,
        },
      ]);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI Study Assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  const filteredResources = resources.filter((res) => {
    if (res.verificationStatus === 'flagged' && !isAdmin && res.uploaderId !== profile?.uid) {
      return false;
    }
    if (savedOnly && !savedIds.has(res.id)) return false;
    if (deptFilter !== 'All' && res.department !== deptFilter) return false;
    if (semFilter !== 'All' && res.semester !== semFilter) return false;
    if (typeFilter !== 'All' && res.resourceType !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        res.title.toLowerCase().includes(q) ||
        res.subject.toLowerCase().includes(q) ||
        res.uploaderName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Academic Hub</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Subject-wise notes, PPTs, question papers, and AI-powered concept help.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('materials')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'materials' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Notes &amp; Papers
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assistant')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                activeTab === 'assistant' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Study Assistant
            </button>
          </div>

          {activeTab === 'materials' && (
            <button
              type="button"
              onClick={() => setShowUpload(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Share Material
            </button>
          )}
        </div>
      </div>

      {activeTab === 'materials' ? (
        <>
          {/* Hero Banner Strip */}
          <div className="rounded-3xl border border-slate-200/80 bg-[#F8FAFF] overflow-hidden grid md:grid-cols-12 items-center">
            <div className="md:col-span-8 p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>Verified Academic Resources vs. Student Shared Materials clearly labeled</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-slate-900">
                Organized by department, semester &amp; subject
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Bookmark high-yield exam papers and revision PPTs directly to your personal study shelf.
              </p>
            </div>
            <div className="md:col-span-4 h-36 md:h-40">
              <img
                src={CAMPUS_IMAGES.libraryHub}
                alt="SRM Academic Library Hub"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Search & Filters */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or subject..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter department"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
              aria-label="Filter semester"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="All">All Semesters</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ResourceType | 'All')}
              aria-label="Filter resource type"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="All">All Material Types</option>
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSavedOnly(!savedOnly)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                savedOnly
                  ? 'bg-violet-50 border-violet-300 text-violet-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedIds.size})</span>
            </button>
          </div>

          {/* Resource Cards */}
          {filteredResources.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800">No academic materials found</p>
              <p className="text-xs text-slate-500 mt-1">
                Upload notes, PPTs, or previous question papers to help your batchmates!
              </p>
              <button
                type="button"
                onClick={() => setShowUpload(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Upload First Material
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredResources.map((res) => {
                const isSaved = savedIds.has(res.id);
                const isVerified = res.verificationStatus === 'verified';
                return (
                  <article
                    key={res.id}
                    className="rounded-3xl border border-slate-200/80 bg-white p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isVerified ? 'text-emerald-700' : 'text-blue-700'
                          }`}
                        >
                          {isVerified ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <FileText className="w-3.5 h-3.5" />
                          )}
                          {isVerified ? 'Verified Resource' : 'Student Shared'}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleSavedResource(res.id)}
                          aria-label={isSaved ? 'Remove from saved' : 'Save material'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            isSaved ? 'text-violet-700 bg-violet-50' : 'text-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-violet-600' : ''}`} />
                        </button>
                      </div>

                      <h3 className="mt-2.5 text-base font-bold text-slate-900 leading-snug">
                        {res.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {res.subject} · {res.resourceType} · {res.semester}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{res.department}</p>

                      {res.description && (
                        <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {res.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-500 min-w-0">
                        <p className="truncate font-medium text-slate-700">By {res.uploaderName}</p>
                        <p className="font-mono-nums">
                          {res.fileSizeLabel} · {res.downloadsCount} downloads
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {res.uploaderId === profile?.uid || isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(res.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                            aria-label="Delete resource"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleFlagResource(res)}
                            className="p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50"
                            aria-label="Report resource"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownload(res)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 px-3.5 py-2 text-xs font-semibold transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Open
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* AI STUDY ASSISTANT TAB */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-3xl border border-slate-200/80 bg-[#F8FAFF] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">AI Study Assistant</h2>
                <p className="text-xs text-slate-500">Powered by Gemini</p>
              </div>
            </div>

            <div className="rounded-2xl bg-orange-50 border border-orange-200/80 p-3.5 text-xs text-orange-900 leading-relaxed">
              <strong>Transparency Notice:</strong> AI Study Assistant answers are machine-generated study explanations and are distinct from verified college notes and official syllabus documents.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject Context</label>
              <input
                type="text"
                value={aiSubject}
                onChange={(e) => setAiSubject(e.target.value)}
                placeholder="e.g. Operating Systems"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Explanation Style</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'simple', label: 'Simple Concept' },
                  { id: 'eli5', label: 'Analogy / Easy' },
                  { id: 'step_by_step', label: 'Step-by-Step' },
                  { id: 'exam_prep', label: 'Exam Revision' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAiMode(m.id as typeof aiMode)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      aiMode === m.id
                        ? 'bg-violet-600 border-violet-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 flex flex-col h-[560px]">
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-50 border border-slate-200/80 text-slate-800'
                    }`}
                  >
                    {m.role === 'assistant' && (
                      <p className="text-[11px] font-bold text-violet-700 mb-1">
                        AI Study Assistant (Unverified AI Output)
                      </p>
                    )}
                    <div className="whitespace-pre-line">{m.text}</div>
                    {m.disclaimer && (
                      <p className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] text-slate-500">
                        {m.disclaimer}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              {aiLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-500">
                    Preparing clear study explanation...
                  </div>
                </div>
              )}
            </div>

            {aiError && (
              <div className="mt-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {aiError}
              </div>
            )}

            <form onSubmit={handleAskAI} className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
              <input
                type="text"
                maxLength={1500}
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask a question (e.g. Explain Dijkstra's algorithm with an example)..."
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <button
                type="submit"
                disabled={aiLoading || !aiQuestion.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Ask</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Upload Material Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Share Academic Material</h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                {uploadError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Material Title</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.resourceTitleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unit 3 Trees & Graphs Lecture Slides"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Data Structures"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as ResourceType)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Document Link (Google Drive / OneDrive / PDF URL) or Small File
              </label>
              <input
                type="url"
                value={fileUrl.startsWith('data:') ? '' : fileUrl}
                onChange={(e) => {
                  setFileUrl(e.target.value);
                  setFileSizeLabel('Link');
                }}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
              <div className="mt-2 flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Attach File (&le;160 KB)</span>
                  <input type="file" className="hidden" onChange={handleFileAttachment} />
                </label>
                {fileName && <span className="text-xs text-emerald-700 truncate">{fileName}</span>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (Optional)</label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.resourceDescMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Covers syllabus topics, solved numericals..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {uploading ? 'Publishing...' : 'Publish to Academic Hub'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
