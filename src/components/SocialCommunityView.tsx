import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Flag,
  Heart,
  ImagePlus,
  MessageSquare,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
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
  CampusPost,
  DEPARTMENTS,
  FIELD_LIMITS,
  FriendRequest,
  PostCategory,
  PostComment,
  UserProfile,
  YEARS,
} from '../types/campus';
import { Avatar } from './Avatar';

interface SocialCommunityViewProps {
  initialTab: 'feed' | 'friends';
  globalSearch: string;
  posts: CampusPost[];
  allStudents: UserProfile[];
  friendRequests: FriendRequest[];
  onRefreshSocial: () => Promise<void>;
}

const POST_CATEGORIES: PostCategory[] = [
  'Campus Life',
  'Club Update',
  'Study Spot',
  'Question',
  'Achievement',
];

export const SocialCommunityView: React.FC<SocialCommunityViewProps> = ({
  initialTab,
  globalSearch,
  posts,
  allStudents,
  friendRequests,
  onRefreshSocial,
}) => {
  const { profile, updateMyProfile } = useAuth();
  const [tab, setTab] = useState<'feed' | 'friends'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Feed State
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState<PostCategory>('Campus Life');
  const [postImage, setPostImage] = useState('');
  const [feedFilter, setFeedFilter] = useState<PostCategory | 'All'>('All');
  const [posting, setPosting] = useState(false);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [commentDraft, setCommentDraft] = useState('');
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'user'; id: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Friends Filter State
  const [friendSubTab, setFriendSubTab] = useState<'discover' | 'requests' | 'friends'>('discover');
  const [searchTerm, setSearchTerm] = useState(globalSearch);
  const [deptFilter, setDeptFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('');
  const [interestFilter, setInterestFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  useEffect(() => {
    if (globalSearch) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  const blockedSet = useMemo(
    () => new Set(profile?.blockedUids || []),
    [profile?.blockedUids],
  );

  // Check which visible posts the current user liked
  useEffect(() => {
    if (!profile || posts.length === 0) return;
    let active = true;
    const loadLikes = async () => {
      const results: Record<string, boolean> = {};
      await Promise.all(
        posts.slice(0, 15).map(async (p) => {
          try {
            const snap = await getDocs(
              query(
                collection(db, 'posts', p.id, 'likes'),
                where('uid', '==', profile.uid),
                limit(1),
              ),
            );
            results[p.id] = !snap.empty;
          } catch {
            results[p.id] = false;
          }
        }),
      );
      if (active) setLikedPostIds(results);
    };
    loadLikes();
    return () => {
      active = false;
    };
  }, [posts, profile]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 900, 130000);
      setPostImage(compressed);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Unable to attach image.');
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !postContent.trim()) return;
    setPosting(true);
    setFeedbackMsg('');
    const postId = createSafeId('post');
    try {
      await setDoc(doc(db, 'posts', postId), {
        id: postId,
        authorId: profile.uid,
        authorName: profile.fullName,
        authorDepartment: profile.department,
        authorAvatar: profile.avatarUrl || '',
        content: postContent.trim().slice(0, FIELD_LIMITS.postContentMax),
        category: postCategory,
        imageUrl: postImage || '',
        likesCount: 0,
        commentsCount: 0,
        isHidden: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPostContent('');
      setPostImage('');
      await onRefreshSocial();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (post: CampusPost) => {
    if (!profile) return;
    const isLiked = !!likedPostIds[post.id];
    const batch = writeBatch(db);
    const likeRef = doc(db, 'posts', post.id, 'likes', profile.uid);
    const postRef = doc(db, 'posts', post.id);

    if (isLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        uid: profile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    setLikedPostIds((prev) => ({ ...prev, [post.id]: !isLiked }));
    try {
      await batch.commit();
      if (!isLiked && post.authorId !== profile.uid) {
        const notifId = createSafeId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: post.authorId,
          senderId: profile.uid,
          type: 'like_comment',
          title: 'New like on your post',
          body: `${profile.fullName} liked your ${post.category} update.`,
          isRead: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      await onRefreshSocial();
    } catch (error) {
      setLikedPostIds((prev) => ({ ...prev, [post.id]: isLiked }));
      handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${profile.uid}`);
    }
  };

  const loadComments = async (postId: string) => {
    try {
      const q = query(
        collection(db, 'posts', postId, 'comments'),
        orderBy('createdAt', 'asc'),
        limit(50),
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as PostComment);
      setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `posts/${postId}/comments`);
    }
  };

  const handleAddComment = async (post: CampusPost) => {
    if (!profile || !commentDraft.trim()) return;
    const commentId = createSafeId('cmt');
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
      id: commentId,
      postId: post.id,
      authorId: profile.uid,
      authorName: profile.fullName,
      authorAvatar: profile.avatarUrl || '',
      text: commentDraft.trim().slice(0, FIELD_LIMITS.commentMax),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setCommentDraft('');
      if (post.authorId !== profile.uid) {
        const notifId = createSafeId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: post.authorId,
          senderId: profile.uid,
          type: 'like_comment',
          title: 'New comment on your post',
          body: `${profile.fullName} commented: "${commentDraft.trim().slice(0, 60)}"`,
          isRead: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      await loadComments(post.id);
      await onRefreshSocial();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/comments/${commentId}`);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
      await onRefreshSocial();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !reportTarget || reportReason.trim().length < 4) return;
    const reportId = createSafeId('rep');
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: profile.uid,
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason.trim().slice(0, FIELD_LIMITS.reportReasonMax),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReportTarget(null);
      setReportReason('');
      setFeedbackMsg('Report submitted to campus moderators. Thank you for keeping SRMAPEXA safe.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  // Friend Relationship Helpers
  const incomingPending = friendRequests.filter(
    (fr) => fr.toUid === profile?.uid && fr.status === 'pending',
  );

  const acceptedFriendUids = useMemo(() => {
    const set = new Set<string>();
    friendRequests.forEach((fr) => {
      if (fr.status === 'accepted') {
        if (fr.fromUid === profile?.uid) set.add(fr.toUid);
        if (fr.toUid === profile?.uid) set.add(fr.fromUid);
      }
    });
    return set;
  }, [friendRequests, profile?.uid]);

  const getRelationWith = (otherUid: string): FriendRequest | undefined =>
    friendRequests.find(
      (fr) =>
        (fr.fromUid === profile?.uid && fr.toUid === otherUid) ||
        (fr.toUid === profile?.uid && fr.fromUid === otherUid),
    );

  const sendFriendRequest = async (target: UserProfile) => {
    if (!profile) return;
    const reqId = createSafeId('fr');
    try {
      await setDoc(doc(db, 'friendRequests', reqId), {
        id: reqId,
        fromUid: profile.uid,
        toUid: target.uid,
        fromName: profile.fullName,
        fromDepartment: profile.department,
        toName: target.fullName,
        status: 'pending',
        participants: [profile.uid, target.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const notifId = createSafeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId: target.uid,
        senderId: profile.uid,
        type: 'friend_request',
        title: 'New friend request',
        body: `${profile.fullName} (${profile.department}) sent you a friend request.`,
        isRead: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      await onRefreshSocial();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `friendRequests/${reqId}`);
    }
  };

  const respondFriendRequest = async (req: FriendRequest, status: 'accepted' | 'rejected') => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'friendRequests', req.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'accepted') {
        const notifId = createSafeId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: req.fromUid,
          senderId: profile.uid,
          type: 'friend_accepted',
          title: 'Friend request accepted',
          body: `${profile.fullName} accepted your friend request!`,
          isRead: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      await onRefreshSocial();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${req.id}`);
    }
  };

  const blockStudent = async (uid: string) => {
    if (!profile) return;
    const nextBlocked = Array.from(new Set([...(profile.blockedUids || []), uid]));
    await updateMyProfile({ blockedUids: nextBlocked });
    setFeedbackMsg('User blocked. Their posts and profile are now hidden from your feed.');
  };

  const filteredPosts = posts.filter((p) => {
    if (p.isHidden || blockedSet.has(p.authorId)) return false;
    if (feedFilter !== 'All' && p.category !== feedFilter) return false;
    if (globalSearch.trim()) {
      const q = globalSearch.toLowerCase();
      return (
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.authorDepartment.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredStudents = allStudents.filter((s) => {
    if (s.uid === profile?.uid || s.isBanned || blockedSet.has(s.uid)) return false;
    if (friendSubTab === 'friends' && !acceptedFriendUids.has(s.uid)) return false;
    if (deptFilter !== 'All' && s.department !== deptFilter) return false;
    if (yearFilter !== 'All' && s.year !== yearFilter) return false;
    if (sectionFilter.trim() && !s.section.toLowerCase().includes(sectionFilter.trim().toLowerCase())) {
      return false;
    }
    if (
      interestFilter.trim() &&
      !(s.interests || []).some((i) => i.toLowerCase().includes(interestFilter.trim().toLowerCase()))
    ) {
      return false;
    }
    if (
      subjectFilter.trim() &&
      !(s.helpSubjects || []).some((sub) =>
        sub.toLowerCase().includes(subjectFilter.trim().toLowerCase()),
      )
    ) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        (s.interests || []).some((i) => i.toLowerCase().includes(q)) ||
        (s.helpSubjects || []).some((sub) => sub.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Top Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {tab === 'feed' ? 'Campus Social Feed' : 'Find Campus Friends'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tab === 'feed'
              ? 'Share campus moments, club updates, and study spots with peers.'
              : 'Discover SRM students by department, year, section, interests, and study subjects.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'feed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Social Feed
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'friends' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Find Friends</span>
            {incomingPending.length > 0 && (
              <span className="font-mono-nums text-[11px] text-violet-700 font-bold">
                ({incomingPending.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="rounded-2xl bg-violet-50 border border-violet-200 px-4 py-3 text-xs font-medium text-violet-900 flex items-center justify-between gap-3">
          <span>{feedbackMsg}</span>
          <button type="button" onClick={() => setFeedbackMsg('')} aria-label="Dismiss notice">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {tab === 'feed' ? (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* Post Composer */}
            <form
              onSubmit={handleCreatePost}
              className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start gap-3">
                <Avatar name={profile?.fullName || 'Student'} src={profile?.avatarUrl} size="md" />
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.postContentMax}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="What's happening on campus today? Share an update, study spot, or question..."
                  className="w-full rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-violet-500 resize-none"
                />
              </div>

              {postImage && (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 max-h-64">
                  <img src={postImage} alt="Upload preview" className="w-full h-56 object-cover" />
                  <button
                    type="button"
                    onClick={() => setPostImage('')}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-xl bg-white/90 text-slate-700 hover:bg-white shadow-xs"
                    aria-label="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as PostCategory)}
                    aria-label="Post category"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    {POST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-blue-600" />
                    <span>Photo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={posting || !postContent.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{posting ? 'Posting...' : 'Post Update'}</span>
                </button>
              </div>
            </form>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', ...POST_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFeedFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    feedFilter === cat
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Feed Stream */}
            {filteredPosts.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-800">No posts match this view yet.</p>
                <p className="text-xs text-slate-500 mt-1">Share the first campus update above!</p>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredPosts.map((post) => {
                  const isLiked = !!likedPostIds[post.id];
                  const commentsOpen = openCommentsPostId === post.id;
                  const postComments = commentsByPost[post.id] || [];
                  return (
                    <article
                      key={post.id}
                      className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={post.authorName} src={post.authorAvatar} size="md" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{post.authorName}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {post.authorDepartment} · {post.category}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {post.authorId === profile?.uid ? (
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post.id)}
                              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              aria-label="Delete post"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  type: 'post',
                                  id: post.id,
                                  label: `post by ${post.authorName}`,
                                })
                              }
                              className="p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                              aria-label="Report post"
                            >
                              <Flag className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-4 text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>

                      {post.imageUrl && (
                        <div className="mt-4 rounded-2xl overflow-hidden border border-slate-100">
                          <img
                            src={post.imageUrl}
                            alt={`Campus post by ${post.authorName}`}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[380px] object-cover"
                          />
                        </div>
                      )}

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors font-mono-nums ${
                            isLiked
                              ? 'bg-rose-50 text-rose-600'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                          <span>{post.likesCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            if (commentsOpen) {
                              setOpenCommentsPostId(null);
                            } else {
                              setOpenCommentsPostId(post.id);
                              await loadComments(post.id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors font-mono-nums"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>{post.commentsCount}</span>
                        </button>
                      </div>

                      {commentsOpen && (
                        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                          {postComments.length === 0 ? (
                            <p className="text-xs text-slate-500">No comments yet. Say hello!</p>
                          ) : (
                            <div className="space-y-2.5">
                              {postComments.map((c) => (
                                <div key={c.id} className="flex items-start gap-2.5">
                                  <Avatar name={c.authorName} src={c.authorAvatar} size="sm" />
                                  <div className="rounded-2xl bg-slate-50 px-3.5 py-2 flex-1">
                                    <p className="text-xs font-bold text-slate-900">{c.authorName}</p>
                                    <p className="text-xs text-slate-700 mt-0.5">{c.text}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              maxLength={FIELD_LIMITS.commentMax}
                              value={commentDraft}
                              onChange={(e) => setCommentDraft(e.target.value)}
                              placeholder="Write a comment..."
                              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddComment(post)}
                              disabled={!commentDraft.trim()}
                              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                            >
                              Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Pending Requests & Campus Availability */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-3xl border border-slate-200/80 bg-[#F8FAFF] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Friend Requests</h2>
                <button
                  type="button"
                  onClick={() => {
                    setTab('friends');
                    setFriendSubTab('requests');
                  }}
                  className="text-xs font-semibold text-violet-700 hover:underline"
                >
                  View all
                </button>
              </div>
              {incomingPending.length === 0 ? (
                <p className="text-xs text-slate-500">No pending requests right now.</p>
              ) : (
                <div className="space-y-3">
                  {incomingPending.slice(0, 3).map((req) => (
                    <div key={req.id} className="rounded-2xl bg-white border border-slate-200/80 p-3">
                      <p className="text-xs font-bold text-slate-900">{req.fromName}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{req.fromDepartment}</p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req, 'accepted')}
                          className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req, 'rejected')}
                          className="flex-1 rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-2">Quick Find Friends</h2>
              <p className="text-xs text-slate-500 mb-3">
                Connect with students in {profile?.department} or find study partners.
              </p>
              <button
                type="button"
                onClick={() => setTab('friends')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 py-2.5 text-xs font-semibold transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Explore Student Directory
              </button>
            </div>
          </aside>
        </div>
      ) : (
        /* FIND FRIENDS TAB */
        <div className="space-y-6">
          {/* Sub-Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setFriendSubTab('discover')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${
                  friendSubTab === 'discover' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Discover Students
              </button>
              <button
                type="button"
                onClick={() => setFriendSubTab('requests')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${
                  friendSubTab === 'requests' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Requests ({incomingPending.length})
              </button>
              <button
                type="button"
                onClick={() => setFriendSubTab('friends')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${
                  friendSubTab === 'friends' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                My Friends ({acceptedFriendUids.size})
              </button>
            </div>
          </div>

          {friendSubTab === 'requests' ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {incomingPending.length === 0 ? (
                <div className="sm:col-span-2 lg:col-span-3 rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-700">No pending friend requests</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Browse the student directory to connect with classmates.
                  </p>
                </div>
              ) : (
                incomingPending.map((req) => (
                  <div key={req.id} className="rounded-2xl border border-slate-200/80 bg-white p-5">
                    <p className="text-base font-bold text-slate-900">{req.fromName}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{req.fromDepartment}</p>
                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => respondFriendRequest(req, 'accepted')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => respondFriendRequest(req, 'rejected')}
                        className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              {/* Multi-Attribute Discovery Filters */}
              <div className="rounded-3xl border border-slate-200/80 bg-[#FAFBFF] p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  aria-label="Filter by department"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="All">All Departments</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  aria-label="Filter by year"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="All">All Years</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  placeholder="Section (e.g. A1)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <input
                  type="text"
                  value={interestFilter}
                  onChange={(e) => setInterestFilter(e.target.value)}
                  placeholder="Interest (e.g. Robotics)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <input
                  type="text"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  placeholder="Good at subject (e.g. DSA)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              {filteredStudents.length === 0 ? (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">No students match these filters yet.</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Try clearing one of the filters or invite your classmates to join SRMAPEXA.
                  </p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredStudents.map((student) => {
                    const relation = getRelationWith(student.uid);
                    const isFriend = relation?.status === 'accepted';
                    const isPending = relation?.status === 'pending';

                    return (
                      <div
                        key={student.uid}
                        className="rounded-3xl border border-slate-200/80 bg-white p-5 flex flex-col justify-between hover:border-violet-200 transition-colors"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar name={student.fullName} src={student.avatarUrl} size="lg" />
                              <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-900 truncate">
                                  {student.fullName}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5 truncate">
                                  {student.privacy?.showDepartment ? student.department : 'SRM Student'} ·{' '}
                                  {student.year} · Sec {student.section}
                                </p>
                              </div>
                            </div>
                          </div>

                          {student.bio && (
                            <p className="mt-3 text-xs text-slate-600 leading-relaxed line-clamp-2">
                              {student.bio}
                            </p>
                          )}

                          <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                            {student.interests && student.interests.length > 0 && (
                              <p className="truncate">
                                <span className="font-semibold text-slate-800">Interests:</span>{' '}
                                {student.interests.join(', ')}
                              </p>
                            )}
                            {student.helpSubjects && student.helpSubjects.length > 0 && (
                              <p className="truncate">
                                <span className="font-semibold text-emerald-700">Can help with:</span>{' '}
                                {student.helpSubjects.join(', ')}
                              </p>
                            )}
                            {student.privacy?.showAvailability && (
                              <p className="text-blue-700 font-medium">
                                Status:{' '}
                                {student.availabilityStatus === 'studying'
                                  ? 'Studying'
                                  : student.availabilityStatus === 'in-class'
                                    ? 'In class'
                                    : student.availabilityStatus === 'offline'
                                      ? 'Offline'
                                      : 'Available on campus'}
                                {student.privacy.shareClassroom && student.currentClassroom
                                  ? ` · ${student.currentClassroom}`
                                  : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          {isFriend ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                              <UserCheck className="w-4 h-4" />
                              Friends
                            </span>
                          ) : isPending ? (
                            <span className="text-xs font-semibold text-amber-700">
                              {relation?.fromUid === profile?.uid ? 'Request Sent' : 'Pending Approval'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => sendFriendRequest(student)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              Add Friend
                            </button>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => blockStudent(student.uid)}
                              title="Block user"
                              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  type: 'user',
                                  id: student.uid,
                                  label: student.fullName,
                                })
                              }
                              title="Report user"
                              className="p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Report {reportTarget.label}</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              required
              minLength={4}
              maxLength={FIELD_LIMITS.reportReasonMax}
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why this content or user violates campus community guidelines..."
              className="w-full rounded-2xl border border-slate-200 p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
