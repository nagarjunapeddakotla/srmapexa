import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Cake,
  Calendar,
  CheckSquare,
  Clock,
  Compass,
  Heart,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  AppRoute,
  AttendanceRecord,
  CampusEvent,
  CampusPost,
  PlatformAnnouncement,
  TimetableSlot,
  UserProfile,
  WeekDay,
} from '../types/campus';
import { CAMPUS_IMAGES } from '../types/campus';
import { Avatar } from './Avatar';

interface HomeViewProps {
  onNavigate: (route: AppRoute) => void;
  announcements: PlatformAnnouncement[];
  posts: CampusPost[];
  friends: UserProfile[];
  allStudents: UserProfile[];
  events: CampusEvent[];
  attendance: AttendanceRecord[];
  timetable: TimetableSlot[];
}

const WEEKDAY_MAP: Record<number, WeekDay> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  0: 'Mon',
};

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  announcements,
  posts,
  friends,
  allStudents,
  events,
  attendance,
  timetable,
}) => {
  const { profile } = useAuth();
  const firstName = profile?.fullName.split(' ')[0] || 'Student';

  const todayCode = WEEKDAY_MAP[new Date().getDay()] || 'Mon';
  const todaysSlots = timetable
    .filter((s) => s.day === todayCode)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const totalAttended = attendance.reduce((sum, r) => sum + r.attendedClasses, 0);
  const totalHeld = attendance.reduce((sum, r) => sum + r.totalClasses, 0);
  const overallAttendancePct = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 100) : null;

  const availablePeers = (friends.length > 0 ? friends : allStudents)
    .filter((s) => s.uid !== profile?.uid && s.privacy?.showAvailability && s.availabilityStatus !== 'offline')
    .slice(0, 6);

  const now = new Date();
  const todayMmDd = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const birthdayStudents = allStudents.filter(
    (s) => s.privacy?.showBirthday && s.birthday === todayMmDd,
  );

  const activeAnnouncements = announcements.filter((a) => a.active);

  return (
    <div className="space-y-8">
      {/* Platform Announcements */}
      {activeAnnouncements.length > 0 && (
        <div className="rounded-2xl bg-violet-50 border border-violet-200/80 p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900">{activeAnnouncements[0].title}</p>
            <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
              {activeAnnouncements[0].message}
            </p>
          </div>
        </div>
      )}

      {/* Hero Welcome Banner */}
      <section className="rounded-3xl border border-slate-200/80 bg-[#F8FAFF] overflow-hidden grid lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-violet-700">
              {profile?.department} · {profile?.year} · Section {profile?.section}
            </p>
            <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
              Good to see you, {firstName}.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
              Check today&apos;s classes, catch up with friends on campus, share study notes, and track your attendance in one calm workspace.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('social')}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Share Campus Update</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('academics')}
              className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-violet-600" />
              <span>AI Study Assistant</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-full">
          <img
            src={CAMPUS_IMAGES.heroBanner}
            alt="SRM Campus Courtyard"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
        </div>
      </section>

      {/* Quick Access Academic Tools & Daily Overview Row */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-left rounded-2xl border border-slate-200/80 bg-emerald-50/50 hover:bg-emerald-50 p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <CheckSquare className="w-5 h-5 text-emerald-700" />
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-extrabold text-slate-900 font-mono-nums">
            {overallAttendancePct !== null ? `${overallAttendancePct}%` : 'Setup'}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-700">Attendance Overview</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {totalHeld > 0 ? `${totalAttended}/${totalHeld} classes attended` : 'Tap to log subjects'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('timetable')}
          className="text-left rounded-2xl border border-slate-200/80 bg-blue-50/50 hover:bg-blue-50 p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <Clock className="w-5 h-5 text-blue-700" />
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-extrabold text-slate-900 font-mono-nums">
            {todaysSlots.length} {todaysSlots.length === 1 ? 'Slot' : 'Slots'}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-700">Today&apos;s Timetable ({todayCode})</p>
          <p className="mt-0.5 text-xs text-slate-500 truncate">
            {todaysSlots[0] ? `Next: ${todaysSlots[0].subjectName} at ${todaysSlots[0].startTime}` : 'Add your class schedule'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('academics')}
          className="text-left rounded-2xl border border-slate-200/80 bg-violet-50/50 hover:bg-violet-50 p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <BookOpen className="w-5 h-5 text-violet-700" />
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-extrabold text-slate-900">Academic Hub</p>
          <p className="mt-1 text-xs font-semibold text-slate-700">Notes, PPTs &amp; Papers</p>
          <p className="mt-0.5 text-xs text-slate-500">Browse &amp; ask AI Study Assistant</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('essentials')}
          className="text-left rounded-2xl border border-slate-200/80 bg-orange-50/50 hover:bg-orange-50 p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <Compass className="w-5 h-5 text-orange-700" />
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-extrabold text-slate-900">Essentials</p>
          <p className="mt-1 text-xs font-semibold text-slate-700">Hostels &amp; Contacts</p>
          <p className="mt-0.5 text-xs text-slate-500">Verified directory &amp; helpdesk</p>
        </button>
      </section>

      {/* Main 2-Column Workspace Split */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Columns: Today's Timetable + Campus Activity Feed */}
        <div className="lg:col-span-7 space-y-8">
          {/* Today's Timetable */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Today&apos;s Classes ({todayCode})</h2>
                <p className="text-xs text-slate-500">Your personal class &amp; break schedule</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap"
              >
                Full week
              </button>
            </div>

            {todaysSlots.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 p-5 text-center">
                <p className="text-sm font-medium text-slate-700">No classes logged for {todayCode} yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('timetable')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Timetable Slot
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {todaysSlots.map((slot) => (
                  <div key={slot.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{slot.subjectName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {slot.slotType} · Room {slot.classroom}
                        {slot.faculty ? ` · ${slot.faculty}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-blue-700 font-mono-nums whitespace-nowrap">
                      {slot.startTime} – {slot.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Campus Activity Feed Preview */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Campus Activity Feed</h2>
                <p className="text-xs text-slate-500">Latest student updates &amp; discussions</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('social')}
                className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap"
              >
                Open feed
              </button>
            </div>

            {posts.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 p-6 text-center">
                <p className="text-sm font-medium text-slate-700">No campus updates yet — start the conversation!</p>
                <button
                  type="button"
                  onClick={() => onNavigate('social')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Create First Post
                </button>
              </div>
            ) : (
              <div className="space-y-5 divide-y divide-slate-100">
                {posts.slice(0, 3).map((post) => (
                  <article key={post.id} className="pt-4 first:pt-0">
                    <div className="flex items-center gap-3">
                      <Avatar name={post.authorName} src={post.authorAvatar} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{post.authorName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {post.authorDepartment} · {post.category}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 text-sm text-slate-700 leading-relaxed line-clamp-3">
                      {post.content}
                    </p>
                    <div className="mt-3 flex items-center gap-5 text-xs text-slate-500 font-mono-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5" />
                        {post.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {post.commentsCount}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Available Friends, Birthdays & Upcoming Events */}
        <div className="lg:col-span-5 space-y-8">
          {/* Birthdays Today */}
          {birthdayStudents.length > 0 && (
            <section className="rounded-3xl border border-orange-200/80 bg-orange-50/50 p-6">
              <div className="flex items-center gap-2.5 mb-3">
                <Cake className="w-5 h-5 text-orange-600" />
                <h2 className="text-base font-bold text-slate-900">Campus Birthdays Today</h2>
              </div>
              <div className="space-y-3">
                {birthdayStudents.map((b) => (
                  <div key={b.uid} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={b.fullName} src={b.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{b.fullName}</p>
                        <p className="text-xs text-slate-600 truncate">{b.department}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('social')}
                      className="text-xs font-semibold text-orange-700 hover:underline whitespace-nowrap"
                    >
                      Wish on feed
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Friends Currently Available */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Available on Campus</h2>
                <p className="text-xs text-slate-500">Peers opting to share availability</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('friends')}
                className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap"
              >
                Find friends
              </button>
            </div>

            {availablePeers.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 p-5 text-center">
                <p className="text-xs text-slate-600">Discover classmates in your department and connect.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('friends')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Browse Students
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {availablePeers.map((peer) => (
                  <div key={peer.uid} className="flex items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={peer.fullName} src={peer.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{peer.fullName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {peer.availabilityStatus === 'studying'
                            ? 'Studying'
                            : peer.availabilityStatus === 'in-class'
                              ? 'In class'
                              : 'Available'}
                          {peer.privacy.shareClassroom && peer.currentClassroom
                            ? ` · ${peer.currentClassroom}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                      {peer.year}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Campus Events */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Upcoming Events</h2>
                <p className="text-xs text-slate-500">Fests, workshops &amp; club meetups</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap"
              >
                All events
              </button>
            </div>

            {events.length === 0 ? (
              <div className="rounded-2xl overflow-hidden border border-slate-100">
                <img
                  src={CAMPUS_IMAGES.techFest}
                  alt="Campus Events"
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover"
                />
                <div className="p-4 text-center">
                  <p className="text-xs text-slate-600">No upcoming events posted yet.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('events')}
                    className="mt-2 text-xs font-semibold text-violet-700 hover:underline"
                  >
                    Explore &amp; Post Events
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {events.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onNavigate('events')}
                    className="w-full text-left rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 p-3.5 transition-colors flex items-start gap-3"
                  >
                    <div className="w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{ev.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {ev.category} · {ev.dateStr} · {ev.timeStr}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {ev.location}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
