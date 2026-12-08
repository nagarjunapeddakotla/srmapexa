import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Flag,
  Megaphone,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { createSafeId, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AcademicResource,
  CAMPUS_IMAGES,
  CampusEssential,
  CampusEvent,
  CampusPost,
  ContentReport,
  FIELD_LIMITS,
  PlatformAnnouncement,
} from '../types/campus';

interface AdminPanelViewProps {
  posts: CampusPost[];
  resources: AcademicResource[];
  events: CampusEvent[];
  essentials: CampusEssential[];
  announcements: PlatformAnnouncement[];
  onRefreshAll: () => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  posts,
  resources,
  announcements,
  onRefreshAll,
}) => {
  const { profile, campusSettings, refreshCampusSettings } = useAuth();
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [stats, setStats] = useState({ users: 0, posts: 0, resources: 0, events: 0 });
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [permittedDomain, setPermittedDomain] = useState(campusSettings.permittedEmailDomain || '');
  const [enforceDomain, setEnforceDomain] = useState(campusSettings.enforceEmailDomain || false);
  const [statusMsg, setStatusMsg] = useState('');
  const [seeding, setSeeding] = useState(false);

  const loadAdminData = async () => {
    try {
      const [repSnap, uCount, pCount, rCount, eCount] = await Promise.all([
        getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(50))),
        getCountFromServer(collection(db, 'users')),
        getCountFromServer(collection(db, 'posts')),
        getCountFromServer(collection(db, 'resources')),
        getCountFromServer(collection(db, 'events')),
      ]);
      setReports(repSnap.docs.map((d) => d.data() as ContentReport));
      setStats({
        users: uCount.data().count,
        posts: pCount.data().count,
        resources: rCount.data().count,
        events: eCount.data().count,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reports');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleResolveReport = async (rep: ContentReport, action: 'hide_target' | 'dismiss') => {
    try {
      if (action === 'hide_target') {
        if (rep.targetType === 'post') {
          await updateDoc(doc(db, 'posts', rep.targetId), {
            isHidden: true,
            updatedAt: serverTimestamp(),
          });
        } else if (rep.targetType === 'resource') {
          await updateDoc(doc(db, 'resources', rep.targetId), {
            verificationStatus: 'flagged',
            updatedAt: serverTimestamp(),
          });
        } else if (rep.targetType === 'user') {
          await updateDoc(doc(db, 'users', rep.targetId), {
            isBanned: true,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await updateDoc(doc(db, 'reports', rep.id), {
        status: action === 'hide_target' ? 'resolved' : 'dismissed',
        updatedAt: serverTimestamp(),
      });
      await loadAdminData();
      await onRefreshAll();
      setStatusMsg('Moderation action applied.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reports/${rep.id}`);
    }
  };

  const handleVerifyResource = async (res: AcademicResource, status: 'verified' | 'flagged') => {
    try {
      await updateDoc(doc(db, 'resources', res.id), {
        verificationStatus: status,
        updatedAt: serverTimestamp(),
      });
      await onRefreshAll();
      setStatusMsg(`Resource "${res.title}" marked as ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `resources/${res.id}`);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const id = createSafeId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        id,
        adminId: profile.uid,
        title: annTitle.trim().slice(0, 120),
        message: annMessage.trim().slice(0, FIELD_LIMITS.announcementMsgMax),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnMessage('');
      await onRefreshAll();
      setStatusMsg('Platform announcement published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
    }
  };

  const handleSaveCampusSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'campus'), {
        campusName: 'SRM Campus',
        permittedEmailDomain: permittedDomain.trim().toLowerCase(),
        enforceEmailDomain: enforceDomain && permittedDomain.trim().length > 0,
        updatedAt: serverTimestamp(),
      });
      await refreshCampusSettings();
      setStatusMsg('Campus email domain policy updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/campus');
    }
  };

  const handleSeedStarterCampus = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const ess1 = createSafeId('ess');
      const ess2 = createSafeId('ess');
      const ess3 = createSafeId('ess');
      const ev1 = createSafeId('ev');
      const ev2 = createSafeId('ev');
      const res1 = createSafeId('res');

      batch.set(doc(db, 'essentials', ess1), {
        id: ess1,
        creatorId: profile.uid,
        title: 'SRM Campus Medical & Emergency Helpline',
        category: 'Emergency',
        detail: '24/7 campus ambulance and medical centre support near SRM General Hospital.',
        location: 'Medical Centre Gate 2',
        contactInfo: '044-2745-2270',
        sourceType: 'verified_college',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'essentials', ess2), {
        id: ess2,
        creatorId: profile.uid,
        title: 'Central Library & Digital Commons',
        category: 'Facility',
        detail: 'Open 8:00 AM – 8:00 PM on weekdays with quiet study pods and IEEE access.',
        location: 'University Building, 1st–3rd Floor',
        contactInfo: 'library@srmist.edu.in',
        sourceType: 'verified_college',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'essentials', ess3), {
        id: ess3,
        creatorId: profile.uid,
        title: 'Java Canteen & Tech Park Study Tables',
        category: 'Help Resource',
        detail: 'Popular open-air spot for group project discussions and evening snacks.',
        location: 'Near Tech Park Courtyard',
        contactInfo: '',
        sourceType: 'student_submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'events', ev1), {
        id: ev1,
        creatorId: profile.uid,
        creatorName: profile.fullName,
        title: 'Aaruush Tech Innovation Hackathon',
        category: 'Technical',
        dateStr: '2026-12-19',
        timeStr: '09:30 AM',
        location: 'Tech Park Auditorium',
        organizer: 'Aaruush Student Team',
        description: '24-hour student build sprint across AI, robotics, and sustainable campus tech.',
        bannerUrl: CAMPUS_IMAGES.techFest,
        registrationsCount: 0,
        isOfficial: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'events', ev2), {
        id: ev2,
        creatorId: profile.uid,
        creatorName: profile.fullName,
        title: 'Milan Acoustic Sunset Session',
        category: 'Cultural',
        dateStr: '2026-12-22',
        timeStr: '05:30 PM',
        location: 'Main Campus Lawn',
        organizer: 'Music & Cultural Club',
        description: 'Open lawn acoustic jam, indie student bands, and cultural showcase.',
        bannerUrl: CAMPUS_IMAGES.culturalNight,
        registrationsCount: 0,
        isOfficial: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'resources', res1), {
        id: res1,
        uploaderId: profile.uid,
        uploaderName: profile.fullName,
        title: 'Data Structures & Algorithms Complete Revision Notes',
        subject: 'Data Structures',
        department: 'Computer Science (CSE)',
        semester: 'Sem 3',
        resourceType: 'Notes',
        description: 'Trees, graphs, dynamic programming patterns, and complexity cheat sheet.',
        fileName: 'DSA_Revision_Notes.pdf',
        fileUrl: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
        fileSizeLabel: 'Reference Guide',
        verificationStatus: 'verified',
        downloadsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await loadAdminData();
      await onRefreshAll();
      setStatusMsg('Starter campus essentials, events, and verified notes loaded.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Campus Admin Panel</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Moderate reports, verify academic resources, post announcements, and configure email rules.
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedStarterCampus}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 self-start"
        >
          <Sparkles className="w-4 h-4" />
          {seeding ? 'Loading Starter Data...' : 'Populate Starter Campus Items'}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Platform Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <Users className="w-4 h-4 text-blue-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900 font-mono-nums">{stats.users}</p>
          <p className="text-xs text-slate-500">Registered Students</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <Megaphone className="w-4 h-4 text-violet-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900 font-mono-nums">{stats.posts}</p>
          <p className="text-xs text-slate-500">Campus Posts</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <Database className="w-4 h-4 text-emerald-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900 font-mono-nums">{stats.resources}</p>
          <p className="text-xs text-slate-500">Academic Resources</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <Flag className="w-4 h-4 text-orange-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900 font-mono-nums">
            {reports.filter((r) => r.status === 'open').length}
          </p>
          <p className="text-xs text-slate-500">Open Moderation Reports</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Reports & Resource Review */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Reported Content Queue</h2>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-500">No reports submitted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <div key={rep.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-orange-700">
                        {rep.targetType.toUpperCase()} · Status: {rep.status}
                      </p>
                      <p className="text-sm text-slate-800 mt-0.5">{rep.reason}</p>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep, 'hide_target')}
                          className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Action &amp; Hide
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep, 'dismiss')}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Review Academic Resources</h2>
            {resources.length === 0 ? (
              <p className="text-xs text-slate-500">No uploaded academic resources to review.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {resources.slice(0, 10).map((res) => (
                  <div key={res.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{res.title}</p>
                      <p className="text-xs text-slate-500">
                        {res.uploaderName} · Status: {res.verificationStatus}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVerifyResource(res, 'verified')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 text-emerald-700 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyResource(res, 'flagged')}
                        className="rounded-xl bg-orange-50 text-orange-700 px-3 py-1.5 text-xs font-semibold hover:bg-orange-100"
                      >
                        Flag
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Cols: Announcements & Domain Settings */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleCreateAnnouncement}
            className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900">Publish Platform Announcement</h2>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <textarea
              rows={2}
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Message shown on student homepages..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-violet-600 py-2.5 text-xs font-semibold text-white hover:bg-violet-700"
            >
              Publish Announcement
            </button>

            {announcements.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {announcements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700">{a.title}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'announcements', a.id));
                        await onRefreshAll();
                      }}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          <form
            onSubmit={handleSaveCampusSettings}
            className="rounded-3xl border border-slate-200/80 bg-[#FAFBFF] p-6 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-violet-700" />
              <h2 className="text-base font-bold text-slate-900">Permitted Email Domain Policy</h2>
            </div>
            <p className="text-xs text-slate-600">
              Optionally restrict new registrations to a verified college email domain (e.g. srmist.edu.in).
            </p>
            <input
              type="text"
              value={permittedDomain}
              onChange={(e) => setPermittedDomain(e.target.value)}
              placeholder="e.g. srmist.edu.in"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={enforceDomain}
                onChange={(e) => setEnforceDomain(e.target.checked)}
                className="rounded text-violet-600"
              />
              <span>Enforce domain restriction on new sign-ups</span>
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Save Domain Policy
            </button>
          </form>

          {/* Recent Posts Quick Moderation */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900 mb-3">Recent Posts ({posts.length})</h2>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {posts.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 text-xs border-b border-slate-100 pb-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{p.authorName}</p>
                    <p className="text-slate-500 truncate">{p.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDoc(doc(db, 'posts', p.id));
                      await onRefreshAll();
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                    title="Delete post"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
