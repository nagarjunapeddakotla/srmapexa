import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  Check,
  CheckCheck,
  Lock,
  Save,
  Shield,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import {
  compressImageToDataUrl,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AcademicResource,
  AvailabilityStatus,
  CampusPost,
  DEPARTMENTS,
  FIELD_LIMITS,
  NotificationItem,
  NotificationPreferences,
  UserPrivacySettings,
  YEARS,
} from '../types/campus';
import { Avatar } from './Avatar';

interface ProfileNotificationsViewProps {
  initialTab: 'profile' | 'notifications';
  posts: CampusPost[];
  resources: AcademicResource[];
  friendsCount: number;
  notifications: NotificationItem[];
  onRefreshNotifications: () => Promise<void>;
}

export const ProfileNotificationsView: React.FC<ProfileNotificationsViewProps> = ({
  initialTab,
  posts,
  resources,
  friendsCount,
  notifications,
  onRefreshNotifications,
}) => {
  const { profile, privateInfo, updateMyProfile, updateNotificationPrefs } = useAuth();
  const [tab, setTab] = useState<'profile' | 'notifications'>(initialTab);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Edit Form State
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [department, setDepartment] = useState(profile?.department || DEPARTMENTS[0]);
  const [year, setYear] = useState(profile?.year || YEARS[0]);
  const [section, setSection] = useState(profile?.section || 'A');
  const [bio, setBio] = useState(profile?.bio || '');
  const [interestsText, setInterestsText] = useState((profile?.interests || []).join(', '));
  const [skillsText, setSkillsText] = useState((profile?.skills || []).join(', '));
  const [helpText, setHelpText] = useState((profile?.helpSubjects || []).join(', '));
  const [birthday, setBirthday] = useState(profile?.birthday || '');
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>(
    profile?.availabilityStatus || 'available',
  );
  const [currentClassroom, setCurrentClassroom] = useState(profile?.currentClassroom || '');
  const [privacy, setPrivacy] = useState<UserPrivacySettings>(
    profile?.privacy || {
      showDepartment: true,
      showBirthday: true,
      showAvailability: true,
      shareClassroom: false,
      profileVisibility: 'campus',
    },
  );
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setDepartment(profile.department);
    setYear(profile.year);
    setSection(profile.section);
    setBio(profile.bio || '');
    setInterestsText((profile.interests || []).join(', '));
    setSkillsText((profile.skills || []).join(', '));
    setHelpText((profile.helpSubjects || []).join(', '));
    setBirthday(profile.birthday || '');
    setAvailabilityStatus(profile.availabilityStatus);
    setCurrentClassroom(profile.currentClassroom || '');
    setPrivacy(profile.privacy);
    setAvatarUrl(profile.avatarUrl || '');
  }, [profile]);

  const parseTagList = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.maxTagArray);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    try {
      await updateMyProfile({
        fullName,
        department,
        year,
        section,
        bio,
        interests: parseTagList(interestsText),
        skills: parseTagList(skillsText),
        helpSubjects: parseTagList(helpText),
        birthday,
        availabilityStatus,
        currentClassroom: privacy.shareClassroom ? currentClassroom : '',
        privacy,
        avatarUrl,
      });
      setEditing(false);
      setSaveMsg('Profile and privacy settings saved.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
      await onRefreshNotifications();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
    }
  };

  const handleDeleteNotif = async (notifId: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', notifId));
      await onRefreshNotifications();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `notifications/${notifId}`);
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    await Promise.all(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { isRead: true }).catch(() => {})),
    );
    await onRefreshNotifications();
  };

  const myPosts = posts.filter((p) => p.authorId === profile?.uid);
  const myResources = resources.filter((r) => r.uploaderId === profile?.uid);
  const prefs: NotificationPreferences = privateInfo?.notificationPrefs || {
    friendRequests: true,
    events: true,
    birthdays: true,
    academics: true,
    commentsLikes: true,
    timetable: true,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {tab === 'profile' ? 'Student Profile & Privacy' : 'Notifications Centre'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tab === 'profile'
              ? 'Manage your campus bio, skills, subjects, and explicit privacy controls.'
              : 'Stay updated on friend requests, campus events, birthdays, and study activity.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'profile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            My Profile
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'notifications' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Notifications ({notifications.filter((n) => !n.isRead).length})
          </button>
        </div>
      </div>

      {saveMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900">
          {saveMsg}
        </div>
      )}

      {tab === 'profile' && profile ? (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left 5 cols: Identity Card & Privacy */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <Avatar name={profile.fullName} src={profile.avatarUrl} size="xl" />
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">{profile.fullName}</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {profile.department} · {profile.year} · Sec {profile.section}
                    </p>
                    <p className="text-xs font-medium text-violet-700 mt-1">
                      {privateInfo?.email}
                    </p>
                  </div>
                </div>
              </div>

              {profile.bio && (
                <p className="mt-4 text-sm text-slate-700 leading-relaxed">{profile.bio}</p>
              )}

              <div className="mt-5 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-center">
                <div>
                  <p className="text-lg font-extrabold text-slate-900 font-mono-nums">
                    {friendsCount}
                  </p>
                  <p className="text-[11px] text-slate-500">Friends</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-slate-900 font-mono-nums">
                    {myPosts.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Posts</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-slate-900 font-mono-nums">
                    {myResources.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Shared Notes</p>
                </div>
              </div>

              <div className="mt-5 space-y-2 text-xs text-slate-600 pt-4 border-t border-slate-100">
                <p>
                  <strong className="text-slate-800">Interests:</strong>{' '}
                  {profile.interests?.length ? profile.interests.join(', ') : 'Not added yet'}
                </p>
                <p>
                  <strong className="text-slate-800">Skills:</strong>{' '}
                  {profile.skills?.length ? profile.skills.join(', ') : 'Not added yet'}
                </p>
                <p>
                  <strong className="text-emerald-700">Can help peers with:</strong>{' '}
                  {profile.helpSubjects?.length ? profile.helpSubjects.join(', ') : 'Not added yet'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditing(!editing)}
                className="mt-5 w-full rounded-xl bg-violet-600 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
              >
                {editing ? 'Close Editor' : 'Edit Profile & Privacy'}
              </button>
            </div>

            {/* Privacy Summary Card */}
            <div className="rounded-3xl border border-slate-200/80 bg-[#F8FAFF] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Lock className="w-4 h-4 text-violet-700" />
                <span>Active Privacy Safeguards</span>
              </div>
              <p className="text-xs text-slate-600">
                Classroom sharing:{' '}
                <strong className="text-slate-900">
                  {profile.privacy.shareClassroom
                    ? `Enabled (${profile.currentClassroom || 'No room set'})`
                    : 'Off (Never exposed by default)'}
                </strong>
              </p>
              <p className="text-xs text-slate-600">
                Profile visibility:{' '}
                <strong className="text-slate-900">
                  {profile.privacy.profileVisibility === 'friends' ? 'Friends only' : 'SRM Campus'}
                </strong>
              </p>
              {(profile.blockedUids?.length || 0) > 0 && (
                <div className="pt-2">
                  <p className="text-xs font-semibold text-slate-800 mb-1.5">
                    Blocked Accounts ({profile.blockedUids?.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => updateMyProfile({ blockedUids: [] })}
                    className="text-xs font-semibold text-violet-700 hover:underline"
                  >
                    Clear blocked list
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Profile Editor OR Posts & Shared Resources */}
          <div className="lg:col-span-7 space-y-6">
            {editing ? (
              <form
                onSubmit={handleSaveProfile}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4"
              >
                <h3 className="text-lg font-bold text-slate-900">Edit Student Profile</h3>

                <div className="flex items-center gap-4">
                  <Avatar name={fullName || profile.fullName} src={avatarUrl} size="lg" />
                  <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Camera className="w-4 h-4" />
                    <span>Change Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setAvatarUrl(await compressImageToDataUrl(file, 360, 80000));
                        }
                      }}
                    />
                  </label>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Year</label>
                    <select
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                    <input
                      type="text"
                      required
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
                  <textarea
                    rows={2}
                    maxLength={FIELD_LIMITS.bioMax}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell classmates about your clubs, projects, or favorite campus coffee spot..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Interests (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={interestsText}
                      onChange={(e) => setInterestsText(e.target.value)}
                      placeholder="Robotics, Music, Badminton"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Skills (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="React, Python, CAD"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subjects You Can Help With
                    </label>
                    <input
                      type="text"
                      value={helpText}
                      onChange={(e) => setHelpText(e.target.value)}
                      placeholder="DSA, DBMS, Linear Algebra"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Birthday (MM-DD)
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      placeholder="12-08"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Availability & Privacy */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Shield className="w-4 h-4 text-violet-700" />
                    <span>Privacy &amp; Availability Controls</span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Availability Status
                      </label>
                      <select
                        value={availabilityStatus}
                        onChange={(e) => setAvailabilityStatus(e.target.value as AvailabilityStatus)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        <option value="available">Available on Campus</option>
                        <option value="studying">Studying</option>
                        <option value="in-class">In Class</option>
                        <option value="offline">Appear Offline</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Profile Visibility
                      </label>
                      <select
                        value={privacy.profileVisibility}
                        onChange={(e) =>
                          setPrivacy({
                            ...privacy,
                            profileVisibility: e.target.value as 'campus' | 'friends',
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        <option value="campus">SRM Campus Students</option>
                        <option value="friends">Friends Only</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-700">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacy.showDepartment}
                        onChange={(e) => setPrivacy({ ...privacy, showDepartment: e.target.checked })}
                        className="rounded text-violet-600"
                      />
                      <span>Show my department on student discovery cards</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacy.showBirthday}
                        onChange={(e) => setPrivacy({ ...privacy, showBirthday: e.target.checked })}
                        className="rounded text-violet-600"
                      />
                      <span>Allow birthday reminders for campus friends</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacy.showAvailability}
                        onChange={(e) =>
                          setPrivacy({ ...privacy, showAvailability: e.target.checked })
                        }
                        className="rounded text-violet-600"
                      />
                      <span>Show my online / studying availability</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacy.shareClassroom}
                        onChange={(e) =>
                          setPrivacy({ ...privacy, shareClassroom: e.target.checked })
                        }
                        className="rounded text-violet-600"
                      />
                      <span>Explicitly share my current classroom / study spot (off by default)</span>
                    </label>
                  </div>

                  {privacy.shareClassroom && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Optional Study Spot / Classroom
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.classroomMax}
                        value={currentClassroom}
                        onChange={(e) => setCurrentClassroom(e.target.value)}
                        placeholder="Central Library 2nd Floor"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                {/* My Shared Resources */}
                <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="w-4 h-4 text-violet-700" />
                    <h3 className="text-base font-bold text-slate-900">
                      My Shared Academic Resources ({myResources.length})
                    </h3>
                  </div>
                  {myResources.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      You haven&apos;t uploaded any notes or PPTs yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {myResources.map((r) => (
                        <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{r.title}</p>
                            <p className="text-xs text-slate-500">
                              {r.subject} · {r.resourceType} · {r.downloadsCount} downloads
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* My Posts */}
                <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-blue-700" />
                    <h3 className="text-base font-bold text-slate-900">My Campus Posts ({myPosts.length})</h3>
                  </div>
                  {myPosts.length === 0 ? (
                    <p className="text-xs text-slate-500">No campus updates posted yet.</p>
                  ) : (
                    <div className="space-y-4 divide-y divide-slate-100">
                      {myPosts.map((p) => (
                        <div key={p.id} className="pt-3 first:pt-0">
                          <p className="text-xs font-semibold text-violet-700">{p.category}</p>
                          <p className="text-sm text-slate-800 mt-1">{p.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* NOTIFICATIONS CENTRE */
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Inbox</h2>
              {notifications.some((n) => !n.isRead) && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:underline"
                >
                  <CheckCheck className="w-4 h-4" />
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 p-10 text-center">
                <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">All caught up!</p>
                <p className="text-xs text-slate-500 mt-1">
                  Friend requests, event reminders, likes, and campus announcements appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`py-4 flex items-start justify-between gap-4 ${
                      n.isRead ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900">
                        {!n.isRead && (
                          <span className="text-orange-600 mr-1.5 font-semibold">New ·</span>
                        )}
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.body}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id)}
                          title="Mark as read"
                          className="p-2 rounded-xl text-emerald-700 hover:bg-emerald-50"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteNotif(n.id)}
                        title="Delete notification"
                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notification Preferences */}
          <aside className="lg:col-span-4 rounded-3xl border border-slate-200/80 bg-[#FAFBFF] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-violet-700" />
              <h2 className="text-base font-bold text-slate-900">Notification Preferences</h2>
            </div>
            <div className="space-y-3 text-xs text-slate-700">
              {[
                { key: 'friendRequests', label: 'Friend requests & acceptances' },
                { key: 'events', label: 'Upcoming campus event reminders' },
                { key: 'birthdays', label: 'Friends’ birthday reminders' },
                { key: 'academics', label: 'Academic hub material updates' },
                { key: 'commentsLikes', label: 'Likes & comments on my posts' },
                { key: 'timetable', label: 'Timetable & class reminders' },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key as keyof NotificationPreferences]}
                    onChange={(e) =>
                      updateNotificationPrefs({
                        ...prefs,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="rounded text-violet-600"
                  />
                </label>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
