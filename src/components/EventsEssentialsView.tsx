import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import {
  compressImageToDataUrl,
  createSafeId,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CAMPUS_IMAGES,
  CampusEssential,
  CampusEvent,
  EssentialCategory,
  EventCategory,
  FIELD_LIMITS,
} from '../types/campus';

interface EventsEssentialsViewProps {
  initialTab: 'events' | 'essentials';
  events: CampusEvent[];
  essentials: CampusEssential[];
  globalSearch: string;
  onRefreshCampus: () => Promise<void>;
}

const EVENT_CATEGORIES: EventCategory[] = [
  'College Fest',
  'Technical',
  'Cultural',
  'Workshop',
  'Flash Mob',
  'Club Activity',
  'Birthday',
];

const ESSENTIAL_CATEGORIES: EssentialCategory[] = [
  'Hostel',
  'Facility',
  'Important Contact',
  'Emergency',
  'Help Resource',
  'Building Directory',
];

export const EventsEssentialsView: React.FC<EventsEssentialsViewProps> = ({
  initialTab,
  events,
  essentials,
  globalSearch,
  onRefreshCampus,
}) => {
  const { profile, isAdmin } = useAuth();
  const [tab, setTab] = useState<'events' | 'essentials'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Events State
  const [eventFilter, setEventFilter] = useState<EventCategory | 'All'>('All');
  const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EventCategory>('Technical');
  const [evDate, setEvDate] = useState('2026-12-18');
  const [evTime, setEvTime] = useState('10:00 AM');
  const [evLocation, setEvLocation] = useState('');
  const [evOrganizer, setEvOrganizer] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evBanner, setEvBanner] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Essentials State
  const [essFilter, setEssFilter] = useState<EssentialCategory | 'All'>('All');
  const [showAddEssential, setShowAddEssential] = useState(false);
  const [essTitle, setEssTitle] = useState('');
  const [essCategory, setEssCategory] = useState<EssentialCategory>('Facility');
  const [essDetail, setEssDetail] = useState('');
  const [essLocation, setEssLocation] = useState('');
  const [essContact, setEssContact] = useState('');
  const [savingEss, setSavingEss] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!profile || events.length === 0) return;
    let active = true;
    const checkRegs = async () => {
      const map: Record<string, boolean> = {};
      await Promise.all(
        events.slice(0, 15).map(async (ev) => {
          try {
            const snap = await getDocs(
              query(
                collection(db, 'events', ev.id, 'registrations'),
                where('uid', '==', profile.uid),
                limit(1),
              ),
            );
            map[ev.id] = !snap.empty;
          } catch {
            map[ev.id] = false;
          }
        }),
      );
      if (active) setRegisteredIds(map);
    };
    checkRegs();
    return () => {
      active = false;
    };
  }, [events, profile]);

  const handleToggleRegister = async (ev: CampusEvent) => {
    if (!profile) return;
    const isReg = !!registeredIds[ev.id];
    const batch = writeBatch(db);
    const regRef = doc(db, 'events', ev.id, 'registrations', profile.uid);
    const evRef = doc(db, 'events', ev.id);

    if (isReg) {
      batch.delete(regRef);
      batch.update(evRef, {
        registrationsCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(regRef, {
        uid: profile.uid,
        studentName: profile.fullName,
        department: profile.department,
        createdAt: serverTimestamp(),
      });
      batch.update(evRef, {
        registrationsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    setRegisteredIds((prev) => ({ ...prev, [ev.id]: !isReg }));
    try {
      await batch.commit();
      await onRefreshCampus();
    } catch (error) {
      setRegisteredIds((prev) => ({ ...prev, [ev.id]: isReg }));
      handleFirestoreError(error, OperationType.WRITE, `events/${ev.id}/registrations/${profile.uid}`);
    }
  };

  const handleSetReminder = async (ev: CampusEvent) => {
    if (!profile) return;
    const notifId = createSafeId('notif');
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId: profile.uid,
        senderId: profile.uid,
        type: 'event',
        title: `Event Reminder: ${ev.title}`,
        body: `${ev.dateStr} at ${ev.timeStr} · ${ev.location}`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      setNotice(`Reminder added to your Notifications inbox for "${ev.title}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingEvent(true);
    const id = createSafeId('ev');
    const fallbackBanner =
      evCategory === 'Cultural' || evCategory === 'Flash Mob'
        ? CAMPUS_IMAGES.culturalNight
        : CAMPUS_IMAGES.techFest;

    try {
      await setDoc(doc(db, 'events', id), {
        id,
        creatorId: profile.uid,
        creatorName: profile.fullName,
        title: evTitle.trim().slice(0, FIELD_LIMITS.eventTitleMax),
        category: evCategory,
        dateStr: evDate,
        timeStr: evTime.trim().slice(0, 24),
        location: evLocation.trim().slice(0, 100),
        organizer: evOrganizer.trim().slice(0, 80),
        description: evDesc.trim().slice(0, FIELD_LIMITS.eventDescMax),
        bannerUrl: evBanner || fallbackBanner,
        registrationsCount: 0,
        isOfficial: isAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowCreateEvent(false);
      setEvTitle('');
      setEvLocation('');
      setEvOrganizer('');
      setEvDesc('');
      setEvBanner('');
      await onRefreshCampus();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `events/${id}`);
    } finally {
      setSavingEvent(false);
    }
  };

  const handleCreateEssential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingEss(true);
    const id = createSafeId('ess');
    try {
      await setDoc(doc(db, 'essentials', id), {
        id,
        creatorId: profile.uid,
        title: essTitle.trim().slice(0, 120),
        category: essCategory,
        detail: essDetail.trim().slice(0, FIELD_LIMITS.essentialDetailMax),
        location: essLocation.trim().slice(0, 120),
        contactInfo: essContact.trim().slice(0, 80),
        sourceType: isAdmin ? 'verified_college' : 'student_submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowAddEssential(false);
      setEssTitle('');
      setEssDetail('');
      setEssLocation('');
      setEssContact('');
      await onRefreshCampus();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `essentials/${id}`);
    } finally {
      setSavingEss(false);
    }
  };

  const filteredEvents = events.filter((ev) => {
    if (eventFilter !== 'All' && ev.category !== eventFilter) return false;
    if (globalSearch.trim()) {
      const q = globalSearch.trim().toLowerCase();
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredEssentials = essentials.filter((item) => {
    if (essFilter !== 'All' && item.category !== essFilter) return false;
    if (globalSearch.trim()) {
      const q = globalSearch.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        (item.location || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {tab === 'events' ? 'Campus Events' : 'Campus Essentials'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tab === 'events'
              ? 'College fests, technical hackathons, cultural nights, workshops, and club activities.'
              : 'Hostel info, campus facilities, emergency contacts, and building directory.'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'events' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Campus Events
            </button>
            <button
              type="button"
              onClick={() => setTab('essentials')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'essentials' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Campus Essentials
            </button>
          </div>

          {tab === 'events' ? (
            <button
              type="button"
              onClick={() => setShowCreateEvent(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-700 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Post Event
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddEssential(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Submit Campus Tip
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {tab === 'events' ? (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['All', ...EVENT_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEventFilter(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  eventFilter === cat
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden grid md:grid-cols-12 items-center">
              <div className="md:col-span-5 h-52">
                <img
                  src={CAMPUS_IMAGES.culturalNight}
                  alt="SRM Cultural Night"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="md:col-span-7 p-8">
                <h2 className="text-lg font-bold text-slate-900">No events in this category yet</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Hosting a workshop, club meetup, flash mob, or birthday hangout? Share it with SRM students!
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateEvent(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Campus Event
                </button>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((ev) => {
                const isReg = !!registeredIds[ev.id];
                return (
                  <article
                    key={ev.id}
                    className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-44 bg-slate-100 overflow-hidden relative">
                        <img
                          src={ev.bannerUrl || CAMPUS_IMAGES.techFest}
                          alt={ev.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5">
                        <p className="text-xs font-semibold text-orange-700">
                          {ev.category} · {ev.isOfficial ? 'Official Event' : 'Student Club / Peer'}
                        </p>
                        <h3 className="mt-1.5 text-lg font-bold text-slate-900 leading-snug">
                          {ev.title}
                        </h3>
                        <p className="mt-2 text-xs text-slate-600 font-medium">
                          {ev.dateStr} · {ev.timeStr}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {ev.location} · By {ev.organizer}
                          </span>
                        </p>
                        {ev.description && (
                          <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {ev.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 font-mono-nums">
                        <Users className="w-3.5 h-3.5" />
                        {ev.registrationsCount} going
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSetReminder(ev)}
                          title="Add reminder to notifications"
                          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                        {(ev.creatorId === profile?.uid || isAdmin) && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDoc(doc(db, 'events', ev.id));
                              await onRefreshCampus();
                            }}
                            title="Delete event"
                            className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleRegister(ev)}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                            isReg
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-orange-600 text-white hover:bg-orange-700'
                          }`}
                        >
                          {isReg ? 'Registered' : 'Register'}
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
        /* CAMPUS ESSENTIALS */
        <>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4 flex items-center gap-2.5 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Information Provenance:</strong> Verified college information is marked{' '}
              <em>Verified College Info</em>, while community-contributed guides are labeled{' '}
              <em>Student Submitted</em>.
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['All', ...ESSENTIAL_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEssFilter(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  essFilter === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredEssentials.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
              <Compass className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800">No campus essentials listed here yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Submit a helpful building location, facility timing, or hostel resource.
              </p>
              <button
                type="button"
                onClick={() => setShowAddEssential(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Campus Info
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEssentials.map((item) => {
                const isVerified = item.sourceType === 'verified_college';
                return (
                  <div
                    key={item.id}
                    className={`rounded-3xl border p-5 flex flex-col justify-between ${
                      item.category === 'Emergency'
                        ? 'border-rose-200 bg-rose-50/40'
                        : 'border-slate-200/80 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isVerified ? 'text-emerald-700' : 'text-blue-700'
                          }`}
                        >
                          {isVerified ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Building2 className="w-3.5 h-3.5" />
                          )}
                          {isVerified ? 'Verified College Info' : 'Student Submitted'}
                        </span>
                        <span className="text-xs font-medium text-slate-500">{item.category}</span>
                      </div>

                      <h3 className="mt-2.5 text-base font-bold text-slate-900">{item.title}</h3>
                      <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      {item.location && (
                        <p className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.location}</span>
                        </p>
                      )}
                      {item.contactInfo && (
                        <p className="inline-flex items-center gap-1.5 font-mono-nums font-semibold text-slate-800 block">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.contactInfo}</span>
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create Event Modal */}
      {showCreateEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateEvent}
            className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Create Campus Event</h3>
              <button
                type="button"
                onClick={() => setShowCreateEvent(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Title</label>
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="e.g. Milan Cultural Night / AI Buildathon"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value as EventCategory)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer / Club</label>
                <input
                  type="text"
                  required
                  value={evOrganizer}
                  onChange={(e) => setEvOrganizer(e.target.value)}
                  placeholder="NextTech Lab"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
                <input
                  type="text"
                  required
                  value={evTime}
                  onChange={(e) => setEvTime(e.target.value)}
                  placeholder="04:30 PM"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Campus Venue</label>
              <input
                type="text"
                required
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="TP Ganesan Auditorium"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Banner Image (Optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    try {
                      setEvBanner(await compressImageToDataUrl(file, 800, 120000));
                    } catch {
                      // ignore
                    }
                  }
                }}
                className="text-xs text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
                placeholder="What should students bring or expect?"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateEvent(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEvent}
                className="rounded-xl bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {savingEvent ? 'Publishing...' : 'Publish Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Submit Campus Essential Modal */}
      {showAddEssential && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateEssential}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add Campus Essential</h3>
              <button
                type="button"
                onClick={() => setShowAddEssential(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={essTitle}
                onChange={(e) => setEssTitle(e.target.value)}
                placeholder="e.g. Central Library Reading Room Hours"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={essCategory}
                onChange={(e) => setEssCategory(e.target.value as EssentialCategory)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {ESSENTIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Details</label>
              <textarea
                rows={3}
                required
                value={essDetail}
                onChange={(e) => setEssDetail(e.target.value)}
                placeholder="Timings, rules, or helpful directions..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={essLocation}
                  onChange={(e) => setEssLocation(e.target.value)}
                  placeholder="UB Ground Floor"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact (Optional)</label>
                <input
                  type="text"
                  value={essContact}
                  onChange={(e) => setEssContact(e.target.value)}
                  placeholder="Ext. 1102"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddEssential(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEss}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {savingEss ? 'Submitting...' : 'Submit Info'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
