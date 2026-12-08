/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  AcademicResource,
  AppRoute,
  AttendanceRecord,
  CampusEssential,
  CampusEvent,
  CampusPost,
  FriendRequest,
  NotificationItem,
  PlatformAnnouncement,
  TimetableSlot,
  UserProfile,
} from './types/campus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { HomeView } from './components/HomeView';
import { SocialCommunityView } from './components/SocialCommunityView';
import { AcademicHubView } from './components/AcademicHubView';
import { AttendanceTimetableView } from './components/AttendanceTimetableView';
import { EventsEssentialsView } from './components/EventsEssentialsView';
import { ProfileNotificationsView } from './components/ProfileNotificationsView';
import { AdminPanelView } from './components/AdminPanelView';

const CampusAppShell: React.FC = () => {
  const { firebaseUser, profile, authReady, profileLoading, isAdmin, needsOnboarding, logout } =
    useAuth();

  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [globalSearch, setGlobalSearch] = useState('');

  // Campus Data States
  const [posts, setPosts] = useState<CampusPost[]>([]);
  const [allStudents, setAllStudents] = useState<UserProfile[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [resources, setResources] = useState<AcademicResource[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [essentials, setEssentials] = useState<CampusEssential[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);

  const isVerifiedAuthenticated = Boolean(
    authReady && firebaseUser && firebaseUser.emailVerified && profile && !needsOnboarding,
  );

  const loadSocialAndStudents = useCallback(async () => {
    if (!isVerifiedAuthenticated || !firebaseUser) return;
    try {
      const [postsSnap, usersSnap, frSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'posts'),
            where('isHidden', '==', false),
            orderBy('createdAt', 'desc'),
            limit(30),
          ),
        ),
        getDocs(
          query(collection(db, 'users'), where('isBanned', '==', false), limit(50)),
        ),
        getDocs(
          query(
            collection(db, 'friendRequests'),
            where('participants', 'array-contains', firebaseUser.uid),
            limit(50),
          ),
        ),
      ]);
      setPosts(postsSnap.docs.map((d) => d.data() as CampusPost));
      setAllStudents(usersSnap.docs.map((d) => d.data() as UserProfile));
      setFriendRequests(frSnap.docs.map((d) => d.data() as FriendRequest));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'social_bundle');
    }
  }, [firebaseUser, isVerifiedAuthenticated]);

  const loadResources = useCallback(async () => {
    if (!isVerifiedAuthenticated) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'resources'), orderBy('createdAt', 'desc'), limit(40)),
      );
      setResources(snap.docs.map((d) => d.data() as AcademicResource));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'resources');
    }
  }, [isVerifiedAuthenticated]);

  const loadAcademics = useCallback(async () => {
    if (!isVerifiedAuthenticated || !firebaseUser) return;
    try {
      const [attSnap, ttSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'attendance'),
            where('ownerId', '==', firebaseUser.uid),
            limit(30),
          ),
        ),
        getDocs(
          query(
            collection(db, 'timetable'),
            where('ownerId', '==', firebaseUser.uid),
            limit(50),
          ),
        ),
      ]);
      setAttendance(attSnap.docs.map((d) => d.data() as AttendanceRecord));
      setTimetable(ttSnap.docs.map((d) => d.data() as TimetableSlot));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attendance_timetable');
    }
  }, [firebaseUser, isVerifiedAuthenticated]);

  const loadCampusEventsAndEssentials = useCallback(async () => {
    if (!isVerifiedAuthenticated) return;
    try {
      const [evSnap, essSnap, annSnap] = await Promise.all([
        getDocs(query(collection(db, 'events'), orderBy('createdAt', 'desc'), limit(30))),
        getDocs(query(collection(db, 'essentials'), orderBy('createdAt', 'desc'), limit(40))),
        getDocs(
          query(
            collection(db, 'announcements'),
            where('active', '==', true),
            limit(10),
          ),
        ),
      ]);
      setEvents(evSnap.docs.map((d) => d.data() as CampusEvent));
      setEssentials(essSnap.docs.map((d) => d.data() as CampusEssential));
      setAnnouncements(annSnap.docs.map((d) => d.data() as PlatformAnnouncement));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'events_essentials');
    }
  }, [isVerifiedAuthenticated]);

  const loadNotifications = useCallback(async () => {
    if (!isVerifiedAuthenticated || !firebaseUser) return;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          where('recipientId', '==', firebaseUser.uid),
          orderBy('createdAt', 'desc'),
          limit(40),
        ),
      );
      setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  }, [firebaseUser, isVerifiedAuthenticated]);

  const loadAll = useCallback(async () => {
    await Promise.all([
      loadSocialAndStudents(),
      loadResources(),
      loadAcademics(),
      loadCampusEventsAndEssentials(),
      loadNotifications(),
    ]);
  }, [
    loadSocialAndStudents,
    loadResources,
    loadAcademics,
    loadCampusEventsAndEssentials,
    loadNotifications,
  ]);

  useEffect(() => {
    if (!isVerifiedAuthenticated) return;
    loadAll();
  }, [isVerifiedAuthenticated, loadAll]);

  // Live listener strictly for notifications inbox (bounded to 30)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!isVerifiedAuthenticated || !uid) return;
    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const unsubscribe = onSnapshot(
      notifQuery,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      },
    );
    return unsubscribe;
  }, [firebaseUser?.uid, isVerifiedAuthenticated]);

  const friendsList = useMemo(() => {
    const friendUids = new Set<string>();
    friendRequests.forEach((fr) => {
      if (fr.status === 'accepted') {
        if (fr.fromUid === profile?.uid) friendUids.add(fr.toUid);
        if (fr.toUid === profile?.uid) friendUids.add(fr.fromUid);
      }
    });
    return allStudents.filter((s) => friendUids.has(s.uid));
  }, [allStudents, friendRequests, profile?.uid]);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-600 text-white font-display font-extrabold text-xl flex items-center justify-center mx-auto">
            A
          </div>
          <p className="text-sm font-semibold text-slate-600">Loading SRMAPEXA...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified || needsOnboarding || !profile) {
    return <AuthScreen />;
  }

  if (profile.isBanned) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">Account Suspended</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your SRMAPEXA access has been suspended by campus moderators.
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Layout
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      globalSearch={globalSearch}
      onSearchChange={setGlobalSearch}
      unreadNotifications={unreadCount}
    >
      {activeRoute === 'home' && (
        <HomeView
          onNavigate={setActiveRoute}
          announcements={announcements}
          posts={posts}
          friends={friendsList}
          allStudents={allStudents}
          events={events}
          attendance={attendance}
          timetable={timetable}
        />
      )}

      {(activeRoute === 'social' || activeRoute === 'friends') && (
        <SocialCommunityView
          initialTab={activeRoute === 'friends' ? 'friends' : 'feed'}
          globalSearch={globalSearch}
          posts={posts}
          allStudents={allStudents}
          friendRequests={friendRequests}
          onRefreshSocial={loadSocialAndStudents}
        />
      )}

      {activeRoute === 'academics' && (
        <AcademicHubView
          resources={resources}
          globalSearch={globalSearch}
          onRefreshResources={loadResources}
        />
      )}

      {(activeRoute === 'attendance' || activeRoute === 'timetable') && (
        <AttendanceTimetableView
          initialTab={activeRoute}
          attendance={attendance}
          timetable={timetable}
          onRefreshAcademics={loadAcademics}
        />
      )}

      {(activeRoute === 'events' || activeRoute === 'essentials') && (
        <EventsEssentialsView
          initialTab={activeRoute}
          events={events}
          essentials={essentials}
          globalSearch={globalSearch}
          onRefreshCampus={loadCampusEventsAndEssentials}
        />
      )}

      {(activeRoute === 'profile' || activeRoute === 'notifications') && (
        <ProfileNotificationsView
          initialTab={activeRoute}
          posts={posts}
          resources={resources}
          friendsCount={friendsList.length}
          notifications={notifications}
          onRefreshNotifications={loadNotifications}
        />
      )}

      {activeRoute === 'admin' && isAdmin && (
        <AdminPanelView
          posts={posts}
          resources={resources}
          events={events}
          essentials={essentials}
          announcements={announcements}
          onRefreshAll={loadAll}
        />
      )}
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CampusAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
