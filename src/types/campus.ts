export type AvailabilityStatus = 'available' | 'studying' | 'in-class' | 'offline';

export type ProfileVisibility = 'campus' | 'friends';

export interface UserPrivacySettings {
  showDepartment: boolean;
  showBirthday: boolean;
  showAvailability: boolean;
  shareClassroom: boolean;
  profileVisibility: ProfileVisibility;
}

export interface NotificationPreferences {
  friendRequests: boolean;
  events: boolean;
  birthdays: boolean;
  academics: boolean;
  commentsLikes: boolean;
  timetable: boolean;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  department: string;
  year: string;
  section: string;
  avatarUrl?: string;
  bio?: string;
  interests?: string[];
  skills?: string[];
  helpSubjects?: string[];
  birthday?: string; // MM-DD
  availabilityStatus: AvailabilityStatus;
  currentClassroom?: string;
  privacy: UserPrivacySettings;
  blockedUids?: string[];
  isBanned: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  notificationPrefs: NotificationPreferences;
  savedResourceIds: string[];
  registeredEventIds: string[];
  updatedAt: unknown;
}

export interface CampusSettings {
  campusName: string;
  permittedEmailDomain: string;
  enforceEmailDomain: boolean;
  updatedAt: unknown;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  toUid: string;
  fromName: string;
  fromDepartment: string;
  toName: string;
  status: 'pending' | 'accepted' | 'rejected';
  participants: [string, string];
  createdAt: unknown;
  updatedAt: unknown;
}

export type PostCategory = 'Campus Life' | 'Club Update' | 'Study Spot' | 'Question' | 'Achievement';

export interface CampusPost {
  id: string;
  authorId: string;
  authorName: string;
  authorDepartment: string;
  authorAvatar?: string;
  content: string;
  category: PostCategory;
  imageUrl?: string;
  likesCount: number;
  commentsCount: number;
  isHidden: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: unknown;
}

export type ResourceType = 'Notes' | 'PPT' | 'Question Paper' | 'Lab Manual';
export type VerificationStatus = 'verified' | 'student_shared' | 'flagged';

export interface AcademicResource {
  id: string;
  uploaderId: string;
  uploaderName: string;
  title: string;
  subject: string;
  department: string;
  semester: string;
  resourceType: ResourceType;
  description?: string;
  fileName: string;
  fileUrl: string;
  fileSizeLabel: string;
  verificationStatus: VerificationStatus;
  downloadsCount: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  subjectCode: string;
  subjectName: string;
  attendedClasses: number;
  totalClasses: number;
  targetPercentage: number;
  updatedAt: unknown;
}

export type WeekDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
export type SlotType = 'Lecture' | 'Lab' | 'Break';

export interface TimetableSlot {
  id: string;
  ownerId: string;
  day: WeekDay;
  startTime: string;
  endTime: string;
  subjectName: string;
  classroom: string;
  faculty?: string;
  slotType: SlotType;
  updatedAt: unknown;
}

export type EventCategory =
  | 'College Fest'
  | 'Technical'
  | 'Cultural'
  | 'Workshop'
  | 'Flash Mob'
  | 'Club Activity'
  | 'Birthday';

export interface CampusEvent {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  category: EventCategory;
  dateStr: string;
  timeStr: string;
  location: string;
  organizer: string;
  description?: string;
  bannerUrl?: string;
  registrationsCount: number;
  isOfficial: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export type EssentialCategory =
  | 'Hostel'
  | 'Facility'
  | 'Important Contact'
  | 'Emergency'
  | 'Help Resource'
  | 'Building Directory';

export interface CampusEssential {
  id: string;
  creatorId: string;
  title: string;
  category: EssentialCategory;
  detail: string;
  location?: string;
  contactInfo?: string;
  sourceType: 'verified_college' | 'student_submitted';
  createdAt: unknown;
  updatedAt: unknown;
}

export type NotificationType =
  | 'friend_request'
  | 'friend_accepted'
  | 'event'
  | 'birthday'
  | 'academic'
  | 'like_comment'
  | 'timetable'
  | 'announcement';

export interface NotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: unknown;
}

export interface ContentReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'resource' | 'user';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface PlatformAnnouncement {
  id: string;
  adminId: string;
  title: string;
  message: string;
  active: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export type AppRoute =
  | 'home'
  | 'social'
  | 'friends'
  | 'academics'
  | 'attendance'
  | 'timetable'
  | 'events'
  | 'essentials'
  | 'notifications'
  | 'profile'
  | 'admin';

export const DEPARTMENTS = [
  'Computer Science (CSE)',
  'Artificial Intelligence & ML',
  'Electronics & Comm. (ECE)',
  'Electrical & Electronics (EEE)',
  'Mechanical Engineering',
  'Biotechnology',
  'Aerospace Engineering',
  'Civil Engineering',
  'BBA / MBA',
  'Science & Humanities',
] as const;

export const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'PG / Masters'] as const;

export const SEMESTERS = [
  'Sem 1',
  'Sem 2',
  'Sem 3',
  'Sem 4',
  'Sem 5',
  'Sem 6',
  'Sem 7',
  'Sem 8',
] as const;

export const FIELD_LIMITS = {
  fullNameMax: 80,
  departmentMax: 60,
  sectionMax: 12,
  bioMax: 280,
  classroomMax: 60,
  postContentMax: 1500,
  commentMax: 500,
  resourceTitleMax: 140,
  resourceDescMax: 600,
  eventTitleMax: 120,
  eventDescMax: 1000,
  essentialDetailMax: 600,
  reportReasonMax: 400,
  announcementMsgMax: 500,
  maxTagArray: 10,
} as const;

export const CAMPUS_IMAGES = {
  heroBanner: '/src/assets/images/campus_hero_banner_1796721062890.jpg',
  techFest: '/src/assets/images/event_tech_fest_1796721062964.jpg',
  culturalNight: '/src/assets/images/event_cultural_night_1796721062873.jpg',
  libraryHub: '/src/assets/images/campus_library_hub_1796721063153.jpg',
  sampleAvatar: '/src/assets/images/student_avatar_sample_1796721061519.jpg',
} as const;
