import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Calculator,
  Check,
  Clock,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { createSafeId, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AttendanceRecord, SlotType, TimetableSlot, WeekDay } from '../types/campus';

interface AttendanceTimetableViewProps {
  initialTab: 'attendance' | 'timetable';
  attendance: AttendanceRecord[];
  timetable: TimetableSlot[];
  onRefreshAcademics: () => Promise<void>;
}

const WEEK_DAYS: WeekDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_INDEX_MAP: Record<number, WeekDay> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  0: 'Mon',
};

export const AttendanceTimetableView: React.FC<AttendanceTimetableViewProps> = ({
  initialTab,
  attendance,
  timetable,
  onRefreshAcademics,
}) => {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'attendance' | 'timetable'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Attendance Modal State
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [attendedClasses, setAttendedClasses] = useState(18);
  const [totalClasses, setTotalClasses] = useState(22);
  const [targetPercentage, setTargetPercentage] = useState(75);
  const [savingAtt, setSavingAtt] = useState(false);

  // Interactive Calculator State
  const [calcAttended, setCalcAttended] = useState(24);
  const [calcTotal, setCalcTotal] = useState(30);
  const [calcGoal, setCalcGoal] = useState(75);

  // Timetable State
  const todayDay = DAY_INDEX_MAP[new Date().getDay()] || 'Mon';
  const [selectedDay, setSelectedDay] = useState<WeekDay>(todayDay);
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [slotDay, setSlotDay] = useState<WeekDay>(todayDay);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:50');
  const [slotSubject, setSlotSubject] = useState('');
  const [classroom, setClassroom] = useState('');
  const [faculty, setFaculty] = useState('');
  const [slotType, setSlotType] = useState<SlotType>('Lecture');
  const [savingSlot, setSavingSlot] = useState(false);

  const totalAttended = attendance.reduce((s, r) => s + r.attendedClasses, 0);
  const totalHeld = attendance.reduce((s, r) => s + r.totalClasses, 0);
  const totalMissed = Math.max(0, totalHeld - totalAttended);
  const overallPct = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 1000) / 10 : 0;

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingAtt(true);
    const id = createSafeId('att');
    const safeAttended = Math.max(0, Number(attendedClasses));
    const safeTotal = Math.max(safeAttended, Number(totalClasses));
    const safeGoal = Math.min(100, Math.max(50, Number(targetPercentage)));

    try {
      await setDoc(doc(db, 'attendance', id), {
        id,
        ownerId: profile.uid,
        subjectCode: subjectCode.trim().slice(0, 24),
        subjectName: subjectName.trim().slice(0, 80),
        attendedClasses: safeAttended,
        totalClasses: safeTotal,
        targetPercentage: safeGoal,
        updatedAt: serverTimestamp(),
      });
      setShowAddSubject(false);
      setSubjectCode('');
      setSubjectName('');
      await onRefreshAcademics();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attendance/${id}`);
    } finally {
      setSavingAtt(false);
    }
  };

  const adjustAttendance = async (rec: AttendanceRecord, present: boolean) => {
    try {
      await updateDoc(doc(db, 'attendance', rec.id), {
        attendedClasses: rec.attendedClasses + (present ? 1 : 0),
        totalClasses: rec.totalClasses + 1,
        updatedAt: serverTimestamp(),
      });
      await onRefreshAcademics();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `attendance/${rec.id}`);
    }
  };

  const deleteAttendance = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'attendance', id));
      await onRefreshAcademics();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `attendance/${id}`);
    }
  };

  // Attendance Calculator Math
  const goalFraction = calcGoal / 100;
  const calcCurrentPct = calcTotal > 0 ? Math.round((calcAttended / calcTotal) * 1000) / 10 : 0;
  let calcAdvice = '';
  if (calcTotal === 0) {
    calcAdvice = 'Enter your current classes held to calculate.';
  } else if (calcCurrentPct >= calcGoal) {
    const canMiss = Math.floor(calcAttended / goalFraction - calcTotal);
    calcAdvice =
      canMiss > 0
        ? `You can safely miss up to ${canMiss} upcoming ${canMiss === 1 ? 'class' : 'classes'} and still stay at or above ${calcGoal}%.`
        : `You are right on target (${calcCurrentPct}%). Attend the next class to build a buffer.`;
  } else {
    const mustAttend = Math.ceil((goalFraction * calcTotal - calcAttended) / (1 - goalFraction));
    calcAdvice =
      goalFraction >= 1
        ? '100% requires attending every class with zero misses.'
        : `Attend the next ${Math.max(1, mustAttend)} consecutive classes to reach ${calcGoal}%.`;
  }

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingSlot(true);
    const id = createSafeId('tt');
    try {
      await setDoc(doc(db, 'timetable', id), {
        id,
        ownerId: profile.uid,
        day: slotDay,
        startTime: startTime.trim().slice(0, 10),
        endTime: endTime.trim().slice(0, 10),
        subjectName: slotSubject.trim().slice(0, 80),
        classroom: classroom.trim().slice(0, 50),
        faculty: faculty.trim().slice(0, 80),
        slotType,
        updatedAt: serverTimestamp(),
      });
      setShowAddSlot(false);
      setSlotSubject('');
      setClassroom('');
      setFaculty('');
      setSelectedDay(slotDay);
      await onRefreshAcademics();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `timetable/${id}`);
    } finally {
      setSavingSlot(false);
    }
  };

  const deleteSlot = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'timetable', id));
      await onRefreshAcademics();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `timetable/${id}`);
    }
  };

  const now = new Date();
  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const upcomingToday = timetable
    .filter((s) => s.day === todayDay && s.startTime >= currentTimeStr && s.slotType !== 'Break')
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];

  const daySlots = timetable
    .filter((s) => s.day === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {tab === 'attendance' ? 'Attendance Tracker' : 'Weekly Timetable'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tab === 'attendance'
              ? 'Personal manual attendance dashboard and class goal calculator.'
              : 'Manage today’s lectures, labs, rooms, faculty, and break timings.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('attendance')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Attendance
            </button>
            <button
              type="button"
              onClick={() => setTab('timetable')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'timetable' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Timetable
            </button>
          </div>

          {tab === 'attendance' ? (
            <button
              type="button"
              onClick={() => setShowAddSubject(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Subject
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSlotDay(selectedDay);
                setShowAddSlot(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Class / Break
            </button>
          )}
        </div>
      </div>

      {tab === 'attendance' ? (
        <>
          <div className="rounded-2xl bg-blue-50/80 border border-blue-200/80 p-3.5 flex items-center gap-2.5 text-xs text-blue-900">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Manual Student Log:</strong> Enter and update your class counts manually. SRMAPEXA does not scrape or connect to the official SRM student ERP portal.
            </span>
          </div>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Overall Attendance</p>
              <p
                className={`mt-2 text-3xl font-extrabold font-mono-nums ${
                  overallPct >= 75 ? 'text-emerald-700' : 'text-orange-600'
                }`}
              >
                {totalHeld > 0 ? `${overallPct}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Target goal: 75% minimum</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Classes Attended</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 font-mono-nums">
                {totalAttended}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across {attendance.length} subjects</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Classes Missed</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 font-mono-nums">
                {totalMissed}
              </p>
              <p className="mt-1 text-xs text-slate-500">Out of {totalHeld} held</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-emerald-50/50 p-5">
              <p className="text-xs font-semibold text-emerald-800">Goal Status</p>
              <p className="mt-2 text-xl font-bold text-emerald-900">
                {totalHeld === 0
                  ? 'Add Subjects'
                  : overallPct >= 75
                    ? 'On Track'
                    : 'Needs Focus'}
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                {overallPct >= 75 ? 'Safe margin maintained' : 'Use calculator below'}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Subject-wise List */}
            <div className="lg:col-span-7 space-y-4">
              {attendance.length === 0 ? (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">No subjects added yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Add your current semester subjects to track attended and missed classes.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddSubject(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add First Subject
                  </button>
                </div>
              ) : (
                attendance.map((rec) => {
                  const pct =
                    rec.totalClasses > 0
                      ? Math.round((rec.attendedClasses / rec.totalClasses) * 1000) / 10
                      : 0;
                  const missed = Math.max(0, rec.totalClasses - rec.attendedClasses);
                  const meetsGoal = pct >= rec.targetPercentage;
                  return (
                    <div
                      key={rec.id}
                      className="rounded-3xl border border-slate-200/80 bg-white p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-500 font-mono-nums">
                            {rec.subjectCode}
                          </p>
                          <h3 className="text-base font-bold text-slate-900 truncate">
                            {rec.subjectName}
                          </h3>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`text-lg font-extrabold font-mono-nums ${
                              meetsGoal ? 'text-emerald-700' : 'text-orange-600'
                            }`}
                          >
                            {pct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteAttendance(rec.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            aria-label="Delete subject"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            meetsGoal ? 'bg-emerald-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-slate-600 font-mono-nums">
                          Attended {rec.attendedClasses} · Missed {missed} · Goal {rec.targetPercentage}%
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjustAttendance(rec, true)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Attended
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustAttendance(rec, false)}
                            className="inline-flex items-center gap-1 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 px-3 py-1.5 text-xs font-semibold"
                          >
                            <X className="w-3.5 h-3.5" />
                            Missed
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Interactive Attendance Calculator */}
            <aside className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-[#FAFBFF] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Attendance Calculator</h2>
                  <p className="text-xs text-slate-500">Plan safe skips or catch-up classes</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Attended
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={calcAttended}
                    onChange={(e) => setCalcAttended(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Total Held
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={calcTotal}
                    onChange={(e) => setCalcTotal(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Goal (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={99}
                    value={calcGoal}
                    onChange={(e) => setCalcGoal(Math.min(99, Math.max(50, Number(e.target.value))))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-nums text-slate-900"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                <p className="text-xs text-slate-500">Current Simulation</p>
                <p className="text-2xl font-extrabold text-slate-900 font-mono-nums mt-0.5">
                  {calcCurrentPct}%
                </p>
                <p className="mt-2 text-xs text-slate-700 leading-relaxed">{calcAdvice}</p>
              </div>
            </aside>
          </div>
        </>
      ) : (
        /* TIMETABLE VIEW */
        <div className="space-y-6">
          {/* Upcoming Class Reminder */}
          <div className="rounded-2xl bg-violet-50 border border-violet-200/80 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-violet-700">Upcoming Class Reminder ({todayDay})</p>
                <p className="text-sm font-bold text-slate-900">
                  {upcomingToday
                    ? `${upcomingToday.subjectName} · ${upcomingToday.startTime}–${upcomingToday.endTime} · Room ${upcomingToday.classroom}`
                    : `No more lectures remaining today (${todayDay}).`}
                </p>
              </div>
            </div>
          </div>

          {/* Day Selector Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {WEEK_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedDay === day
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {day} {day === todayDay ? '· Today' : ''}
              </button>
            ))}
          </div>

          {/* Day Schedule Grid */}
          {daySlots.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
              <Clock className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                No timetable entries for {selectedDay}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Add lectures, labs, and lunch/break timings for this day.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSlotDay(selectedDay);
                  setShowAddSlot(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add {selectedDay} Slot
              </button>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white divide-y divide-slate-100">
              {daySlots.map((slot) => (
                <div
                  key={slot.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    slot.slotType === 'Break' ? 'bg-orange-50/40' : ''
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="min-w-[110px] font-mono-nums text-xs font-bold text-blue-700">
                      {slot.startTime} – {slot.endTime}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{slot.subjectName}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {slot.slotType} · Room {slot.classroom}
                        {slot.faculty ? ` · ${slot.faculty}` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteSlot(slot.id)}
                    className="self-end sm:self-center p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    aria-label="Remove timetable slot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Subject Modal */}
      {showAddSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddSubject}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add Subject Attendance</h3>
              <button
                type="button"
                onClick={() => setShowAddSubject(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course Code</label>
                <input
                  type="text"
                  required
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="21CSC202J"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Goal (%)</label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={targetPercentage}
                  onChange={(e) => setTargetPercentage(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Operating Systems"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Attended</label>
                <input
                  type="number"
                  min={0}
                  value={attendedClasses}
                  onChange={(e) => setAttendedClasses(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Total Held</label>
                <input
                  type="number"
                  min={0}
                  value={totalClasses}
                  onChange={(e) => setTotalClasses(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddSubject(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAtt}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingAtt ? 'Saving...' : 'Save Subject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Timetable Slot Modal */}
      {showAddSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddSlot}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add Timetable Slot</h3>
              <button
                type="button"
                onClick={() => setShowAddSlot(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Day</label>
                <select
                  value={slotDay}
                  onChange={(e) => setSlotDay(e.target.value as WeekDay)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={slotType}
                  onChange={(e) => setSlotType(e.target.value as SlotType)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="Lecture">Lecture</option>
                  <option value="Lab">Lab</option>
                  <option value="Break">Break</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject or Break Name</label>
              <input
                type="text"
                required
                value={slotSubject}
                onChange={(e) => setSlotSubject(e.target.value)}
                placeholder="Computer Networks / Lunch Break"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Classroom / Spot</label>
                <input
                  type="text"
                  required
                  value={classroom}
                  onChange={(e) => setClassroom(e.target.value)}
                  placeholder="TP-402 / Java Canteen"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty (Optional)</label>
                <input
                  type="text"
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder="Dr. Meera S"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddSlot(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSlot}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {savingSlot ? 'Saving...' : 'Save Slot'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
