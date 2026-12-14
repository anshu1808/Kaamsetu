import { JobCategory, LanguageCode, RatingTag, ReportReason, ScheduleType, WageType } from './types';

export const LANGUAGES: {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  speechLang: string;
}[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLang: 'hi-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', speechLang: 'mr-IN' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', speechLang: 'bn-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLang: 'ta-IN' },
];

export interface TranslationDict {
  brand: string;
  navFindWork: string;
  navHireHelpers: string;
  navHowItWorks: string;
  navSafety: string;
  navWorkBoard: string;
  navPostWork: string;
  navMyActivity: string;
  navMessages: string;
  signIn: string;
  signOut: string;
  heroTitle: string;
  heroSubtitle: string;
  iNeedWorkBtn: string;
  iOfferWorkBtn: string;
  roleWorkerLabel: string;
  roleWorkerDesc: string;
  roleShopperLabel: string;
  roleShopperDesc: string;
  howItWorksTitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  safetyTitle: string;
  safetyPoints: string[];
  samplePreviewNote: string;
  signInToConnect: string;
  searchPlaceholder: string;
  allDates: string;
  allRates: string;
  allCategories: string;
  callShopper: string;
  chatNow: string;
  applyNow: string;
  appliedBadge: string;
  acceptedBadge: string;
  declinedBadge: string;
  workersNeededLabel: string;
  shiftLabel: string;
  dateLabel: string;
  shopLabel: string;
  phoneHiddenNote: string;
  postJobTitle: string;
  postJobSubtitle: string;
  jobTitleField: string;
  jobTitlePlaceholder: string;
  shopNameField: string;
  shopNamePlaceholder: string;
  categoryField: string;
  wageAmountField: string;
  wageTypeField: string;
  scheduleField: string;
  specificDateField: string;
  shiftHoursField: string;
  shiftHoursPlaceholder: string;
  cityField: string;
  cityPlaceholder: string;
  areaField: string;
  areaPlaceholder: string;
  workersCountField: string;
  descriptionField: string;
  descriptionPlaceholder: string;
  showPhoneToggle: string;
  contactPhoneField: string;
  publishJobBtn: string;
  publishing: string;
  myPostedJobs: string;
  myApplications: string;
  incomingApplicants: string;
  acceptBtn: string;
  declineBtn: string;
  markFilledBtn: string;
  markOpenBtn: string;
  closeJobBtn: string;
  deleteJobBtn: string;
  noJobsFound: string;
  noJobsSub: string;
  noChatsYet: string;
  noChatsSub: string;
  typeMessage: string;
  sendBtn: string;
  selectChatPrompt: string;
  profileTitle: string;
  switchRoleBtn: string;
  saveProfileBtn: string;
  yourName: string;
  yourPhone: string;
  preferredLang: string;
  skillsLabel: string;
  skillsPlaceholder: string;
  preferredCategoryLabel: string;
  authModalTitle: string;
  authModalSub: string;
  continueWithGoogle: string;
  phoneTab: string;
  emailTab: string;
  googleTab: string;
  sendOtp: string;
  verifyOtp: string;
  enterOtp: string;
  emailAddress: string;
  password: string;
  signInEmailBtn: string;
  createAccountBtn: string;
  verifiedSecurityNote: string;
  applyModalTitle: string;
  optionalPhoneShare: string;
  shortNoteForShopper: string;
  submitApplication: string;
  cancel: string;
  statusOpen: string;
  statusFilled: string;
  statusClosed: string;
  // Phase 1 AI features
  aiQuickFillTitle: string;
  aiQuickFillSub: string;
  aiQuickFillPlaceholder: string;
  aiFillFormBtn: string;
  aiFillingBtn: string;
  aiSpeakBtn: string;
  aiStopSpeakBtn: string;
  aiSpeechUnsupported: string;
  aiCheckWageBtn: string;
  aiCheckingWageBtn: string;
  aiWageLowBadge: string;
  aiWageFairBadge: string;
  aiWageHighBadge: string;
  aiTranslateBtn: string;
  aiTranslatingBtn: string;
  aiShowOriginalBtn: string;
  aiAutoTranslateToggle: string;
  aiProfileAssistTitle: string;
  aiProfileAssistPlaceholder: string;
  aiExtractProfileBtn: string;
  staySafeTitle: string;
  staySafeBullet1: string;
  staySafeBullet2: string;
  staySafeBullet3: string;
  staySafeBullet4: string;
  aiManualFallbackNote: string;
  // Step 1 Location features
  workLocationTitle: string;
  workLocationSub: string;
  useMyLocationBtn: string;
  locatingBtn: string;
  searchAddressPlaceholder: string;
  findOnMapBtn: string;
  dragPinHint: string;
  locationRequiredErr: string;
  nearMeTitle: string;
  useLiveLocationBtn: string;
  showAllJobsBtn: string;
  radiusKm: string;
  listViewBtn: string;
  mapViewBtn: string;
  kmAway: string;
  getDirectionsBtn: string;
  locationNotSet: string;
  manualAreaFallback: string;
  setAreaBtn: string;
  gpsDeniedMsg: string;
  gpsUnavailableMsg: string;
  noWorkWithinRadius: string;
  widenRadiusBtn: string;
  // Step 1 Public Browsing & Gated Actions
  signedOutBannerTitle: string;
  signedOutBannerSub: string;
  createFreeAccountBtn: string;
  signInReasonApply: string;
  signInReasonChat: string;
  signInReasonCall: string;
  signInReasonSave: string;
  signInReasonPost: string;
  signInReasonActivity: string;
  signInReasonMessages: string;
  signInToSeePhone: string;
  viewPhoneBtn: string;
  saveJobBtn: string;
  savedJobBtn: string;
  viewDetailsBtn: string;
  closeBtn: string;
  // Step 2 Minimal-Friction Posting & Anti-Spam
  verifyPhoneToPublish: string;
  draftSavedNote: string;
  clearDraftBtn: string;
  signInForAiBtn: string;
  publishedSuccessTitle: string;
  publishedSuccessSub: string;
  viewMyPostsBtn: string;
  backToWorkBoardBtn: string;
  postAnotherJobBtn: string;
  dailyJobLimitReached: string;
  dailyLimitCounter: string;
  // Google Sign-In, First-time vs Returning, Cancel & Close Recruitment
  firstTimeRegTitle: string;
  firstTimeRegSub: string;
  returningWelcomeTitle: string;
  firstTimeWelcomeTitle: string;
  signedInDashboardSub: string;
  completePhoneRequiredErr: string;
  cancelRegistrationBtn: string;
  editProfilePhoneBtn: string;
  closeRecruitmentBtn: string;
  reopenRecruitmentBtn: string;
  closePermanentlyBtn: string;
  recruitmentClosedBadge: string;
  multiPayFilterHint: string;
  // Guided Voice & Form Auto-Assistant + Audio + Testing Data + Saved Filter
  assistantTitle: string;
  assistantSub: string;
  openVoiceAssistantBtn: string;
  assistantSpeakHint: string;
  assistantApplyFormBtn: string;
  assistantListeningLabel: string;
  assistantProcessingLabel: string;
  assistantReadAloudOn: string;
  assistantReadAloudOff: string;
  assistantMissingFields: string;
  assistantCompleteMsg: string;
  assistantSample1: string;
  assistantSample2: string;
  assistantSampleProfile1: string;
  listenJobBtn: string;
  listeningAudioBtn: string;
  micBlockedTestingHint: string;
  savedOnlyFilterBtn: string;
  sampleDataBannerBtn: string;
  sampleDataActiveNote: string;
  sampleBadge: string;
  seedRealTestJobsBtn: string;
  quickPickCityLabel: string;
  // Enhanced inputs, dropdowns, multi-day & role isolation
  subCategoryField: string;
  shiftPresetField: string;
  customOptionLabel: string;
  numberOfDaysField: string;
  endDateField: string;
  daysCountSuffix: string;
  totalMultiDayBudget: string;
  pincodeField: string;
  pincodePlaceholder: string;
  cityDropdownLabel: string;
  localityDropdownLabel: string;
  selectCityOption: string;
  selectLocalityOption: string;
  recentUsedLabel: string;
  useLastShopBtn: string;
  placeSuggestionsHint: string;
  applyFairWageBtn: string;
  recenterGpsBtn: string;
  workerModeBadge: string;
  shopperModeBadge: string;
  switchToWorkerBtn: string;
  switchToShopperBtn: string;
  withinRadiusLabel: string;
  allDistancesOption: string;
  addToGoogleCalendarBtn: string;
  payBasisFilterLabel: string;
  workTypeFilterLabel: string;
  whenFilterLabel: string;
  selectLocalityFromPin: string;
  pinAreaOnMapBtn: string;
  locationStrictNote: string;
  setLocationToSeeWorkTitle: string;
  changeAreaBtn: string;
  withdrawBtn: string;
  withdrawnBadge: string;
  cancelJobBtn: string;
  statusCancelled: string;
  cancelReasonField: string;
  cancelReasonPlaceholder: string;
  confirmWithdrawTitle: string;
  confirmWithdrawBtn: string;
  keepApplicationBtn: string;
  confirmCancelJobTitle: string;
  confirmCancelJobBtn: string;
  keepJobBtn: string;
  cancelledByWorkerLabel: string;
  cancelledByEmployerLabel: string;
  cancelledByEmployerBadge: string;
  findSimilarNearbyBtn: string;
  systemMsgEmployerCancelled: string;
  systemMsgWorkerWithdrew: string;
  chatDisabledCancelled: string;
  chatDisabledDeclined: string;
  jobNotOpenForDecision: string;
  partialCancelRetryMsg: string;
  retryCancelBtn: string;
  micBrowserFallbackHint: string;
  assistantLiveSyncedNote: string;
  assistantCancelEraseBtn: string;
  archiveJobBtn: string;
  archivedJobsBtn: string;
  archivedJobsTitle: string;
  archivedJobsEmpty: string;
  restoreJobBtn: string;
  jobArchivedToast: string;
  undoBtn: string;
  clearArchiveBtn: string;
  liveLocationRequiredBoardTitle: string;
  liveLocationRequiredBoardSub: string;
  gpsDeniedStrictMsg: string;
  gpsUnavailableStrictMsg: string;
  retryLiveLocationBtn: string;
  liveLocationActiveBadge: string;
  postingRangeLabel: string;
  liveLocationPostRequiredErr: string;
  postLocationOutOfRangeErr: string;
  verifiedLiveCityBadge: string;
  withinMaxKmHint: string;
  offlineBannerText: string;
  offlineLastViewedTitle: string;
  offlineLastViewedSub: string;
  offlineNoCachedJobs: string;
  installAppBtn: string;
  installIosTitle: string;
  installIosSteps: string;
  updateAvailableMsg: string;
  refreshNowBtn: string;
  dismissBtn: string;
  setYourAreaTitle: string;
  setYourAreaSub: string;
  searchAreaInputPlaceholder: string;
  manualAreaActiveBadge: string;
  useAnotherAreaBtn: string;
  showJobsWithoutLocationToggle: string;
  showJobsWithoutLocationHint: string;
  approximateLocationBanner: string;
  approximateLocationSub: string;
  confirmMapPinBtn: string;
  locationConfirmedBadge: string;
  approximateBadge: string;
  confirmApproximatePinErr: string;
  areaNotFoundErr: string;
  pasteMapsLinkLabel: string;
  pasteMapsLinkPlaceholder: string;
  resolveMapsLinkBtn: string;
  resolvingMapsLinkBtn: string;
  mapsLinkHint: string;
  mapsLinkNoCoordsErr: string;
  mapsLinkResolvedNote: string;
  openInGoogleMapsBtn: string;
  searchOnGoogleBtn: string;
  mapTypeStreet: string;
  mapTypeSatellite: string;
  // Phase 3: Trust & Safety, DPDP Privacy/Terms, Report/Block, Ratings
  neverPayBannerTitle: string;
  neverPayBannerSub: string;
  safetyRulesBtn: string;
  reportBtn: string;
  blockBtn: string;
  reportAndBlockTitle: string;
  reportJobTitle: string;
  reportUserTitle: string;
  reportReasonLabel: string;
  reportDetailsLabel: string;
  reportDetailsPlaceholder: string;
  alsoBlockUserToggle: string;
  alsoHideJobToggle: string;
  submitReportBtn: string;
  blockOnlyBtn: string;
  reportSubmittedMsg: string;
  alreadyReportedMsg: string;
  blockedSuccessMsg: string;
  blockedListTitle: string;
  blockedListEmpty: string;
  unblockBtn: string;
  unhideJobBtn: string;
  signInReasonReport: string;
  confirmBlockUserBtn: string;
  privacyPolicyLink: string;
  termsOfUseLink: string;
  dpdpConsentCheckbox: string;
  dpdpConsentRequiredErr: string;
  dpdpConsentedStatus: string;
  legalPrivacyTitle: string;
  legalTermsTitle: string;
  legalPrivacySections: { heading: string; body: string }[];
  legalTermsSections: { heading: string; body: string }[];
  grievanceNote: string;
  requestDeletionBtn: string;
  requestDeletionTitle: string;
  requestDeletionConfirmSub: string;
  deletionReasonLabel: string;
  deletionReasonPlaceholder: string;
  confirmDeletionBtn: string;
  deletionRequestedBadge: string;
  deletionRequestedDesc: string;
  deletionSignOutBtn: string;
  markWorkCompletedBtn: string;
  rateShopkeeperBtn: string;
  rateWorkerBtn: string;
  ratingModalTitle: string;
  ratingStarsLabel: string;
  ratingQuickTagsLabel: string;
  ratingCommentLabel: string;
  ratingCommentPlaceholder: string;
  submitRatingBtn: string;
  ratingStarsRequiredErr: string;
  ratingSubmittedBadge: string;
  myRatingsTitle: string;
  noRatingsYet: string;
  ratingCountLabel: string;
  newEmployerLabel: string;
  statusHidden: string;
  ratingAfterWorkDateNote: string;
  reportAutoHiddenMsg: string;
  deletionCompletedBadge: string;
  ownerReviewBtn: string;
  ownerReviewTitle: string;
  ownerReviewSub: string;
  ownerReportsTab: string;
  ownerDeletionsTab: string;
  ownerNoReportedItems: string;
  ownerHiddenBadge: string;
  ownerDismissUnhideBtn: string;
  ownerKeepHiddenBtn: string;
  ownerRestoredSuccessMsg: string;
  ownerKeptHiddenSuccessMsg: string;
  ownerAuthDeleteNote: string;
  ownerNoDeletionRequests: string;
  ownerProcessDeletionBtn: string;
  ownerDeletionProcessedMsg: string;
  ratingTags: Record<RatingTag, string>;
  reportReasons: Record<ReportReason, string>;
  schedules: Record<ScheduleType, string>;
  wageTypes: Record<WageType, string>;
  categories: Record<JobCategory, string>;
}

const en: TranslationDict = {
  brand: 'KaamSetu',
  navFindWork: 'Find Work',
  navHireHelpers: 'Hire Helpers',
  navHowItWorks: 'How It Works',
  navSafety: 'Safety',
  navWorkBoard: 'Work Board',
  navPostWork: 'Post Work',
  navMyActivity: 'My Activity',
  navMessages: 'Messages',
  signIn: 'Sign In',
  signOut: 'Sign Out',
  heroTitle: 'Daily work & local shop helpers, connected in minutes.',
  heroSubtitle:
    'Find clear daily, hourly, monthly, or festival-day work in your city—or post a job for your shop and talk directly by phone or chat.',
  iNeedWorkBtn: 'I Need Work (Worker)',
  iOfferWorkBtn: 'I Offer Work (Shopper)',
  roleWorkerLabel: 'For Daily & Monthly Workers',
  roleWorkerDesc:
    'See real local jobs with exact pay, date, and shift timing. Call the shop directly or chat in your language.',
  roleShopperLabel: 'For Shopkeepers & Local Employers',
  roleShopperDesc:
    'Post work for today, tomorrow, day after tomorrow, or any festival date. Share your phone for calls or chat privately.',
  howItWorksTitle: 'Simple 3-Step Local Connection',
  step1Title: '01. Choose Your Role & Language',
  step1Desc: 'Sign in with Email or Phone and select whether you are looking for work or hiring helpers.',
  step2Title: '02. Pick Date & Clear Wages',
  step2Desc: 'See or post exact pay per day, per hour, per month, or for a one-day festival rush.',
  step3Title: '03. Call Directly or Chat',
  step3Desc: 'Tap to call the shopkeeper directly or use built-in chat before stepping out.',
  safetyTitle: 'Built-In Trust & Privacy Protection',
  safetyPoints: [
    'Verified sign-in keeps fake spam posts off the local board.',
    'Shoppers control whether their phone number is shown or kept chat-only.',
    'Personal account emails and private phone numbers are never exposed to strangers.',
    'Clear wage amounts and work dates agreed upfront before you travel.',
  ],
  samplePreviewNote: 'Sample local listings below. Sign in to view live jobs, call shoppers, or apply.',
  signInToConnect: 'Sign In to Call or Chat',
  searchPlaceholder: 'Search city, market area, or work (e.g. loader, helper, Diwali)...',
  allDates: 'All Dates',
  allRates: 'All Pay Types',
  allCategories: 'All Work Types',
  callShopper: 'Call',
  chatNow: 'Chat',
  applyNow: 'Apply for Work',
  appliedBadge: 'Applied · Pending',
  acceptedBadge: 'Accepted',
  declinedBadge: 'Declined',
  workersNeededLabel: 'Helpers needed',
  shiftLabel: 'Timing',
  dateLabel: 'Work date',
  shopLabel: 'Shop / Place',
  phoneHiddenNote: 'Phone hidden by shopper · Use Chat',
  postJobTitle: 'Post Work for Your Shop or Event',
  postJobSubtitle: 'Describe the work in simple words so nearby workers know exact pay, timing, and date.',
  jobTitleField: 'Work Title',
  jobTitlePlaceholder: 'e.g. Shop Loading & Packing Helper',
  shopNameField: 'Shop or Business Name',
  shopNamePlaceholder: 'e.g. Sharma Kirana & General Store',
  categoryField: 'Work Category',
  wageAmountField: 'Wage Amount (₹)',
  wageTypeField: 'Pay Basis',
  scheduleField: 'When Do You Need Help?',
  specificDateField: 'Choose Work Date',
  shiftHoursField: 'Work Timing / Hours',
  shiftHoursPlaceholder: 'e.g. 9:00 AM - 6:00 PM (9 hrs)',
  cityField: 'City',
  cityPlaceholder: 'e.g. Jaipur, Pune, Delhi',
  areaField: 'Market / Locality',
  areaPlaceholder: 'e.g. Lajpat Nagar Market',
  workersCountField: 'How Many Workers?',
  descriptionField: 'Simple Work Details',
  descriptionPlaceholder: 'Explain what the worker will do, any lunch/tea included, and meeting point...',
  showPhoneToggle: 'Show my phone number below this job so workers can call me directly',
  contactPhoneField: 'Contact Phone Number for Calls',
  publishJobBtn: 'Publish Work Post',
  publishing: 'Publishing...',
  myPostedJobs: 'My Posted Work',
  myApplications: 'My Applications',
  incomingApplicants: 'Workers Who Applied',
  acceptBtn: 'Accept Worker',
  declineBtn: 'Decline',
  markFilledBtn: 'Mark Filled',
  markOpenBtn: 'Reopen',
  closeJobBtn: 'Close Post',
  deleteJobBtn: 'Delete',
  noJobsFound: 'No open work posts match your filter right now.',
  noJobsSub: 'Try clearing filters or switch to Shopper mode to post local work.',
  noChatsYet: 'No messages yet.',
  noChatsSub: 'Click Chat on any job post to message the shopkeeper or worker directly.',
  typeMessage: 'Write a simple message...',
  sendBtn: 'Send',
  selectChatPrompt: 'Select a conversation on the left to start chatting.',
  profileTitle: 'Your Local Profile & Security',
  switchRoleBtn: 'Switch Role',
  saveProfileBtn: 'Save Profile',
  yourName: 'Your Full Name',
  yourPhone: 'Phone Number (Private unless shared on a job)',
  preferredLang: 'Preferred Language',
  skillsLabel: 'Work Skills (comma separated)',
  skillsPlaceholder: 'e.g. Packing, Delivery, Cleaning',
  preferredCategoryLabel: 'Main Work Category',
  authModalTitle: 'Sign In to KaamSetu',
  authModalSub: 'Choose whether you want work or want to hire local workers.',
  continueWithGoogle: 'Continue with Google (Instant Email Login)',
  phoneTab: 'Phone OTP',
  emailTab: 'Email ID',
  googleTab: 'Quick Email (Google)',
  sendOtp: 'Send OTP Code',
  verifyOtp: 'Verify & Sign In',
  enterOtp: 'Enter 6-digit OTP',
  emailAddress: 'Email Address',
  password: 'Password (min 6 chars)',
  signInEmailBtn: 'Sign In with Email',
  createAccountBtn: 'Create New Account',
  verifiedSecurityNote: 'Verified login protects both workers and shopkeepers from fake posts.',
  applyModalTitle: 'Apply & Introduce Yourself',
  optionalPhoneShare: 'Share your phone number with this shopkeeper (optional)',
  shortNoteForShopper: 'Short message (e.g. experience, time you can reach)',
  submitApplication: 'Send Application',
  cancel: 'Cancel',
  statusOpen: 'Open',
  statusFilled: 'Filled',
  statusClosed: 'Closed',
  aiQuickFillTitle: 'Quick Fill by Voice or Text',
  aiQuickFillSub: 'Speak or write in Hindi, English, or local language and review the filled form below.',
  aiQuickFillPlaceholder: 'e.g. kal subah 3 log chahiye, godown mein saaman utarna, 600 rupaye',
  aiFillFormBtn: 'Fill Form',
  aiFillingBtn: 'Filling...',
  aiSpeakBtn: 'Speak',
  aiStopSpeakBtn: 'Stop',
  aiSpeechUnsupported: 'Voice input is not supported in this browser. Please type instead.',
  aiCheckWageBtn: 'Check Fair Wage',
  aiCheckingWageBtn: 'Checking...',
  aiWageLowBadge: 'Unusually low wage warning',
  aiWageFairBadge: 'Fair local wage',
  aiWageHighBadge: 'Above average wage',
  aiTranslateBtn: 'Translate',
  aiTranslatingBtn: 'Translating...',
  aiShowOriginalBtn: 'Show Original',
  aiAutoTranslateToggle: 'Auto-translate jobs',
  aiProfileAssistTitle: 'Quick Fill Profile by Voice or Text',
  aiProfileAssistPlaceholder: 'e.g. I do shop loading and parcel delivery in Andheri West, Mumbai',
  aiExtractProfileBtn: 'Extract Skills & Area',
  staySafeTitle: 'Stay safe',
  staySafeBullet1: 'Never pay to get work — no registration fees, deposits, or UPI advance.',
  staySafeBullet2: 'Never share your UPI PIN, ATM PIN, or bank OTP with anyone.',
  staySafeBullet3: 'Meet in a busy public place in daytime before starting work.',
  staySafeBullet4: 'Agree exact wage and work hours in KaamSetu chat first.',
  aiManualFallbackNote: 'You can fill or edit all fields manually below.',
  workLocationTitle: 'Work Location (Required)',
  workLocationSub: 'Set the exact shop or work spot so nearby workers can find you.',
  useMyLocationBtn: 'Use my current location',
  locatingBtn: 'Finding location...',
  searchAddressPlaceholder: 'Type market, street, or city (e.g. Lajpat Nagar, Delhi)',
  findOnMapBtn: 'Find on Map',
  dragPinHint: 'Tap or drag the pin on the map to adjust the exact work spot.',
  locationRequiredErr: 'Please set the work location on the map before publishing.',
  nearMeTitle: 'Near me',
  useLiveLocationBtn: 'Use my live location',
  showAllJobsBtn: 'Show all',
  radiusKm: 'km',
  listViewBtn: 'List',
  mapViewBtn: 'Map',
  kmAway: 'km away',
  getDirectionsBtn: 'Get directions',
  locationNotSet: 'Location not set',
  manualAreaFallback: 'Enter your area or city to see nearby work',
  setAreaBtn: 'Set Area',
  gpsDeniedMsg: 'Location permission was denied. Enable live GPS in your browser settings to continue.',
  gpsUnavailableMsg: 'Could not read live GPS location right now. Check GPS / location services and try again.',
  noWorkWithinRadius: 'No open work within {radius} km.',
  widenRadiusBtn: 'Try {nextRadius} km',
  signedOutBannerTitle: 'Create a free account to apply',
  signedOutBannerSub:
    'Browse open jobs, live distance, and map freely. Sign in only to apply, chat, see phone numbers, save work, or post.',
  createFreeAccountBtn: 'Create free account',
  signInReasonApply: 'Sign in to apply for this job',
  signInReasonChat: 'Sign in to chat with the shopkeeper',
  signInReasonCall: 'Sign in to see the phone number and call',
  signInReasonSave: 'Sign in to save this job',
  signInReasonPost: 'Sign in to post a job',
  signInReasonActivity: 'Sign in to see your jobs and applications',
  signInReasonMessages: 'Sign in to open your messages',
  signInToSeePhone: 'Sign in to see phone',
  viewPhoneBtn: 'Show phone',
  saveJobBtn: 'Save',
  savedJobBtn: 'Saved',
  viewDetailsBtn: 'View details',
  closeBtn: 'Close',
  verifyPhoneToPublish: 'Verify your phone number (OTP) to publish this work post',
  draftSavedNote: 'Draft saved automatically on this device',
  clearDraftBtn: 'Clear draft',
  signInForAiBtn: 'Sign in to use voice & AI fill (your draft stays saved)',
  publishedSuccessTitle: 'Your work post is live!',
  publishedSuccessSub: 'Nearby workers can now see your pay, timing, and shop details.',
  viewMyPostsBtn: 'View My Posts',
  backToWorkBoardBtn: 'View on Work Board',
  postAnotherJobBtn: 'Post Another Job',
  dailyJobLimitReached:
    'Daily limit reached: you can post up to 5 open jobs in 24 hours. Manage existing posts in My Activity.',
  dailyLimitCounter: "Today's posts: {used} / {max}",
  firstTimeRegTitle: 'First-Time Registration · Phone Number Required',
  firstTimeRegSub:
    'Welcome! Save your phone number, name, and city once so returning logins are instant.',
  returningWelcomeTitle: 'Welcome back, {name}',
  firstTimeWelcomeTitle: 'Registration saved, {name}',
  signedInDashboardSub:
    'Your account details and phone are saved. Manage work, applications, or recruitment below.',
  completePhoneRequiredErr: 'Please enter a valid phone number (at least 7 digits) to finish.',
  cancelRegistrationBtn: 'Cancel & Drop Sign-In',
  editProfilePhoneBtn: 'Profile & Phone',
  closeRecruitmentBtn: 'Close Recruitment (Requirement Fulfilled)',
  reopenRecruitmentBtn: 'Reopen Hiring',
  closePermanentlyBtn: 'Close Post Forever',
  recruitmentClosedBadge: 'Recruitment Closed · Requirement Fulfilled',
  multiPayFilterHint: 'Pay basis (pick one or more):',
  assistantTitle: 'KaamSetu Form Assistant',
  assistantSub:
    'Trouble filling the form? Speak or type naturally—the assistant fills every box for you.',
  openVoiceAssistantBtn: 'Open Voice Assistant (Auto-Fill Form)',
  assistantSpeakHint: 'Tell me the work, pay, timing, city, shop name, or phone number...',
  assistantApplyFormBtn: 'Fill Form Now',
  assistantListeningLabel: 'Listening...',
  assistantProcessingLabel: 'Understanding...',
  assistantReadAloudOn: 'Voice Reply On',
  assistantReadAloudOff: 'Voice Reply Muted',
  assistantMissingFields: 'Still needed:',
  assistantCompleteMsg: 'All key details are ready! Tap "Fill Form Now" to apply.',
  assistantSample1:
    '2 helpers needed tomorrow at Sharma Kirana in Andheri Mumbai, ₹700 per day, 9 AM to 7 PM, phone 9876543210',
  assistantSample2:
    'Diwali gift packing staff for 3 days in Karol Bagh Delhi, ₹800/day, 4 workers needed',
  assistantSampleProfile1:
    'My name is Ramesh Yadav, I need delivery and loading work in Pune Kothrud, phone 9822011223',
  listenJobBtn: 'Listen',
  listeningAudioBtn: 'Playing...',
  micBlockedTestingHint:
    'Microphone access is blocked in this preview/testing device. Allow microphone permission in your browser/deployed HTTPS link, or type / tap a quick example below.',
  savedOnlyFilterBtn: 'Saved Only',
  sampleDataBannerBtn: 'Load Sample Test Jobs',
  sampleDataActiveNote:
    'Showing sample testing jobs so you can test distance, filters, and map freely.',
  sampleBadge: 'Sample Test Job',
  seedRealTestJobsBtn: 'Add 4 Test Jobs to Database',
  quickPickCityLabel: 'Quick test city:',
  subCategoryField: 'Sub-Category / Specific Role',
  shiftPresetField: 'Select Shift Timing',
  customOptionLabel: 'Custom / Type Manually',
  numberOfDaysField: 'For How Many Days?',
  endDateField: 'Last Work Date',
  daysCountSuffix: 'days',
  totalMultiDayBudget: 'Total for {days} days: ₹{total}',
  pincodeField: 'PIN Code (6 digits)',
  pincodePlaceholder: 'e.g. 829122 or 400058',
  cityDropdownLabel: 'Pick City (Dropdown)',
  localityDropdownLabel: 'Pick Market / Locality',
  selectCityOption: '-- Choose City --',
  selectLocalityOption: '-- Choose Market / Area --',
  recentUsedLabel: 'Previously entered',
  useLastShopBtn: 'Fill from last posted job',
  placeSuggestionsHint: 'Matching Indian locations (type more to narrow down):',
  applyFairWageBtn: 'Use Fair Rate ₹{amount}',
  recenterGpsBtn: 'Center on GPS',
  workerModeBadge: 'Worker Mode · Finding Work',
  shopperModeBadge: 'Employer Mode · Hiring Workers',
  switchToWorkerBtn: 'Switch to Worker Mode',
  switchToShopperBtn: 'Switch to Employer Mode',
  withinRadiusLabel: 'Within {km} km',
  allDistancesOption: 'All Distances',
  addToGoogleCalendarBtn: 'Add to Google Calendar',
  payBasisFilterLabel: 'Pay Basis',
  workTypeFilterLabel: 'Work Type',
  whenFilterLabel: 'Work Date',
  selectLocalityFromPin: 'Select locality for PIN {pin}',
  pinAreaOnMapBtn: 'Pin Area on Map',
  locationStrictNote: 'Showing only work within {km} km of {area}',
  setLocationToSeeWorkTitle: 'Set your area or live GPS to see local work near you',
  changeAreaBtn: 'Change Area / City',
  withdrawBtn: 'Withdraw Application',
  withdrawnBadge: 'Withdrawn',
  cancelJobBtn: 'Cancel Job',
  statusCancelled: 'Cancelled',
  cancelReasonField: 'Reason (optional)',
  cancelReasonPlaceholder: 'e.g. Work plan changed or already got work elsewhere',
  confirmWithdrawTitle: 'Withdraw this application?',
  confirmWithdrawBtn: 'Confirm Withdraw',
  keepApplicationBtn: 'Keep Application',
  confirmCancelJobTitle: 'Cancel this job post?',
  confirmCancelJobBtn: 'Confirm Cancel',
  keepJobBtn: 'Keep Job',
  cancelledByWorkerLabel: 'Withdrawn by worker',
  cancelledByEmployerLabel: 'Cancelled by employer',
  cancelledByEmployerBadge: 'Job cancelled by employer',
  findSimilarNearbyBtn: 'Find similar nearby jobs',
  systemMsgEmployerCancelled: 'The employer cancelled this job',
  systemMsgWorkerWithdrew: 'The worker withdrew',
  chatDisabledCancelled: 'Chat is closed because this job or application was cancelled.',
  chatDisabledDeclined: 'Chat is closed because this application was declined.',
  jobNotOpenForDecision: 'Job is no longer open for applications.',
  partialCancelRetryMsg: 'Some applications could not be cancelled yet. Tap retry to finish.',
  retryCancelBtn: 'Retry cancellation',
  micBrowserFallbackHint: 'Switching mic to browser voice recognition for your next tap.',
  assistantLiveSyncedNote: 'Details auto-filled into boxes below. Add more details or tap Done.',
  assistantCancelEraseBtn: 'Cancel & Erase Added',
  archiveJobBtn: 'Archive',
  archivedJobsBtn: 'Archived',
  archivedJobsTitle: 'Archived Work (Removed by You)',
  archivedJobsEmpty: 'No archived work yet. Tap Archive on any job card to hide and review it here later.',
  restoreJobBtn: 'Restore to Board',
  jobArchivedToast: '"{title}" moved to Archived.',
  undoBtn: 'Undo',
  clearArchiveBtn: 'Clear Archive',
  liveLocationRequiredBoardTitle: 'Turn on live location to see nearby jobs',
  liveLocationRequiredBoardSub:
    'KaamSetu shows only verified local work within 5 to 50 km of your current GPS location. Allow live location access to browse jobs or open job details.',
  gpsDeniedStrictMsg:
    'Live location access is blocked. Allow location permission in your browser site settings and tap Retry Live Location.',
  gpsUnavailableStrictMsg:
    'Could not read your live GPS location. Please turn on device location / GPS and try again.',
  retryLiveLocationBtn: 'Retry Live Location',
  liveLocationActiveBadge: 'Live GPS Verified',
  postingRangeLabel: 'Posting range around live GPS',
  liveLocationPostRequiredErr:
    'Turn on your live GPS location first. Jobs can only be posted within 5–50 km of your live location.',
  postLocationOutOfRangeErr:
    'That place is {dist} km away, outside your {km} km live location limit. Pick a spot within {km} km.',
  verifiedLiveCityBadge: 'Live GPS city',
  withinMaxKmHint: 'Max 50 km',
  offlineBannerText: 'You are offline — showing your last-viewed jobs saved on this device.',
  offlineLastViewedTitle: 'Last-viewed jobs (Offline)',
  offlineLastViewedSub: 'Reconnect to the internet to browse new nearby jobs, apply, or chat.',
  offlineNoCachedJobs: 'No recently viewed jobs cached on this device yet.',
  installAppBtn: 'Install app',
  installIosTitle: 'Install KaamSetu on your phone',
  installIosSteps: 'Tap the Share button in Safari, then choose "Add to Home Screen".',
  updateAvailableMsg: 'New version available — tap to refresh',
  refreshNowBtn: 'Refresh',
  dismissBtn: 'Dismiss',
  setYourAreaTitle: 'Set your area to see jobs',
  setYourAreaSub:
    'Turn on live GPS or search your city, market, or 6-digit PIN code to see local work near you.',
  searchAreaInputPlaceholder: 'Search city, market, or 6-digit PIN code...',
  manualAreaActiveBadge: 'Area set',
  useAnotherAreaBtn: 'Use another area / PIN',
  showJobsWithoutLocationToggle: 'Show jobs without location',
  showJobsWithoutLocationHint: 'Include older jobs without map coordinates',
  approximateLocationBanner: 'Approximate - please confirm on the map',
  approximateLocationSub:
    'This pin was placed from an area/PIN center or AI text. Move the pin to the exact shop or tap Confirm below before publishing.',
  confirmMapPinBtn: 'Confirm pin on map',
  locationConfirmedBadge: 'Pin confirmed',
  approximateBadge: 'Approximate',
  confirmApproximatePinErr:
    'Please confirm or move the approximate pin on the map before publishing.',
  areaNotFoundErr:
    'Could not find that city, area, or PIN code. Try choosing from suggestions.',
  pasteMapsLinkLabel: 'Paste Google Maps link',
  pasteMapsLinkPlaceholder: 'https://maps.app.goo.gl/... or Google Maps link',
  resolveMapsLinkBtn: 'Fetch Pin',
  resolvingMapsLinkBtn: 'Checking...',
  mapsLinkHint: 'How to get the link: Open Google Maps, find the shop, tap Share, then paste here.',
  mapsLinkNoCoordsErr:
    'Could not find map coordinates in that link. Please paste a direct Google Maps shop link or drag the pin on the map.',
  mapsLinkResolvedNote: 'Pinned location from Google Maps link.',
  openInGoogleMapsBtn: 'Open in Google Maps',
  searchOnGoogleBtn: 'Search on Google',
  mapTypeStreet: 'Map',
  mapTypeSatellite: 'Satellite',
  neverPayBannerTitle: 'Never pay money to get a job',
  neverPayBannerSub:
    'No genuine shopkeeper asks for registration fees, security deposits, or UPI advance. Report anyone asking for money.',
  safetyRulesBtn: 'Safety Rules',
  reportBtn: 'Report',
  blockBtn: 'Block',
  reportAndBlockTitle: 'Report or Block',
  reportJobTitle: 'Report this work post',
  reportUserTitle: 'Report this user',
  reportReasonLabel: 'Why are you reporting this?',
  reportDetailsLabel: 'Extra details (optional)',
  reportDetailsPlaceholder: 'Share what happened so we can review...',
  alsoBlockUserToggle: 'Also block this user and hide all their posts & chats',
  alsoHideJobToggle: 'Also hide this job from my Work Board',
  submitReportBtn: 'Submit Report',
  blockOnlyBtn: 'Block Only',
  reportSubmittedMsg: 'Report submitted. Thank you for keeping KaamSetu safe.',
  alreadyReportedMsg: 'You already submitted a report for this item.',
  blockedSuccessMsg: 'Blocked and hidden from your view.',
  blockedListTitle: 'Blocked Accounts & Hidden Jobs',
  blockedListEmpty: 'No blocked accounts or hidden jobs.',
  unblockBtn: 'Unblock',
  unhideJobBtn: 'Show Again',
  signInReasonReport: 'Sign in to report or block posts and users.',
  confirmBlockUserBtn: 'Block User',
  privacyPolicyLink: 'Privacy Policy',
  termsOfUseLink: 'Terms of Use',
  dpdpConsentCheckbox:
    'I agree to the Privacy Policy and Terms of Use, and consent to KaamSetu processing my profile data under the DPDP Act 2023.',
  dpdpConsentRequiredErr: 'Please accept the Privacy Policy & DPDP consent before continuing.',
  dpdpConsentedStatus: 'DPDP consent recorded',
  legalPrivacyTitle: 'Privacy Policy (DPDP Act 2023)',
  legalTermsTitle: 'Terms of Use & Safety Rules',
  legalPrivacySections: [
    {
      heading: '1. Data We Collect & Purpose',
      body: 'KaamSetu collects only your name, role (worker or shopkeeper), city/area, preferred language, and optional skills or shop details solely to connect local workers and employers.',
    },
    {
      heading: '2. Phone Number & Email Protection',
      body: 'Your account email and private phone live in an owner-only vault. Shop work phones are stored separately and visible only to signed-in users when the shopkeeper enables direct calls.',
    },
    {
      heading: '3. Worker Live Location Stays Private',
      body: 'Your live GPS location or searched area PIN stays strictly in browser memory to measure nearby distances and is never uploaded to Firestore or tracked in the background.',
    },
    {
      heading: '4. Your Rights Under DPDP Act 2023',
      body: 'You may view, edit, or withdraw consent for your profile anytime, block abusive contacts, and request erasure of your account data.',
    },
  ],
  legalTermsSections: [
    {
      heading: '1. Zero-Fee Marketplace Rule',
      body: 'KaamSetu is free for workers and local shopkeepers. Asking workers for registration fees, deposits, or advance UPI payments is strictly forbidden and leads to blocking.',
    },
    {
      heading: '2. Honest Work & Wage Clarity',
      body: 'Shopkeepers must state real work dates, shift hours, and exact wages upfront, and avoid spam or misleading locations (maximum 5 posts per 24 hours).',
    },
    {
      heading: '3. Respectful Conduct & Ratings',
      body: 'Both workers and shopkeepers must communicate respectfully and honor agreed timings or cancel transparently in the app. Post-work ratings reflect completed work.',
    },
  ],
  grievanceNote: 'Data & safety support: {email} · Update your details anytime in Profile.',
  requestDeletionBtn: 'Request account deletion',
  requestDeletionTitle: 'Request account deletion',
  requestDeletionConfirmSub:
    'We will record your deletion request under the DPDP Act 2023. You can review or contact support before signing out.',
  deletionReasonLabel: 'Reason (optional)',
  deletionReasonPlaceholder: 'e.g. No longer need an account',
  confirmDeletionBtn: 'Confirm Deletion Request',
  deletionRequestedBadge: 'Account deletion request recorded',
  deletionRequestedDesc:
    'Your account deletion request has been saved. For help, write to {email}.',
  deletionSignOutBtn: 'Sign Out Now',
  markWorkCompletedBtn: 'Mark Work Done',
  rateShopkeeperBtn: 'Rate Shopkeeper',
  rateWorkerBtn: 'Rate Worker',
  ratingModalTitle: 'Rate Your Work Experience',
  ratingStarsLabel: 'Tap 1 to 5 stars',
  ratingQuickTagsLabel: 'Quick tags (pick up to 4)',
  ratingCommentLabel: 'Short feedback (optional)',
  ratingCommentPlaceholder: 'e.g. Paid on time after evening shift...',
  submitRatingBtn: 'Save Rating',
  ratingStarsRequiredErr: 'Please pick 1 to 5 stars before saving.',
  ratingSubmittedBadge: 'Rated',
  myRatingsTitle: 'My Ratings & Feedback',
  noRatingsYet: 'No ratings received yet.',
  ratingCountLabel: 'ratings',
  newEmployerLabel: 'New',
  statusHidden: 'Hidden (Reported)',
  ratingAfterWorkDateNote: 'Rating opens after the work date passes',
  reportAutoHiddenMsg: 'Report saved. Hidden from public lists after 3 reports from different users.',
  deletionCompletedBadge: 'Data deleted & chats/ratings anonymized',
  ownerReviewBtn: 'Owner Review',
  ownerReviewTitle: 'Owner Moderation & Privacy Review',
  ownerReviewSub: 'Review 3-report auto-hidden items and complete DPDP deletion requests.',
  ownerReportsTab: 'Reported Items',
  ownerDeletionsTab: 'Deletion Requests',
  ownerNoReportedItems: 'No reported jobs or users right now.',
  ownerHiddenBadge: 'Hidden from public lists',
  ownerDismissUnhideBtn: 'Dismiss & Restore',
  ownerKeepHiddenBtn: 'Keep Hidden',
  ownerRestoredSuccessMsg: 'Reports dismissed and item restored.',
  ownerKeptHiddenSuccessMsg: 'Item kept hidden from public lists.',
  ownerAuthDeleteNote:
    'Clicking Process Deletion deletes Firestore profile, private info, saved jobs, and archived jobs and anonymizes chats and ratings. Then delete the Firebase Auth login record in Firebase Console -> Authentication -> Users.',
  ownerNoDeletionRequests: 'No account deletion requests yet.',
  ownerProcessDeletionBtn: 'Delete & Anonymize Data',
  ownerDeletionProcessedMsg: 'User data deleted and chats/ratings anonymized.',
  ratingTags: {
    on_time_pay: 'On-time pay',
    clear_work: 'Clear instructions',
    respectful: 'Respectful',
    safe_workplace: 'Safe workplace',
    fair_wage: 'Fair wage',
    late_pay: 'Late payment',
    unclear_work: 'Unclear work',
    punctual: 'Punctual',
    hardworking: 'Hardworking',
    polite: 'Polite',
    skilled: 'Skilled',
    reliable: 'Reliable',
  },
  reportReasons: {
    advance_fee_scam: 'Asking money / advance fee',
    fake_job: 'Fake or misleading work post',
    abusive_behavior: 'Rude or abusive behavior',
    harassment: 'Harassment or spam calls',
    wrong_info: 'Wrong pay or wrong location',
    spam: 'Spam / duplicate posts',
    other: 'Other safety issue',
  },
  schedules: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    day_after: 'Day After Tomorrow',
    specific_date: 'Specific / Festival Date',
    date_range: 'Multi-Day Date Range',
  },
  wageTypes: {
    daily: 'Per Day',
    hourly: 'Per Hour',
    monthly: 'Per Month',
    festival: 'Festival / 1-Day Fixed',
  },
  categories: {
    shop_helper: 'Shop Helper',
    loading: 'Loading & Unloading',
    delivery: 'Local Delivery',
    cleaning: 'Shop Cleaning',
    festival_staff: 'Festival & Event Staff',
    sales: 'Sales Counter',
    packaging: 'Packing & Sorting',
    kitchen: 'Kitchen & Tea Helper',
    security: 'Watchman / Guard',
    other: 'Other Local Work',
  },
};

const hi: TranslationDict = {
  ...en,
  navFindWork: 'काम खोजें',
  navHireHelpers: 'मददगार रखें',
  navHowItWorks: 'कैसे काम करता है',
  navSafety: 'सुरक्षा',
  navWorkBoard: 'काम बोर्ड',
  navPostWork: 'काम डालें',
  navMyActivity: 'मेरी गतिविधि',
  navMessages: 'चैट संदेश',
  signIn: 'लॉग इन',
  signOut: 'लॉग आउट',
  heroTitle: 'दैनिक काम और दुकान के मददगार, कुछ ही मिनटों में जुड़ें।',
  heroSubtitle:
    'अपने शहर में रोज़ाना, घंटे के हिसाब से, मासिक या त्योहार के दिन का काम स्पष्ट मजदूरी के साथ देखें—या दुकान के लिए काम पोस्ट करें और सीधे कॉल या चैट करें।',
  iNeedWorkBtn: 'मुझे काम चाहिए (मज़दूर)',
  iOfferWorkBtn: 'मुझे मददगार चाहिए (दुकानदार)',
  roleWorkerLabel: 'दैनिक और मासिक कामगारों के लिए',
  roleWorkerDesc: 'सही मजदूरी, तारीख और समय के साथ पास का काम देखें। सीधे कॉल या चैट करें।',
  roleShopperLabel: 'दुकानदारों और स्थानीय नियोक्ताओं के लिए',
  roleShopperDesc: 'आज, कल, परसों या किसी त्योहार की तारीख के लिए काम डालें। कॉल के लिए नंबर दें या चैट चुनें।',
  howItWorksTitle: 'आसान 3-कदम स्थानीय जुड़ाव',
  step1Title: '01. अपनी भूमिका और भाषा चुनें',
  step1Desc: 'ईमेल या फोन से लॉग इन करें और चुनें कि आप काम चाहते हैं या काम देना चाहते हैं।',
  step2Title: '02. तारीख और सही मजदूरी तय करें',
  step2Desc: 'प्रति दिन, प्रति घंटा, मासिक या एक दिन के त्योहार का वेतन साफ-साफ देखें।',
  step3Title: '03. सीधे कॉल करें या चैट करें',
  step3Desc: 'दुकानदार को सीधे फोन करें या जाने से पहले चैट पर बात पक्की करें।',
  safetyTitle: 'सुरक्षा और गोपनीयता सुविधाएँ',
  safetyPoints: [
    'सत्यापित लॉग इन से फर्जी और स्पैम पोस्ट दूर रहते हैं।',
    'दुकानदार तय कर सकते हैं कि फोन नंबर दिखे या केवल चैट हो।',
    'निजी ईमेल और व्यक्तिगत नंबर किसी अजनबी को नहीं दिखते।',
    'काम पर जाने से पहले मजदूरी और समय साफ तय होता है।',
  ],
  samplePreviewNote: 'नीचे उदाहरण दिए गए हैं। असली काम देखने, कॉल या चैट करने के लिए लॉग इन करें।',
  signInToConnect: 'कॉल या चैट के लिए लॉग इन करें',
  searchPlaceholder: 'शहर, बाज़ार या काम खोजें (जैसे लोडर, हेल्पर, दिवाली)...',
  allDates: 'सभी तारीखें',
  allRates: 'सभी मजदूरी प्रकार',
  allCategories: 'सभी काम',
  callShopper: 'कॉल करें',
  chatNow: 'चैट करें',
  applyNow: 'काम के लिए आवेदन करें',
  appliedBadge: 'आवेदन भेजा · प्रतीक्षा में',
  acceptedBadge: 'स्वीकृत',
  declinedBadge: 'अस्वीकृत',
  workersNeededLabel: 'चाहिए लोग',
  shiftLabel: 'समय',
  dateLabel: 'काम की तारीख',
  shopLabel: 'दुकान / स्थान',
  phoneHiddenNote: 'फोन नंबर छुपा है · चैट का उपयोग करें',
  postJobTitle: 'अपनी दुकान या आयोजन के लिए काम डालें',
  postJobSubtitle: 'सरल शब्दों में काम लिखें ताकि पास के कामगारों को मजदूरी और समय साफ समझ आए।',
  jobTitleField: 'काम का शीर्षक',
  jobTitlePlaceholder: 'जैसे: दुकान में सामान रखने और पैकिंग के लिए मददगार',
  shopNameField: 'दुकान या व्यापार का नाम',
  shopNamePlaceholder: 'जैसे: शर्मा किराना स्टोर',
  categoryField: 'काम की श्रेणी',
  wageAmountField: 'मजदूरी राशि (₹)',
  wageTypeField: 'मजदूरी का तरीका',
  scheduleField: 'काम किस दिन के लिए है?',
  specificDateField: 'तारीख चुनें',
  shiftHoursField: 'काम का समय / घंटे',
  shiftHoursPlaceholder: 'जैसे: सुबह 9:00 - शाम 6:00',
  cityField: 'शहर',
  cityPlaceholder: 'जैसे: जयपुर, दिल्ली, पुणे',
  areaField: 'बाज़ार / इलाका',
  areaPlaceholder: 'जैसे: लाजपत नगर मार्केट',
  workersCountField: 'कितने लोग चाहिए?',
  descriptionField: 'काम का पूरा विवरण',
  descriptionPlaceholder: 'काम क्या करना होगा, चाय/खाना मिलेगा या नहीं, और मिलने की जगह लिखें...',
  showPhoneToggle: 'इस काम के नीचे मेरा फोन नंबर दिखाएं ताकि कामगार सीधे कॉल कर सकें',
  contactPhoneField: 'कॉल के लिए फोन नंबर',
  publishJobBtn: 'काम पोस्ट करें',
  publishing: 'पोस्ट हो रहा है...',
  myPostedJobs: 'मेरे पोस्ट किए गए काम',
  myApplications: 'मेरे आवेदन',
  incomingApplicants: 'आवेदन करने वाले कामगार',
  acceptBtn: 'स्वीकार करें',
  declineBtn: 'मना करें',
  markFilledBtn: 'भरा हुआ चिह्नित करें',
  markOpenBtn: 'फिर से खोलें',
  closeJobBtn: 'पोस्ट बंद करें',
  deleteJobBtn: 'हटाएं',
  noJobsFound: 'अभी इस खोज के लिए कोई खुला काम नहीं मिला।',
  noJobsSub: 'फिल्टर हटाएं या दुकानदार मोड में जाकर काम पोस्ट करें।',
  noChatsYet: 'अभी कोई संदेश नहीं है।',
  noChatsSub: 'बात शुरू करने के लिए किसी भी काम पर "चैट करें" दबाएं।',
  typeMessage: 'सरल संदेश लिखें...',
  sendBtn: 'भेजें',
  selectChatPrompt: 'बातचीत शुरू करने के लिए बाईं ओर से एक चैट चुनें।',
  profileTitle: 'आपकी प्रोफ़ाइल और सुरक्षा',
  switchRoleBtn: 'भूमिका बदलें',
  saveProfileBtn: 'प्रोफ़ाइल सहेजें',
  yourName: 'आपका पूरा नाम',
  yourPhone: 'फोन नंबर (निजी रहता है जब तक आप काम पर न दिखाएं)',
  preferredLang: 'पसंदीदा भाषा',
  skillsLabel: 'काम का अनुभव (कॉमा से अलग लिखें)',
  skillsPlaceholder: 'जैसे: पैकिंग, डिलीवरी, सफाई',
  preferredCategoryLabel: 'मुख्य काम की श्रेणी',
  authModalTitle: 'कामसेतु में लॉग इन करें',
  authModalSub: 'चुनें कि आप काम ढूंढ रहे हैं या काम देना चाहते हैं।',
  continueWithGoogle: 'Google से लॉग इन करें (तुरंत ईमेल लॉग इन)',
  phoneTab: 'फोन OTP',
  emailTab: 'ईमेल आईडी',
  googleTab: 'आसान ईमेल (Google)',
  sendOtp: 'OTP भेजें',
  verifyOtp: 'OTP जाँचें और लॉग इन करें',
  enterOtp: '6 अंकों का OTP लिखें',
  emailAddress: 'ईमेल पता',
  password: 'पासवर्ड (कम से कम 6 अक्षर)',
  signInEmailBtn: 'ईमेल से लॉग इन करें',
  createAccountBtn: 'नया खाता बनाएं',
  verifiedSecurityNote: 'सत्यापित लॉग इन कामगारों और दुकानदारों दोनों को सुरक्षित रखता है।',
  applyModalTitle: 'काम के लिए आवेदन भेजें',
  optionalPhoneShare: 'इस दुकानदार के साथ अपना फोन नंबर साझा करें (वैकल्पिक)',
  shortNoteForShopper: 'छोटा संदेश (जैसे आपका अनुभव और पहुंचने का समय)',
  submitApplication: 'आवेदन भेजें',
  cancel: 'रद्द करें',
  statusOpen: 'खुला है',
  statusFilled: 'भर गया',
  statusClosed: 'बंद',
  aiQuickFillTitle: 'बोलकर या लिखकर फॉर्म भरें',
  aiQuickFillSub: 'अपनी भाषा में काम बोलें या लिखें—नीचे फॉर्म अपने आप भर जाएगा।',
  aiQuickFillPlaceholder: 'जैसे: कल सुबह 3 लोग चाहिए, गोदाम में सामान उतारना है, 600 रुपये',
  aiFillFormBtn: 'फॉर्म भरें',
  aiFillingBtn: 'भर रहा है...',
  aiSpeakBtn: 'बोलें',
  aiStopSpeakBtn: 'रोकें',
  aiSpeechUnsupported: 'इस ब्राउज़र में आवाज़ से लिखना उपलब्ध नहीं है। कृपया टाइप करें।',
  aiCheckWageBtn: 'सही मजदूरी जांचें',
  aiCheckingWageBtn: 'जांच हो रही है...',
  aiWageLowBadge: 'मजदूरी औसत से कम लग रही है',
  aiWageFairBadge: 'शहर के हिसाब से सही मजदूरी',
  aiWageHighBadge: 'औसत से बेहतर मजदूरी',
  aiTranslateBtn: 'अनुवाद करें',
  aiTranslatingBtn: 'अनुवाद हो रहा है...',
  aiShowOriginalBtn: 'मूल भाषा देखें',
  aiAutoTranslateToggle: 'काम अपने आप अनुवाद करें',
  aiProfileAssistTitle: 'बोलकर या लिखकर अपनी जानकारी भरें',
  aiProfileAssistPlaceholder: 'जैसे: मैं अंधेरी मार्केट में पैकिंग और डिलीवरी का काम करता हूँ',
  aiExtractProfileBtn: 'कौशल और इलाका भरें',
  staySafeTitle: 'सुरक्षित रहें',
  staySafeBullet1: 'काम पाने के लिए कभी पैसे, रजिस्ट्रेशन फीस या सिक्योरिटी न दें।',
  staySafeBullet2: 'अपना UPI पिन, ATM पिन या बैंक OTP किसी को भी न बताएं।',
  staySafeBullet3: 'शुरू करने से पहले दिन के समय भीड़-भाड़ वाली सार्वजनिक जगह पर मिलें।',
  staySafeBullet4: 'पहले चैट में पक्की मजदूरी और काम के घंटे तय कर लें।',
  aiManualFallbackNote: 'AI उपलब्ध न हो तो आप नीचे खुद सभी जानकारी भर या बदल सकते हैं।',
  workLocationTitle: 'काम की जगह (ज़रूरी)',
  workLocationSub: 'दुकान या काम की सही जगह चुनें ताकि पास के कामगार आपको ढूंढ सकें।',
  useMyLocationBtn: 'मेरी अभी की जगह चुनें',
  locatingBtn: 'जगह ढूंढी जा रही है...',
  searchAddressPlaceholder: 'बाज़ार, गली या शहर लिखें (जैसे: लाजपत नगर, दिल्ली)',
  findOnMapBtn: 'नक्शे पर खोजें',
  dragPinHint: 'सही जगह सेट करने के लिए नक्शे पर टैप करें या पिन खिसकाएं।',
  locationRequiredErr: 'पोस्ट करने से पहले कृपया नक्शे पर काम की जगह चुनें।',
  nearMeTitle: 'मेरे पास',
  useLiveLocationBtn: 'मेरी लाइव लोकेशन इस्तेमाल करें',
  showAllJobsBtn: 'सभी दिखाएं',
  radiusKm: 'किमी',
  listViewBtn: 'सूची',
  mapViewBtn: 'नक्शा',
  kmAway: 'किमी दूर',
  getDirectionsBtn: 'रास्ता देखें',
  locationNotSet: 'स्थान दर्ज नहीं है',
  manualAreaFallback: 'पास का काम देखने के लिए अपना इलाका या शहर लिखें',
  setAreaBtn: 'इलाका सेट करें',
  gpsDeniedMsg: 'लोकेशन की अनुमति नहीं मिली। जारी रखने के लिए ब्राउज़र सेटिंग में लाइव GPS चालू करें।',
  gpsUnavailableMsg: 'GPS लोकेशन नहीं मिल सकी। कृपया मोबाइल/ब्राउज़र लोकेशन चालू करके फिर कोशिश करें।',
  noWorkWithinRadius: '{radius} किमी के अंदर कोई खुला काम नहीं मिला।',
  widenRadiusBtn: '{nextRadius} किमी में देखें',
  signedOutBannerTitle: 'आवेदन करने के लिए मुफ्त खाता बनाएं',
  signedOutBannerSub:
    'आस-पास के काम, दूरी और नक्शा बिना लॉग इन देखें। आवेदन करने, चैट करने, नंबर देखने, सेव करने या काम डालने के लिए लॉग इन करें।',
  createFreeAccountBtn: 'मुफ्त खाता बनाएं',
  signInReasonApply: 'इस काम के लिए आवेदन करने हेतु लॉग इन करें',
  signInReasonChat: 'दुकानदार से चैट करने के लिए लॉग इन करें',
  signInReasonCall: 'फोन नंबर देखने और कॉल करने के लिए लॉग इन करें',
  signInReasonSave: 'इस काम को सेव करने के लिए लॉग इन करें',
  signInReasonPost: 'काम पोस्ट करने के लिए लॉग इन करें',
  signInReasonActivity: 'अपने काम और आवेदन देखने के लिए लॉग इन करें',
  signInReasonMessages: 'अपने संदेश देखने के लिए लॉग इन करें',
  signInToSeePhone: 'नंबर देखने के लिए लॉग इन करें',
  viewPhoneBtn: 'नंबर देखें',
  saveJobBtn: 'सेव करें',
  savedJobBtn: 'सेव है',
  viewDetailsBtn: 'पूरी जानकारी',
  closeBtn: 'बंद करें',
  verifyPhoneToPublish: 'यह काम पोस्ट करने के लिए अपना फोन नंबर (OTP) सत्यापित करें',
  draftSavedNote: 'आपका ड्राफ्ट इस फोन में अपने आप सहेजा गया है',
  clearDraftBtn: 'ड्राफ्ट साफ करें',
  signInForAiBtn: 'बोलकर और AI से फॉर्म भरने के लिए लॉग इन करें (आपका ड्राफ्ट सुरक्षित रहेगा)',
  publishedSuccessTitle: 'आपका काम पोस्ट हो गया है!',
  publishedSuccessSub: 'आस-पास के कामगार अब आपकी मजदूरी, समय और दुकान की जानकारी देख सकते हैं।',
  viewMyPostsBtn: 'मेरे पोस्ट किए काम देखें',
  backToWorkBoardBtn: 'काम बोर्ड पर देखें',
  postAnotherJobBtn: 'एक और काम डालें',
  dailyJobLimitReached:
    'दैनिक सीमा पूरी हो गई: आप 24 घंटे में अधिकतम 5 काम पोस्ट कर सकते हैं। पुराने पोस्ट "मेरी गतिविधि" में देखें।',
  dailyLimitCounter: 'आज के पोस्ट: {used} / {max}',
  firstTimeRegTitle: 'पहली बार पंजीकरण · फोन नंबर ज़रूरी है',
  firstTimeRegSub:
    'स्वागत है! एक बार अपना फोन नंबर, नाम और शहर सहेजें ताकि अगली बार लॉग इन तुरंत हो सके।',
  returningWelcomeTitle: 'वापसी पर स्वागत है, {name}',
  firstTimeWelcomeTitle: 'खाता सहेजा गया, {name}',
  signedInDashboardSub:
    'आपका खाता और फोन नंबर सहेजा हुआ है। नीचे से काम, आवेदन या भर्ती बंद करने का विकल्प चुनें।',
  completePhoneRequiredErr: 'पंजीकरण पूरा करने के लिए सही फोन नंबर (कम से कम 7 अंक) लिखें।',
  cancelRegistrationBtn: 'रद्द करें और लॉग इन छोड़ें',
  editProfilePhoneBtn: 'प्रोफ़ाइल और फोन',
  closeRecruitmentBtn: 'भर्ती बंद करें (आवश्यकता पूरी हुई)',
  reopenRecruitmentBtn: 'भर्ती फिर खोलें',
  closePermanentlyBtn: 'हमेशा के लिए बंद करें',
  recruitmentClosedBadge: 'भर्ती बंद · आवश्यकता पूरी हुई',
  multiPayFilterHint: 'मजदूरी का तरीका (एक या अधिक चुनें):',
  assistantTitle: 'कामसेतु फॉर्म असिस्टेंट',
  assistantSub:
    'फॉर्म भरने में परेशानी हो रही है? बोलकर या लिखकर बताएं—असिस्टेंट अपने आप पूरा फॉर्म भर देगा।',
  openVoiceAssistantBtn: 'वॉइस असिस्टेंट खोलें (ऑटो-फ़िल)',
  assistantSpeakHint: 'काम, मजदूरी, समय, शहर, दुकान का नाम या फ़ोन नंबर बताएं...',
  assistantApplyFormBtn: 'फॉर्म में भरें',
  assistantListeningLabel: 'सुन रहे हैं...',
  assistantProcessingLabel: 'समझ रहे हैं...',
  assistantReadAloudOn: 'आवाज़ चालू है',
  assistantReadAloudOff: 'आवाज़ बंद है',
  assistantMissingFields: 'अभी ज़रूरी जानकारी:',
  assistantCompleteMsg: 'सभी मुख्य जानकारी तैयार है! फॉर्म भरने के लिए नीचे दबाएं।',
  assistantSample1:
    'कल अंधेरी मुंबई में शर्मा किराना दुकान के लिए 2 लड़के चाहिए, 700 रुपये रोज़, सुबह 9 से शाम 7, फ़ोन 9876543210',
  assistantSample2:
    'करोल बाग़ दिल्ली में दिवाली पैकिंग के लिए 4 लोग चाहिए, 800 रुपये रोज़',
  assistantSampleProfile1:
    'मेरा नाम रमेश यादव है, मुझे पुणे कोथरूड में डिलीवरी और लोडिंग का काम चाहिए, फ़ोन 9822011223',
  listenJobBtn: 'सुनें',
  listeningAudioBtn: 'बज रहा है...',
  micBlockedTestingHint:
    'इस टेस्टिंग/प्रिव्यू स्क्रीन में माइक अनुमति बंद है। ब्राउज़र में माइक की अनुमति दें या नीचे उदाहरण टैप करें / लिखें।',
  savedOnlyFilterBtn: 'केवल सेव किए गए',
  sampleDataBannerBtn: 'टेस्टिंग के लिए सैंपल काम देखें',
  sampleDataActiveNote:
    'दूरी, फ़िल्टर और मैप जांचने के लिए सैंपल टेस्ट डेटा दिखाया जा रहा है।',
  sampleBadge: 'सैंपल टेस्ट काम',
  seedRealTestJobsBtn: 'डेटाबेस में 4 टेस्ट काम जोड़ें',
  quickPickCityLabel: 'तुरंत शहर चुनें:',
  subCategoryField: 'काम का उप-प्रकार',
  shiftPresetField: 'काम का समय चुनें',
  customOptionLabel: 'अपना समय लिखें',
  numberOfDaysField: 'कितने दिनों का काम है?',
  endDateField: 'आखिरी तारीख',
  daysCountSuffix: 'दिन',
  totalMultiDayBudget: '{days} दिनों का कुल वेतन: ₹{total}',
  pincodeField: 'पिन कोड (6 अंक)',
  pincodePlaceholder: 'जैसे: 829122 या 400058',
  cityDropdownLabel: 'शहर चुनें (लिस्ट)',
  localityDropdownLabel: 'बाज़ार / इलाका चुनें',
  selectCityOption: '-- शहर चुनें --',
  selectLocalityOption: '-- बाज़ार / इलाका चुनें --',
  recentUsedLabel: 'पिछली बार भरा गया',
  useLastShopBtn: 'पिछली दुकान और जगह भरें',
  placeSuggestionsHint: 'मिलती-जुलती जगहें (सही चुनने के लिए और शब्द लिखें):',
  applyFairWageBtn: 'सही दर ₹{amount} लगाएं',
  recenterGpsBtn: 'मेरी लोकेशन पर आएं',
  workerModeBadge: 'मज़दूर मोड · काम खोजें',
  shopperModeBadge: 'दुकानदार मोड · मददगार रखें',
  switchToWorkerBtn: 'मज़दूर मोड में बदलें',
  switchToShopperBtn: 'दुकानदार मोड में बदलें',
  withinRadiusLabel: '{km} किमी के अंदर',
  allDistancesOption: 'सभी दूरी',
  addToGoogleCalendarBtn: 'Google Calendar में जोड़ें',
  payBasisFilterLabel: 'भुगतान का तरीका',
  workTypeFilterLabel: 'काम का प्रकार',
  whenFilterLabel: 'काम की तारीख',
  selectLocalityFromPin: 'PIN {pin} का इलाका चुनें',
  pinAreaOnMapBtn: 'इलाका नक्शे पर लगाएं',
  locationStrictNote: '{area} के {km} किमी के अंदर के काम दिख रहे हैं',
  setLocationToSeeWorkTitle: 'अपने पास का काम देखने के लिए अपना शहर, इलाका या GPS चुनें',
  changeAreaBtn: 'इलाका / शहर बदलें',
  withdrawBtn: 'आवेदन वापस लें',
  withdrawnBadge: 'वापस लिया गया',
  cancelJobBtn: 'काम रद्द करें',
  statusCancelled: 'रद्द किया गया',
  cancelReasonField: 'कारण (वैकल्पिक)',
  cancelReasonPlaceholder: 'जैसे: काम का समय बदल गया या दूसरी जगह काम मिल गया',
  confirmWithdrawTitle: 'क्या आप यह आवेदन वापस लेना चाहते हैं?',
  confirmWithdrawBtn: 'हाँ, वापस लें',
  keepApplicationBtn: 'आवेदन रहने दें',
  confirmCancelJobTitle: 'क्या आप यह काम रद्द करना चाहते हैं?',
  confirmCancelJobBtn: 'हाँ, काम रद्द करें',
  keepJobBtn: 'काम चालू रखें',
  cancelledByWorkerLabel: 'मज़दूर ने वापस लिया',
  cancelledByEmployerLabel: 'दुकानदार ने रद्द किया',
  cancelledByEmployerBadge: 'नियोक्ता द्वारा काम रद्द किया गया',
  findSimilarNearbyBtn: 'पास के ऐसे ही काम खोजें',
  systemMsgEmployerCancelled: 'नियोक्ता ने यह काम रद्द कर दिया',
  systemMsgWorkerWithdrew: 'कामगार ने आवेदन वापस ले लिया',
  chatDisabledCancelled: 'यह काम या आवेदन रद्द होने के कारण चैट बंद है।',
  chatDisabledDeclined: 'यह आवेदन अस्वीकार होने के कारण चैट बंद है।',
  jobNotOpenForDecision: 'यह काम अब आवेदनों के लिए खुला नहीं है।',
  partialCancelRetryMsg: 'कुछ आवेदन अभी रद्द नहीं हो पाए। पूरा करने के लिए फिर से कोशिश करें।',
  retryCancelBtn: 'रद्द करना फिर से आज़माएँ',
  micBrowserFallbackHint: 'अगली बार दबाने पर ब्राउज़र की वॉइस पहचान का उपयोग होगा।',
  assistantLiveSyncedNote: 'जानकारी अपने आप नीचे फॉर्म में भर दी गई है। और जोड़ें या पूरा होने पर दबाएं।',
  assistantCancelEraseBtn: 'रद्द करें और जोड़ा हुआ मिटाएं',
  archiveJobBtn: 'आर्काइव',
  archivedJobsBtn: 'आर्काइव',
  archivedJobsTitle: 'आर्काइव किए गए काम (आपके द्वारा हटाए गए)',
  archivedJobsEmpty: 'अभी कोई काम आर्काइव नहीं है। किसी काम को छुपाने और बाद में देखने के लिए आर्काइव दबाएं।',
  restoreJobBtn: 'बोर्ड पर वापस लाएं',
  jobArchivedToast: '"{title}" आर्काइव में भेजा गया।',
  undoBtn: 'वापस लाएं',
  clearArchiveBtn: 'आर्काइव साफ करें',
  liveLocationRequiredBoardTitle: 'पास के काम देखने के लिए लाइव लोकेशन चालू करें',
  liveLocationRequiredBoardSub:
    'कामसेतु केवल आपकी वर्तमान GPS लोकेशन के 5 से 50 किमी के अंदर के स्थानीय काम दिखाता है। काम या पूरी जानकारी देखने के लिए लाइव लोकेशन की अनुमति दें।',
  gpsDeniedStrictMsg:
    'लाइव लोकेशन की अनुमति बंद है। ब्राउज़र की साइट सेटिंग में लोकेशन चालू करें और "फिर कोशिश करें" दबाएं।',
  gpsUnavailableStrictMsg:
    'आपकी लाइव GPS लोकेशन नहीं मिल सकी। कृपया डिवाइस की लोकेशन / GPS चालू करके फिर प्रयास करें।',
  retryLiveLocationBtn: 'लाइव लोकेशन फिर से आज़माएँ',
  liveLocationActiveBadge: 'लाइव GPS सत्यापित',
  postingRangeLabel: 'लाइव GPS से काम डालने की दूरी',
  liveLocationPostRequiredErr:
    'पहले अपनी लाइव GPS लोकेशन चालू करें। आप केवल अपनी लाइव लोकेशन के 5–50 किमी के अंदर ही काम डाल सकते हैं।',
  postLocationOutOfRangeErr:
    'यह जगह {dist} किमी दूर है, जो आपकी {km} किमी की लाइव लोकेशन सीमा से बाहर है। कृपया {km} किमी के अंदर की जगह चुनें।',
  verifiedLiveCityBadge: 'लाइव GPS शहर',
  withinMaxKmHint: 'अधिकतम 50 किमी',
  offlineBannerText: 'आप ऑफ़लाइन हैं — इस डिवाइस पर सहेजे गए आखिरी देखे गए काम दिखाए जा रहे हैं।',
  offlineLastViewedTitle: 'आखिरी देखे गए काम (ऑफ़लाइन)',
  offlineLastViewedSub: 'नए काम देखने, आवेदन करने या चैट करने के लिए इंटरनेट से जुड़ें।',
  offlineNoCachedJobs: 'इस डिवाइस पर अभी तक कोई हाल ही में देखा गया काम सहेजा नहीं गया है।',
  installAppBtn: 'ऐप इंस्टॉल करें',
  installIosTitle: 'फोन पर KaamSetu इंस्टॉल करें',
  installIosSteps: 'Safari में Share बटन दबाएं, फिर "Add to Home Screen" चुनें।',
  updateAvailableMsg: 'नया संस्करण उपलब्ध है — रीफ़्रेश करने के लिए टैप करें',
  refreshNowBtn: 'रीफ़्रेश करें',
  dismissBtn: 'हटाएं',
  setYourAreaTitle: 'काम देखने के लिए अपना इलाका सेट करें',
  setYourAreaSub:
    'अपने पास का काम देखने के लिए लाइव GPS चालू करें या अपना शहर, बाजार या 6 अंकों का पिन कोड खोजें।',
  searchAreaInputPlaceholder: 'शहर, बाजार या 6 अंकों का पिन कोड लिखें...',
  manualAreaActiveBadge: 'इलाका सेट है',
  useAnotherAreaBtn: 'दूसरा इलाका / पिन चुनें',
  showJobsWithoutLocationToggle: 'बिना लोकेशन वाले काम भी दिखाएं',
  showJobsWithoutLocationHint: 'पुराने काम जिनमें मैप पिन नहीं है',
  approximateLocationBanner: 'अनुमानित लोकेशन - कृपया मैप पर पक्का करें',
  approximateLocationSub:
    'यह पिन इलाके/पिन कोड केंद्र या AI से लगाया गया है। पोस्ट करने से पहले पिन को सही दुकान पर खिसकाएं या नीचे पक्का करें बटन दबाएं।',
  confirmMapPinBtn: 'मैप पर लोकेशन पक्का करें',
  locationConfirmedBadge: 'पिन पक्का हुआ',
  approximateBadge: 'अनुमानित',
  confirmApproximatePinErr:
    'पोस्ट करने से पहले कृपया मैप पर अनुमानित लोकेशन पिन को जांच कर पक्का करें।',
  areaNotFoundErr:
    'यह शहर, इलाका या पिन कोड नहीं मिला। कृपया सुझावों में से चुनें।',
  pasteMapsLinkLabel: 'Google Maps लिंक चिपकाएं',
  pasteMapsLinkPlaceholder: 'https://maps.app.goo.gl/... या Google Maps लिंक',
  resolveMapsLinkBtn: 'पिन लाएं',
  resolvingMapsLinkBtn: 'जाँच रहे हैं...',
  mapsLinkHint: 'लिंक कैसे लें: Google Maps खोलें, दुकान खोजें, Share दबाएं और यहाँ चिपकाएं।',
  mapsLinkNoCoordsErr:
    'इस लिंक में मैप की जगह (निर्देशांक) नहीं मिली। कृपया दुकान का सीधा Google Maps लिंक चिपकाएं या मैप पर पिन खिसकाएं।',
  mapsLinkResolvedNote: 'Google Maps लिंक से दुकान की पक्की जगह सेट हो गई है।',
  openInGoogleMapsBtn: 'Google Maps में खोलें',
  searchOnGoogleBtn: 'Google पर खोजें',
  mapTypeStreet: 'नक्शा',
  mapTypeSatellite: 'सैटेलाइट',
  neverPayBannerTitle: 'काम पाने के लिए कभी पैसे न दें',
  neverPayBannerSub:
    'कोई भी असली दुकानदार रजिस्ट्रेशन फीस, सिक्योरिटी या एडवांस UPI नहीं मांगता। पैसे मांगने वाले की तुरंत रिपोर्ट करें।',
  safetyRulesBtn: 'सुरक्षा नियम',
  reportBtn: 'रिपोर्ट करें',
  blockBtn: 'ब्लॉक करें',
  reportAndBlockTitle: 'रिपोर्ट या ब्लॉक करें',
  reportJobTitle: 'इस काम की रिपोर्ट करें',
  reportUserTitle: 'इस यूज़र की रिपोर्ट करें',
  reportReasonLabel: 'आप रिपोर्ट क्यों कर रहे हैं?',
  reportDetailsLabel: 'अतिरिक्त जानकारी (वैकल्पिक)',
  reportDetailsPlaceholder: 'क्या हुआ, संक्षेप में लिखें...',
  alsoBlockUserToggle: 'इस यूज़र को ब्लॉक करें और उनकी सभी पोस्ट व चैट छिपाएं',
  alsoHideJobToggle: 'यह काम मेरे बोर्ड से भी छिपाएं',
  submitReportBtn: 'रिपोर्ट भेजें',
  blockOnlyBtn: 'सिर्फ ब्लॉक करें',
  reportSubmittedMsg: 'रिपोर्ट दर्ज हो गई। काम्सेतु को सुरक्षित रखने के लिए धन्यवाद।',
  alreadyReportedMsg: 'आप इसकी रिपोर्ट पहले ही भेज चुके हैं।',
  blockedSuccessMsg: 'ब्लॉक किया गया और आपकी सूची से हटा दिया गया।',
  blockedListTitle: 'ब्लॉक किए गए खाते और छिपे काम',
  blockedListEmpty: 'कोई ब्लॉक खाता या छिपा हुआ काम नहीं है।',
  unblockBtn: 'अनब्लॉक करें',
  unhideJobBtn: 'फिर से दिखाएं',
  signInReasonReport: 'रिपोर्ट या ब्लॉक करने के लिए साइन इन करें।',
  confirmBlockUserBtn: 'यूज़र ब्लॉक करें',
  privacyPolicyLink: 'प्राइवेसी पॉलिसी',
  termsOfUseLink: 'नियम और शर्तें',
  dpdpConsentCheckbox:
    'मैं प्राइवेसी पॉलिसी और शर्तों से सहमत हूँ, और DPDP Act 2023 के तहत अपनी प्रोफ़ाइल जानकारी के उपयोग की सहमति देता/देती हूँ।',
  dpdpConsentRequiredErr: 'आगे बढ़ने से पहले कृपया प्राइवेसी पॉलिसी और सहमति बॉक्स चुनें।',
  dpdpConsentedStatus: 'DPDP सहमति दर्ज है',
  legalPrivacyTitle: 'प्राइवेसी पॉलिसी (DPDP Act 2023)',
  legalTermsTitle: 'उपयोग की शर्तें और सुरक्षा नियम',
  legalPrivacySections: [
    {
      heading: '1. हम कौन-सी जानकारी लेते हैं',
      body: 'KaamSetu केवल आपका नाम, भूमिका (कामगार या दुकानदार), शहर/इलाका, भाषा और कौशल लेता है ताकि पास के काम और मददगार जुड़ सकें।',
    },
    {
      heading: '2. फोन नंबर और ईमेल सुरक्षा',
      body: 'आपका निजी ईमेल और फोन केवल आपके वॉल्ट में सुरक्षित रहता है। दुकान का संपर्क नंबर केवल लॉगिन किए यूज़र को दिखता है जब दुकानदार इसकी अनुमति दे।',
    },
    {
      heading: '3. कामगार की लाइव लोकेशन निजी रहती है',
      body: 'आपकी लाइव GPS लोकेशन या खोजा गया पिन केवल ब्राउज़र में दूरी गिनने के लिए रहता है और डेटाबेस में सेव नहीं होता।',
    },
    {
      heading: '4. DPDP Act 2023 के तहत आपके अधिकार',
      body: 'आप अपनी प्रोफ़ाइल कभी भी देख, बदल या हटा सकते हैं, गलत खातों को ब्लॉक कर सकते हैं और डेटा हटाने का अनुरोध कर सकते हैं।',
    },
  ],
  legalTermsSections: [
    {
      heading: '1. बिना शुल्क का मंच (Zero-Fee)',
      body: 'KaamSetu कामगारों और दुकानदारों के लिए मुफ़्त है। किसी से रजिस्ट्रेशन फीस, जमानत या एडवांस पैसे मांगना सख्त मना है।',
    },
    {
      heading: '2. सही काम और सही पगार',
      body: 'दुकानदार सही तारीख, समय, काम की जगह और पगार लिखें। स्पैम रोकने के लिए 24 घंटे में अधिकतम 5 पोस्ट की सीमा है।',
    },
    {
      heading: '3. सम्मानजनक व्यवहार और रेटिंग',
      body: 'दोनों पक्ष सम्मान से बात करें और तय समय का पालन करें या ऐप में स्पष्ट रद्द करें। काम पूरा होने के बाद सच्ची रेटिंग दें।',
    },
  ],
  grievanceNote: 'डेटा सहायता: {email} · प्रोफ़ाइल में कभी भी जानकारी बदलें।',
  requestDeletionBtn: 'खाता हटाने का अनुरोध करें',
  requestDeletionTitle: 'खाता हटाने का अनुरोध करें',
  requestDeletionConfirmSub:
    'DPDP अधिनियम 2023 के तहत आपका खाता हटाने का अनुरोध दर्ज किया जाएगा।',
  deletionReasonLabel: 'कारण (वैकल्पिक)',
  deletionReasonPlaceholder: 'जैसे: अब काम की तलाश नहीं है',
  confirmDeletionBtn: 'अनुरोध दर्ज करें',
  deletionRequestedBadge: 'खाता हटाने का अनुरोध दर्ज हो गया',
  deletionRequestedDesc:
    'आपका खाता हटाने का अनुरोध सेव हो गया है। सहायता के लिए {email} पर लिखें।',
  deletionSignOutBtn: 'अभी लॉग आउट करें',
  markWorkCompletedBtn: 'काम पूरा हुआ',
  rateShopkeeperBtn: 'दुकानदार को रेट करें',
  rateWorkerBtn: 'कामगार को रेट करें',
  ratingModalTitle: 'काम का अनुभव रेट करें',
  ratingStarsLabel: '1 से 5 स्टार चुनें',
  ratingQuickTagsLabel: 'त्वरित टैग (अधिकतम 4 चुनें)',
  ratingCommentLabel: 'छोटी टिप्पणी (वैकल्पिक)',
  ratingCommentPlaceholder: 'जैसे: काम के बाद समय पर पैसे मिले...',
  submitRatingBtn: 'रेटिंग सेव करें',
  ratingStarsRequiredErr: 'सेव करने से पहले कृपया 1 से 5 स्टार चुनें।',
  ratingSubmittedBadge: 'रेटेड',
  myRatingsTitle: 'मेरी रेटिंग और फीडबैक',
  noRatingsYet: 'अभी तक कोई रेटिंग नहीं मिली है।',
  ratingCountLabel: 'रेटिंग',
  newEmployerLabel: 'नया',
  statusHidden: 'छिपाया गया (रिपोर्ट)',
  ratingAfterWorkDateNote: 'काम की तारीख बीतने के बाद रेटिंग खुलेगी',
  reportAutoHiddenMsg: 'रिपोर्ट सेव हुई। 3 अलग-अलग रिपोर्ट के बाद इसे सार्वजनिक सूची से छिपा दिया गया।',
  deletionCompletedBadge: 'डेटा हटाया गया और चैट/रेटिंग गुमनाम की गईं',
  ownerReviewBtn: 'मालिक समीक्षा',
  ownerReviewTitle: 'मालिक मॉडरेशन और गोपनीयता समीक्षा',
  ownerReviewSub: '3 रिपोर्ट के बाद छिपे आइटम और खाता हटाने के अनुरोध देखें।',
  ownerReportsTab: 'रिपोर्ट किए गए आइटम',
  ownerDeletionsTab: 'खाता हटाने के अनुरोध',
  ownerNoReportedItems: 'अभी कोई रिपोर्ट किया गया काम या उपयोगकर्ता नहीं है।',
  ownerHiddenBadge: 'सार्वजनिक सूची से छिपा हुआ',
  ownerDismissUnhideBtn: 'खारिज करें और वापस दिखाएं',
  ownerKeepHiddenBtn: 'छिपा रखें',
  ownerRestoredSuccessMsg: 'रिपोर्ट खारिज की गईं और आइटम फिर दिखाया गया।',
  ownerKeptHiddenSuccessMsg: 'आइटम सार्वजनिक सूची से छिपा रखा गया।',
  ownerAuthDeleteNote:
    'प्रोसेस बटन से Firestore प्रोफ़ाइल, निजी जानकारी, सेव किए काम हटते हैं और चैट व रेटिंग गुमनाम होती हैं। इसके बाद Firebase Console -> Authentication -> Users से लॉगिन खाता हटाएं।',
  ownerNoDeletionRequests: 'अभी कोई खाता हटाने का अनुरोध नहीं है।',
  ownerProcessDeletionBtn: 'डेटा हटाएं और गुमनाम करें',
  ownerDeletionProcessedMsg: 'उपयोगकर्ता डेटा हटाया गया और चैट/रेटिंग गुमनाम की गईं।',
  ratingTags: {
    on_time_pay: 'समय पर भुगतान',
    clear_work: 'स्पष्ट काम',
    respectful: 'सम्मानजनक व्यवहार',
    safe_workplace: 'सुरक्षित जगह',
    fair_wage: 'सही पगार',
    late_pay: 'देरी से भुगतान',
    unclear_work: 'अस्पष्ट काम',
    punctual: 'समय का पाबंद',
    hardworking: 'मेहनती',
    polite: 'विनम्र',
    skilled: 'कुशल',
    reliable: 'भरोसेमंद',
  },
  reportReasons: {
    advance_fee_scam: 'पैसे या एडवांस फीस मांग रहा है',
    fake_job: 'नकली या गलत काम की पोस्ट',
    abusive_behavior: 'अभद्र व्यवहार',
    harassment: 'परेशान करना / स्पैम कॉल',
    wrong_info: 'गलत पगार या गलत जगह',
    spam: 'स्पैम / बार-बार पोस्ट',
    other: 'अन्य सुरक्षा समस्या',
  },
  schedules: {
    today: 'आज',
    tomorrow: 'कल',
    day_after: 'परसों',
    specific_date: 'तारीख / त्योहार का दिन',
    date_range: 'कई दिनों का काम (तारीख से तारीख)',
  },
  wageTypes: {
    daily: 'प्रति दिन',
    hourly: 'प्रति घंटा',
    monthly: 'प्रति माह',
    festival: 'त्योहार / 1 दिन तय',
  },
  categories: {
    shop_helper: 'दुकान मददगार',
    loading: 'सामान उतारना-चढ़ाना',
    delivery: 'लोकल डिलीवरी',
    cleaning: 'दुकान सफाई',
    festival_staff: 'त्योहार / इवेंट स्टाफ',
    sales: 'बिक्री काउंटर मदद',
    packaging: 'पैकिंग और छंटाई',
    kitchen: 'रसोई / चाय मददगार',
    security: 'चौकीदार / गार्ड',
    other: 'अन्य स्थानीय काम',
  },
};

const mr: TranslationDict = {
  ...en,
  navFindWork: 'काम शोधा',
  navHireHelpers: 'मदतनीस हवा',
  navHowItWorks: 'हे कसे चालते',
  navSafety: 'सुरक्षा',
  navWorkBoard: 'कामाची यादी',
  navPostWork: 'काम टाका',
  navMyActivity: 'माझी कामे',
  navMessages: 'चॅट संदेश',
  signIn: 'लॉग इन',
  signOut: 'लॉग आउट',
  heroTitle: 'दैनंदिन काम आणि दुकानातील मदतनीस, काही मिनिटांत जोडा.',
  heroSubtitle:
    'तुमच्या शहरातील रोजंदारी, तासावर, मासिक किंवा सणासुदीचे काम स्पष्ट वेतनासह पहा—किंवा दुकानासाठी काम पोस्ट करून थेट फोन किंवा चॅट करा.',
  iNeedWorkBtn: 'मला काम हवे आहे (कामगार)',
  iOfferWorkBtn: 'मला मदतनीस हवा आहे (दुकानदार)',
  callShopper: 'कॉल करा',
  chatNow: 'चॅट करा',
  applyNow: 'कामासाठी अर्ज करा',
  publishJobBtn: 'काम प्रसिद्ध करा',
  preferredCategoryLabel: 'मुख्य कामाचा प्रकार',
  aiQuickFillTitle: 'बोलून किंवा लिहून फॉर्म भरा',
  aiQuickFillSub: 'तुमच्या भाषेत काम बोला किंवा लिहा—खालील फॉर्म आपोआप भरेल.',
  aiQuickFillPlaceholder: 'उदा. उद्या सकाळी ३ माणसे हवीत, गोदामात सामान उतरवायचे, ६०० रुपये',
  aiFillFormBtn: 'फॉर्म भरा',
  aiFillingBtn: 'भरत आहे...',
  aiSpeakBtn: 'बोला',
  aiStopSpeakBtn: 'थांबा',
  aiSpeechUnsupported: 'या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही. कृपया टाइप करा.',
  aiCheckWageBtn: 'योग्य मजुरी तपासा',
  aiCheckingWageBtn: 'तपासत आहे...',
  aiWageLowBadge: 'नेहमीपेक्षा कमी मजुरीची सूचना',
  aiWageFairBadge: 'योग्य स्थानिक मजुरी',
  aiWageHighBadge: 'सरासरीपेक्षा जास्त मजुरी',
  aiTranslateBtn: 'भाषांतर करा',
  aiTranslatingBtn: 'भाषांतर होत आहे...',
  aiShowOriginalBtn: 'मूळ मजकूर पहा',
  aiAutoTranslateToggle: 'कामे आपोआप भाषांतरित करा',
  aiProfileAssistTitle: 'बोलून किंवा लिहून माहिती भरा',
  aiProfileAssistPlaceholder: 'उदा. मी दादर मार्केटमध्ये पॅकिंग आणि डिलिव्हरीचे काम करतो',
  aiExtractProfileBtn: 'कौशल्ये आणि भाग भरा',
  staySafeTitle: 'सुरक्षित राहा',
  staySafeBullet1: 'काम मिळवण्यासाठी कधीही पैसे, नोंदणी शुल्क किंवा आगाऊ रक्कम देऊ नका.',
  staySafeBullet2: 'तुमचा UPI पिन, ATM पिन किंवा बँक OTP कोणालाही सांगू नका.',
  staySafeBullet3: 'काम सुरू करण्यापूर्वी दिवसा गर्दीच्या सार्वजनिक ठिकाणी भेटा.',
  staySafeBullet4: 'पगार आणि कामाचे तास आधी चॅटमध्ये पक्के ठरवून घ्या.',
  aiManualFallbackNote: 'AI प्रतिसाद न मिळाल्यास तुम्ही सर्व माहिती स्वतः भरू शकता.',
  workLocationTitle: 'कामाचे ठिकाण (आवश्यक)',
  workLocationSub: 'जवळच्या कामगारांना शोधण्यासाठी दुकानाचे किंवा कामाचे अचूक ठिकाण निवडा.',
  useMyLocationBtn: 'माझे सध्याचे ठिकाण वापरा',
  locatingBtn: 'ठिकाण शोधत आहे...',
  searchAddressPlaceholder: 'बाजार, रस्ता किंवा शहर लिहा (उदा. दादर, मुंबई)',
  findOnMapBtn: 'नकाशावर शोधा',
  dragPinHint: 'अचूक ठिकाणासाठी नकाशावर टॅप करा किंवा पिन सरकवा.',
  locationRequiredErr: 'प्रसिद्ध करण्यापूर्वी नकाशावर कामाचे ठिकाण निवडा.',
  nearMeTitle: 'माझ्या जवळ',
  useLiveLocationBtn: 'माझे थेट लोकेशन वापरा',
  showAllJobsBtn: 'सर्व दाखवा',
  radiusKm: 'किमी',
  listViewBtn: 'यादी',
  mapViewBtn: 'नकाशा',
  kmAway: 'किमी दूर',
  getDirectionsBtn: 'दिशा पहा',
  locationNotSet: 'ठिकाण दिलेले नाही',
  manualAreaFallback: 'जवळचे काम पाहण्यासाठी तुमचा भाग किंवा शहर लिहा',
  setAreaBtn: 'भाग निवडा',
  gpsDeniedMsg: 'लोकेशन परवानगी नाकारली आहे. पुढे जाण्यासाठी ब्राउझर सेटिंग्जमध्ये थेट GPS सुरू करा.',
  gpsUnavailableMsg: 'GPS लोकेशन मिळाले नाही. कृपया डिव्हाइस लोकेशन सुरू करून पुन्हा प्रयत्न करा.',
  noWorkWithinRadius: '{radius} किमी मध्ये कोणतेही काम सापडले नाही.',
  widenRadiusBtn: '{nextRadius} किमी पहा',
  signedOutBannerTitle: 'अर्ज करण्यासाठी मोफत खाते तयार करा',
  signedOutBannerSub:
    'जवळचे काम, अंतर आणि नकाशा लॉग इन न करता पहा. अर्ज, चॅट, फोन नंबर पाहणे, सेव्ह करणे किंवा काम पोस्ट करण्यासाठी लॉग इन करा.',
  createFreeAccountBtn: 'मोफत खाते तयार करा',
  signInReasonApply: 'या कामासाठी अर्ज करण्यासाठी लॉग इन करा',
  signInReasonChat: 'दुकानदाराशी चॅट करण्यासाठी लॉग इन करा',
  signInReasonCall: 'फोन नंबर पाहण्यासाठी आणि कॉल करण्यासाठी लॉग इन करा',
  signInReasonSave: 'हे काम सेव्ह करण्यासाठी लॉग इन करा',
  signInReasonPost: 'काम पोस्ट करण्यासाठी लॉग इन करा',
  signInReasonActivity: 'तुमची कामे आणि अर्ज पाहण्यासाठी लॉग इन करा',
  signInReasonMessages: 'तुमचे संदेश पाहण्यासाठी लॉग इन करा',
  signInToSeePhone: 'फोन नंबर पाहण्यासाठी लॉग इन करा',
  viewPhoneBtn: 'नंबर पहा',
  saveJobBtn: 'सेव्ह करा',
  savedJobBtn: 'सेव्ह केले',
  viewDetailsBtn: 'संपूर्ण माहिती',
  closeBtn: 'बंद करा',
  verifyPhoneToPublish: 'हे काम प्रसिद्ध करण्यासाठी तुमचा फोन नंबर (OTP) तपासा',
  draftSavedNote: 'तुमचा मसुदा या डिव्हाइसवर आपोआप सेव्ह झाला आहे',
  clearDraftBtn: 'मसुदा पुसा',
  signInForAiBtn: 'बोलून व AI मदतीसाठी लॉग इन करा (तुमचा मसुदा सुरक्षित राहील)',
  publishedSuccessTitle: 'तुमचे काम प्रसिद्ध झाले आहे!',
  publishedSuccessSub: 'जवळचे कामगार आता तुमची मजुरी, वेळ आणि दुकानाची माहिती पाहू शकतात.',
  viewMyPostsBtn: 'माझी पोस्ट केलेली कामे पहा',
  backToWorkBoardBtn: 'कामाच्या यादीत पहा',
  postAnotherJobBtn: 'दुसरे काम टाका',
  dailyJobLimitReached:
    'दैनिक मर्यादा पूर्ण झाली: तुम्ही २४ तासांत जास्तीत जास्त ५ कामे पोस्ट करू शकता. जुनी कामे "माझी कामे" मध्ये पहा.',
  dailyLimitCounter: 'आजच्या पोस्ट: {used} / {max}',
  firstTimeRegTitle: 'पहिली नोंदणी · फोन नंबर आवश्यक आहे',
  firstTimeRegSub:
    'स्वागत आहे! तुमचा फोन नंबर, नाव आणि शहर एकदाच सेव्ह करा म्हणजे पुढील लॉग इन त्वरित होईल.',
  returningWelcomeTitle: 'पुन्हा स्वागत आहे, {name}',
  firstTimeWelcomeTitle: 'नोंदणी सेव्ह झाली, {name}',
  signedInDashboardSub:
    'तुमची माहिती आणि फोन नंबर सेव्ह आहे. खाली काम, अर्ज किंवा भरती बंद करण्याचे पर्याय पहा.',
  completePhoneRequiredErr: 'नोंदणी पूर्ण करण्यासाठी किमान ७ अंकी वैध फोन नंबर टाका.',
  cancelRegistrationBtn: 'रद्द करा आणि साइन इन थांबवा',
  editProfilePhoneBtn: 'प्रोफाइल आणि फोन',
  closeRecruitmentBtn: 'भरती बंद करा (गरज पूर्ण झाली)',
  reopenRecruitmentBtn: 'भरती पुन्हा सुरू करा',
  closePermanentlyBtn: 'कायमचे बंद करा',
  recruitmentClosedBadge: 'भरती बंद · गरज पूर्ण झाली',
  multiPayFilterHint: 'पगाराचा प्रकार (एक किंवा अनेक निवडा):',
  assistantTitle: 'कामसेतू फॉर्म असिस्टंट',
  assistantSub:
    'फॉर्म भरताना अडचण येत आहे का? बोलून किंवा टाइप करून सांगा—असिस्टंट सर्व माहिती आपोआप भरेल.',
  openVoiceAssistantBtn: 'व्हॉइस असिस्टंट उघडा (ऑटो-फिल)',
  assistantSpeakHint: 'काम, पगार, वेळ, शहर, दुकानाचे नाव किंवा फोन नंबर सांगा...',
  assistantApplyFormBtn: 'फॉर्ममध्ये भरा',
  assistantListeningLabel: 'ऐकत आहे...',
  assistantProcessingLabel: 'समजून घेत आहे...',
  assistantReadAloudOn: 'आवाज सुरू आहे',
  assistantReadAloudOff: 'आवाज बंद आहे',
  assistantMissingFields: 'अजून आवश्यक माहिती:',
  assistantCompleteMsg: 'सर्व मुख्य माहिती तयार आहे! फॉर्म भरण्यासाठी खाली दाबा.',
  assistantSample1:
    'उद्या अंधेरी मुंबईत शर्मा किराणा दुकानासाठी 2 मदतनीस हवे आहेत, रोज 700 रुपये, सकाळी 9 ते संध्याकाळी 7, फोन 9876543210',
  assistantSample2:
    'दिवाळी पॅकिंगसाठी दिल्ली करोल बाग येथे 4 कामगार हवे आहेत, 800 रुपये रोज',
  assistantSampleProfile1:
    'माझे नाव रमेश यादव आहे, मला पुणे कोथरूडमध्ये डिलिव्हरी व लोडिंगचे काम हवे आहे, फोन 9822011223',
  listenJobBtn: 'ऐका',
  listeningAudioBtn: 'वाजत आहे...',
  micBlockedTestingHint:
    'या टेस्टिंग/प्रीव्ह्यूमध्ये माइक परवानगी बंद आहे. ब्राउझरमध्ये परवानगी द्या किंवा खाली टाइप करा / नमुना निवडा.',
  savedOnlyFilterBtn: 'फक्त सेव्ह केलेले',
  sampleDataBannerBtn: 'टेस्टिंगसाठी नमुना कामे पहा',
  sampleDataActiveNote:
    'अंतर, फिल्टर आणि नकाशा तपासण्यासाठी नमुना टेस्ट डेटा दाखवला आहे.',
  sampleBadge: 'नमुना टेस्ट काम',
  seedRealTestJobsBtn: 'डेटाबेसमध्ये 4 टेस्ट कामे जोडा',
  quickPickCityLabel: 'झटपट शहर निवडा:',
  subCategoryField: 'कामाचा उप-प्रकार',
  shiftPresetField: 'कामाची वेळ निवडा',
  customOptionLabel: 'स्वतः वेळ लिहा',
  numberOfDaysField: 'किती दिवसांचे काम आहे?',
  endDateField: 'शेवटची तारीख',
  daysCountSuffix: 'दिवस',
  totalMultiDayBudget: '{days} दिवसांचे एकूण वेतन: ₹{total}',
  pincodeField: 'पिन कोड (6 अंक)',
  pincodePlaceholder: 'उदा. 829122 किंवा 400058',
  cityDropdownLabel: 'शहर निवडा (यादी)',
  localityDropdownLabel: 'बाजार / भाग निवडा',
  selectCityOption: '-- शहर निवडा --',
  selectLocalityOption: '-- बाजार / भाग निवडा --',
  recentUsedLabel: 'मागील वेळी वापरलेले',
  useLastShopBtn: 'मागील दुकान व ठिकाण भरा',
  placeSuggestionsHint: 'जुळणारी भारतीय ठिकाणे (अधिक अचूकतेसाठी पुढे लिहा):',
  applyFairWageBtn: 'योग्य दर ₹{amount} वापरा',
  recenterGpsBtn: 'माझ्या GPS वर या',
  workerModeBadge: 'कामगार मोड · काम शोधा',
  shopperModeBadge: 'दुकानदार मोड · मदतनीस ठेवा',
  switchToWorkerBtn: 'कामगार मोडमध्ये जा',
  switchToShopperBtn: 'दुकानदार मोडमध्ये जा',
  withinRadiusLabel: '{km} किमी आत',
  allDistancesOption: 'सर्व अंतर',
  addToGoogleCalendarBtn: 'Google Calendar मध्ये जोडा',
  payBasisFilterLabel: 'पगाराचा प्रकार',
  workTypeFilterLabel: 'कामाचा प्रकार',
  whenFilterLabel: 'कामाची तारीख',
  selectLocalityFromPin: 'PIN {pin} मधील परिसर निवडा',
  pinAreaOnMapBtn: 'नकाशावर ठिकाण लावा',
  locationStrictNote: '{area} पासून {km} किमी मधीलच कामे दिसत आहेत',
  setLocationToSeeWorkTitle: 'जवळचे काम पाहण्यासाठी तुमचा भाग, शहर किंवा GPS निवडा',
  changeAreaBtn: 'परिसर / शहर बदला',
  withdrawBtn: 'अर्ज मागे घ्या',
  withdrawnBadge: 'मागे घेतलेला',
  cancelJobBtn: 'काम रद्द करा',
  statusCancelled: 'रद्द केले',
  cancelReasonField: 'कारण (ऐच्छिक)',
  cancelReasonPlaceholder: 'उदा. कामाचे नियोजन बदलले किंवा दुसरीकडे काम मिळाले',
  confirmWithdrawTitle: 'हा अर्ज मागे घ्यायचा का?',
  confirmWithdrawBtn: 'होय, मागे घ्या',
  keepApplicationBtn: 'अर्ज राहू द्या',
  confirmCancelJobTitle: 'हे काम रद्द करायचे का?',
  confirmCancelJobBtn: 'होय, काम रद्द करा',
  keepJobBtn: 'काम चालू ठेवा',
  cancelledByWorkerLabel: 'कामगाराने मागे घेतले',
  cancelledByEmployerLabel: 'दुकानदाराने रद्द केले',
  cancelledByEmployerBadge: 'मालकाने काम रद्द केले',
  findSimilarNearbyBtn: 'जवळचे असेच काम शोधा',
  systemMsgEmployerCancelled: 'मालकाने हे काम रद्द केले आहे',
  systemMsgWorkerWithdrew: 'कामगाराने अर्ज मागे घेतला',
  chatDisabledCancelled: 'हे काम किंवा अर्ज रद्द झाल्यामुळे चॅट बंद आहे.',
  chatDisabledDeclined: 'हा अर्ज नाकारला गेल्यामुळे चॅट बंद आहे.',
  jobNotOpenForDecision: 'हे काम आता अर्जांसाठी खुले नाही.',
  partialCancelRetryMsg: 'काही अर्ज अजून रद्द झाले नाहीत. पूर्ण करण्यासाठी पुन्हा प्रयत्न करा.',
  retryCancelBtn: 'पुन्हा रद्द करण्याचा प्रयत्न करा',
  micBrowserFallbackHint: 'पुढच्या टॅपसाठी ब्राउझरची व्हॉइस ओळख वापरली जाईल.',
  assistantLiveSyncedNote: 'माहिती खालील बॉक्समध्ये आपोआप भरली आहे. आणखी तपशील जोडा किंवा पूर्ण दाबा.',
  assistantCancelEraseBtn: 'रद्द करा आणि जोडलेले पुसा',
  archiveJobBtn: 'संग्रहित करा',
  archivedJobsBtn: 'संग्रहित',
  archivedJobsTitle: 'संग्रहित कामे (तुम्ही काढलेली)',
  archivedJobsEmpty: 'अजून कोणतेही काम संग्रहित नाही. लपवण्यासाठी व नंतर तपासण्यासाठी कार्डवर संग्रहित दाबा.',
  restoreJobBtn: 'पुन्हा यादीत आणा',
  jobArchivedToast: '"{title}" संग्रहित यादीत हलवले.',
  undoBtn: 'मागे घ्या',
  clearArchiveBtn: 'संग्रह रिकामा करा',
  liveLocationRequiredBoardTitle: 'जवळचे काम पाहण्यासाठी थेट लोकेशन सुरू करा',
  liveLocationRequiredBoardSub:
    'कामसेतू फक्त तुमच्या सध्याच्या GPS ठिकाणापासून 5 ते 50 किमी मधील स्थानिक कामे दाखवतो. कामे किंवा तपशील पाहण्यासाठी थेट लोकेशनची परवानगी द्या.',
  gpsDeniedStrictMsg:
    'थेट लोकेशन परवानगी बंद आहे. ब्राउझर सेटिंग्जमध्ये लोकेशन परवानगी द्या आणि पुन्हा प्रयत्न करा.',
  gpsUnavailableStrictMsg:
    'तुमचे थेट GPS ठिकाण वाचता आले नाही. कृपया डिव्हाइस लोकेशन / GPS सुरू करून पुन्हा प्रयत्न करा.',
  retryLiveLocationBtn: 'थेट लोकेशन पुन्हा तपासा',
  liveLocationActiveBadge: 'थेट GPS प्रमाणित',
  postingRangeLabel: 'थेट GPS पासून काम टाकण्याची मर्यादा',
  liveLocationPostRequiredErr:
    'आधी तुमचे थेट GPS लोकेशन सुरू करा. तुम्ही फक्त तुमच्या थेट ठिकाणाच्या 5–50 किमी आतच काम टाकू शकता.',
  postLocationOutOfRangeErr:
    'हे ठिकाण {dist} किमी दूर आहे, जे तुमच्या {km} किमी थेट लोकेशन मर्यादेबाहेर आहे. कृपया {km} किमी आतले ठिकाण निवडा.',
  verifiedLiveCityBadge: 'थेट GPS शहर',
  withinMaxKmHint: 'कमाल 50 किमी',
  offlineBannerText: 'तुम्ही ऑफलाइन आहात — या डिव्हाइसवर जतन केलेली शेवटची पाहिलेली कामे दाखवत आहोत.',
  offlineLastViewedTitle: 'शेवटची पाहिलेली कामे (ऑफलाइन)',
  offlineLastViewedSub: 'नवीन जवळची कामे पाहण्यासाठी, अर्ज करण्यासाठी किंवा चॅटसाठी इंटरनेट सुरू करा.',
  offlineNoCachedJobs: 'या डिव्हाइसवर अद्याप कोणतीही नुकतीच पाहिलेली कामे जतन केलेली नाहीत.',
  installAppBtn: 'अ‍ॅप इंस्टॉल करा',
  installIosTitle: 'फोनवर KaamSetu इंस्टॉल करा',
  installIosSteps: 'Safari मधील Share बटणावर टॅप करा आणि नंतर "Add to Home Screen" निवडा.',
  updateAvailableMsg: 'नवीन आवृत्ती उपलब्ध आहे — रीफ्रेश करण्यासाठी टॅप करा',
  refreshNowBtn: 'रीफ्रेश करा',
  dismissBtn: 'बंद करा',
  setYourAreaTitle: 'कामे पाहण्यासाठी तुमचा परिसर निवडा',
  setYourAreaSub:
    'जवळची कामे पाहण्यासाठी थेट GPS सुरू करा किंवा तुमचे शहर, बाजार किंवा 6-अंकी पिन कोड शोधा.',
  searchAreaInputPlaceholder: 'शहर, बाजार किंवा 6-अंकी पिन कोड शोधा...',
  manualAreaActiveBadge: 'परिसर निवडला आहे',
  useAnotherAreaBtn: 'दुसरा परिसर / पिन निवडा',
  showJobsWithoutLocationToggle: 'लोकेशन नसलेली कामेही दाखवा',
  showJobsWithoutLocationHint: 'मॅप पिन नसलेली जुनी कामे समाविष्ट करा',
  approximateLocationBanner: 'अंदाजे ठिकाण - कृपया मॅपवर पक्के करा',
  approximateLocationSub:
    'हा पिन भाग/पिन कोड केंद्र किंवा AI वरून अंदाजे लावला आहे. काम पोस्ट करण्यापूर्वी पिन अचूक दुकानावर हलवा किंवा खाली पुष्टी करा दाबा.',
  confirmMapPinBtn: 'मॅपवर पिन पक्का करा',
  locationConfirmedBadge: 'पिन पक्का झाला',
  approximateBadge: 'अंदाजे',
  confirmApproximatePinErr:
    'प्रकाशित करण्यापूर्वी कृपया मॅपवरील अंदाजे पिन तपासा आणि पक्का करा.',
  areaNotFoundErr:
    'ते शहर, परिसर किंवा पिन कोड सापडला नाही. कृपया यादीतून निवडा.',
  pasteMapsLinkLabel: 'Google Maps लिंक पेस्ट करा',
  pasteMapsLinkPlaceholder: 'https://maps.app.goo.gl/... किंवा Google Maps लिंक',
  resolveMapsLinkBtn: 'पिन आणा',
  resolvingMapsLinkBtn: 'तपासत आहे...',
  mapsLinkHint: 'लिंक कशी मिळवावी: Google Maps उघडा, दुकान शोधा, Share टॅप करा आणि येथे पेस्ट करा.',
  mapsLinkNoCoordsErr:
    'त्या लिंकमध्ये नकाशाचे निर्देशांक सापडले नाहीत. कृपया थेट Google Maps दुकानाची लिंक पेस्ट करा किंवा मॅपवर पिन सरकवा.',
  mapsLinkResolvedNote: 'Google Maps लिंकवरून अचूक ठिकाण पिन केले आहे.',
  openInGoogleMapsBtn: 'Google Maps मध्ये उघडा',
  searchOnGoogleBtn: 'Google वर शोधा',
  mapTypeStreet: 'नकाशा',
  mapTypeSatellite: 'सॅटेलाइट',
  neverPayBannerTitle: 'काम मिळवण्यासाठी कधीही पैसे देऊ नका',
  neverPayBannerSub:
    'कोणताही खरा दुकानदार नोंदणी शुल्क, अनामत किंवा अ‍ॅडव्हान्स UPI मागत नाही. पैसे मागणाऱ्याची लगेच तक्रार करा.',
  safetyRulesBtn: 'सुरक्षा नियम',
  reportBtn: 'तक्रार करा',
  blockBtn: 'ब्लॉक करा',
  reportAndBlockTitle: 'तक्रार किंवा ब्लॉक करा',
  reportJobTitle: 'या कामाची तक्रार करा',
  reportUserTitle: 'या वापरकर्त्याची तक्रार करा',
  reportReasonLabel: 'तक्रारीचे कारण निवडा',
  reportDetailsLabel: 'अधिक माहिती (ऐच्छिक)',
  reportDetailsPlaceholder: 'काय घडले ते थोडक्यात लिहा...',
  alsoBlockUserToggle: 'या वापरकर्त्याला ब्लॉक करा आणि त्यांच्या सर्व पोस्ट व चॅट लपवा',
  alsoHideJobToggle: 'हे काम माझ्या यादीतूनही लपवा',
  submitReportBtn: 'तक्रार पाठवा',
  blockOnlyBtn: 'फक्त ब्लॉक करा',
  reportSubmittedMsg: 'तक्रार नोंदवली आहे. काम्सेतु सुरक्षित ठेवल्याबद्दल धन्यवाद.',
  alreadyReportedMsg: 'तुम्ही याची तक्रार आधीच नोंदवली आहे.',
  blockedSuccessMsg: 'ब्लॉक केले आणि तुमच्या यादीतून लपवले.',
  blockedListTitle: 'ब्लॉक केलेली खाती आणि लपवलेली कामे',
  blockedListEmpty: 'कोणतेही ब्लॉक केलेले खाते किंवा लपवलेले काम नाही.',
  unblockBtn: 'अनब्लॉक करा',
  unhideJobBtn: 'पुन्हा दाखवा',
  signInReasonReport: 'तक्रार किंवा ब्लॉक करण्यासाठी साइन इन करा.',
  confirmBlockUserBtn: 'वापरकर्ता ब्लॉक करा',
  privacyPolicyLink: 'गोपनीयता धोरण',
  termsOfUseLink: 'वापराच्या अटी',
  dpdpConsentCheckbox:
    'मी गोपनीयता धोरण आणि अटींशी सहमत आहे आणि DPDP Act 2023 अंतर्गत माझ्या प्रोफाइल डेटाच्या वापरास संमती देतो/देते.',
  dpdpConsentRequiredErr: 'पुढे जाण्यासाठी कृपया गोपनीयता धोरण आणि संमती बॉक्स निवडा.',
  dpdpConsentedStatus: 'DPDP संमती नोंदवली आहे',
  legalPrivacyTitle: 'गोपनीयता धोरण (DPDP Act 2023)',
  legalTermsTitle: 'वापराच्या अटी आणि सुरक्षा नियम',
  legalPrivacySections: [
    {
      heading: '1. आम्ही कोणता डेटा गोळा करतो',
      body: 'KaamSetu फक्त तुमचे नाव, भूमिका (कामगार किंवा दुकानदार), शहर/परिसर, भाषा आणि कौशल्ये गोळा करतो जेणेकरून स्थानिक काम जोडता येईल.',
    },
    {
      heading: '2. फोन नंबर आणि ईमेल संरक्षण',
      body: 'तुमचा वैयक्तिक ईमेल आणि फोन नंबर खाजगी तिजोरीत सुरक्षित राहतो. कामाचा फोन फक्त साइन-इन केलेल्या वापरकर्त्यांना आणि परवानगी असल्यासच दिसतो.',
    },
    {
      heading: '3. कामगाराचे थेट लोकेशन खाजगी राहते',
      body: 'तुमचे थेट GPS किंवा शोधलेला पिन कोड फक्त ब्राउझरमध्ये अंतर मोजण्यासाठी वापरला जातो आणि डेटाबेसमध्ये सेव्ह केला जात नाही.',
    },
    {
      heading: '4. DPDP Act 2023 अंतर्गत हक्क',
      body: 'तुम्ही तुमचा डेटा कधीही पाहू, बदलू किंवा संमती मागे घेऊ शकता, तसेच गैरवर्तन करणाऱ्या खात्यांना ब्लॉक करू शकता.',
    },
  ],
  legalTermsSections: [
    {
      heading: '1. मोफत व्यासपीठ (Zero-Fee)',
      body: 'KaamSetu मोफत आहे. कामगारांकडून नोंदणी शुल्क, ठेव किंवा आगाऊ पैसे मागणे सक्त मनाई आहे.',
    },
    {
      heading: '2. अचूक काम आणि पगार माहिती',
      body: 'दुकानदारांनी कामाची तारीख, वेळ, ठिकाण आणि पगार स्पष्ट लिहावा. स्पॅम रोखण्यासाठी २४ तासांत कमाल ५ पोस्टची मर्यादा आहे.',
    },
    {
      heading: '3. आदराने वागणूक आणि रेटिंग',
      body: 'दोन्ही बाजूंनी आदराने संवाद साधावा आणि ठरलेली वेळ पाळावी. काम पूर्ण झाल्यानंतर प्रामाणिक रेटिंग द्यावे.',
    },
  ],
  grievanceNote: 'डेटा मदत: {email} · प्रोफाइलमधून माहिती कधीही बदला.',
  requestDeletionBtn: 'खाते हटवण्याची विनंती करा',
  requestDeletionTitle: 'खाते हटवण्याची विनंती करा',
  requestDeletionConfirmSub:
    'DPDP कायदा 2023 अंतर्गत तुमची खाते हटवण्याची विनंती नोंदवली जाईल.',
  deletionReasonLabel: 'कारण (ऐच्छिक)',
  deletionReasonPlaceholder: 'उदा. आता खाते आवश्यक नाही',
  confirmDeletionBtn: 'विनंती नोंदवा',
  deletionRequestedBadge: 'खाते हटवण्याची विनंती नोंदवली आहे',
  deletionRequestedDesc:
    'तुमची खाते हटवण्याची विनंती जतन झाली आहे. मदतीसाठी {email} वर लिहा.',
  deletionSignOutBtn: 'आता साइन आउट करा',
  markWorkCompletedBtn: 'काम पूर्ण झाले',
  rateShopkeeperBtn: 'दुकानदाराला रेट करा',
  rateWorkerBtn: 'कामगाराला रेट करा',
  ratingModalTitle: 'कामाचा अनुभव रेट करा',
  ratingStarsLabel: '1 ते 5 तारे निवडा',
  ratingQuickTagsLabel: 'झटपट टॅग (कमाल 4 निवडा)',
  ratingCommentLabel: 'छोटी प्रतिक्रिया (ऐच्छिक)',
  ratingCommentPlaceholder: 'उदा. वेळेत पगार मिळाला...',
  submitRatingBtn: 'रेटिंग जतन करा',
  ratingStarsRequiredErr: 'जतन करण्यापूर्वी कृपया 1 ते 5 तारे निवडा.',
  ratingSubmittedBadge: 'रेट केले',
  myRatingsTitle: 'माझे रेटिंग आणि अभिप्राय',
  noRatingsYet: 'अद्याप कोणतेही रेटिंग मिळालेले नाही.',
  ratingCountLabel: 'रेटिंग',
  newEmployerLabel: 'नवीन',
  statusHidden: 'लपवलेले (तक्रार)',
  ratingAfterWorkDateNote: 'कामाची तारीख संपल्यानंतर रेटिंग सुरू होईल',
  reportAutoHiddenMsg: 'तक्रार जतन झाली. 3 वेगवेगळ्या तक्रारींनंतर सार्वजनिक यादीतून लपवले.',
  deletionCompletedBadge: 'डेटा हटवला व चॅट/रेटिंग निनावी केले',
  ownerReviewBtn: 'मालक पुनरावलोकन',
  ownerReviewTitle: 'मालक नियंत्रण आणि गोपनीयता पुनरावलोकन',
  ownerReviewSub: '3 तक्रारींमुळे लपवलेल्या बाबी आणि खाते हटवण्याच्या विनंत्या तपासा.',
  ownerReportsTab: 'तक्रार केलेल्या बाबी',
  ownerDeletionsTab: 'हटवण्याच्या विनंत्या',
  ownerNoReportedItems: 'सध्या कोणतीही तक्रार नोंदवलेली नाही.',
  ownerHiddenBadge: 'सार्वजनिक यादीतून लपवलेले',
  ownerDismissUnhideBtn: 'रद्द करा व पुन्हा दाखवा',
  ownerKeepHiddenBtn: 'लपवून ठेवा',
  ownerRestoredSuccessMsg: 'तक्रारी रद्द केल्या आणि आयटम पुन्हा दाखवला.',
  ownerKeptHiddenSuccessMsg: 'आयटम सार्वजनिक यादीतून लपवलेला ठेवला.',
  ownerAuthDeleteNote:
    'प्रोसेस क्लिक केल्यावर Firestore प्रोफाइल, खाजगी माहिती, जतन कामे हटवली जातात आणि चॅट व रेटिंग निनावी केल्या जातात. नंतर Firebase Console -> Authentication -> Users मधून Auth नोंद हटवा.',
  ownerNoDeletionRequests: 'अद्याप खाते हटवण्याची विनंती नाही.',
  ownerProcessDeletionBtn: 'डेटा हटवा व निनावी करा',
  ownerDeletionProcessedMsg: 'डेटा हटवला आणि चॅट/रेटिंग निनावी केले.',
  ratingTags: {
    on_time_pay: 'वेळेत पगार',
    clear_work: 'स्पष्ट काम',
    respectful: 'आदरयुक्त वागणूक',
    safe_workplace: 'सुरक्षित ठिकाण',
    fair_wage: 'योग्य पगार',
    late_pay: 'उशिरा पगार',
    unclear_work: 'अस्पष्ट काम',
    punctual: 'वेळेवर येणारे',
    hardworking: 'कष्टाळू',
    polite: 'नम्र',
    skilled: 'कुशल',
    reliable: 'विश्वासू',
  },
  reportReasons: {
    advance_fee_scam: 'पैसे किंवा अ‍ॅडव्हान्स फी मागत आहे',
    fake_job: 'बनावट किंवा चुकीची जाहिरात',
    abusive_behavior: 'गैरवर्तन किंवा शिवीगाळ',
    harassment: 'त्रास देणे / स्पॅम कॉल',
    wrong_info: 'चुकीचा पगार किंवा पत्ता',
    spam: 'स्पॅम / पुन्हा पुन्हा पोस्ट',
    other: 'इतर सुरक्षा समस्या',
  },
  schedules: {
    today: 'आज',
    tomorrow: 'उद्या',
    day_after: 'परवा',
    specific_date: 'ठराविक / सणाची तारीख',
    date_range: 'अनेक दिवसांचे काम',
  },
  wageTypes: {
    daily: 'प्रति दिन',
    hourly: 'प्रति तास',
    monthly: 'प्रति महिना',
    festival: 'सण / १ दिवस ठरलेले',
  },
  categories: {
    shop_helper: 'दुकान मदतनीस',
    loading: 'सामान उचलणे',
    delivery: 'स्थानिक डिलिव्हरी',
    cleaning: 'स्वच्छता काम',
    festival_staff: 'सण / कार्यक्रम मदतनीस',
    sales: 'विक्री मदतनीस',
    packaging: 'पॅकिंग काम',
    kitchen: 'स्वयंपाक / चहा मदतनीस',
    security: 'सुरक्षा रक्षक',
    other: 'इतर स्थानिक काम',
  },
};

const bn: TranslationDict = {
  ...en,
  navFindWork: 'কাজ খুঁজুন',
  navHireHelpers: 'কর্মী নিন',
  navHowItWorks: 'কীভাবে কাজ করে',
  navSafety: 'নিরাপত্তা',
  navWorkBoard: 'কাজের বোর্ড',
  navPostWork: 'কাজ দিন',
  navMyActivity: 'আমার কাজ',
  navMessages: 'চ্যাট বার্তা',
  signIn: 'লগ ইন',
  signOut: 'লগ আউট',
  heroTitle: 'দৈনিক কাজ ও দোকানের সাহায্যকারী, কয়েক মিনিটেই যুক্ত হন।',
  heroSubtitle:
    'আপনার শহরের দৈনিক, ঘণ্টাভিত্তিক, মাসিক বা উৎসবের দিনের কাজ স্পষ্ট মজুরিসহ দেখুন—অথবা দোকানের কাজ পোস্ট করে সরাসরি কল বা চ্যাট করুন।',
  iNeedWorkBtn: 'আমার কাজ দরকার (কর্মী)',
  iOfferWorkBtn: 'আমার কর্মী দরকার (দোকানদার)',
  callShopper: 'কল করুন',
  chatNow: 'চ্যাট করুন',
  applyNow: 'কাজের আবেদন করুন',
  publishJobBtn: 'কাজ প্রকাশ করুন',
  preferredCategoryLabel: 'মূল কাজের ধরন',
  aiQuickFillTitle: 'বলে বা লিখে ফর্ম পূরণ করুন',
  aiQuickFillSub: 'আপনার ভাষায় কাজের বিবরণ বলুন বা লিখুন—নিচের ফর্ম নিজেই ভরে যাবে।',
  aiQuickFillPlaceholder: 'যেমন: কাল সকালে ৩ জন লোক দরকার, গোডাউনে মাল নামানো, ৬০০ টাকা',
  aiFillFormBtn: 'ফর্ম ভরুন',
  aiFillingBtn: 'পূরণ হচ্ছে...',
  aiSpeakBtn: 'বলুন',
  aiStopSpeakBtn: 'থামুন',
  aiSpeechUnsupported: 'এই ব্রাউজারে ভয়েস ইনপুট কাজ করছে না। অনুগ্রহ করে টাইপ করুন।',
  aiCheckWageBtn: 'ন্যায্য মজুরি দেখুন',
  aiCheckingWageBtn: 'যাচাই হচ্ছে...',
  aiWageLowBadge: 'মজুরি স্বাভাবিকের চেয়ে কম মনে হচ্ছে',
  aiWageFairBadge: 'এলাকার হিসেবে ন্যায্য মজুরি',
  aiWageHighBadge: 'গড়ের চেয়ে বেশি মজুরি',
  aiTranslateBtn: 'অনুবাদ করুন',
  aiTranslatingBtn: 'অনুবাদ হচ্ছে...',
  aiShowOriginalBtn: 'মূল ভাষা দেখুন',
  aiAutoTranslateToggle: 'কাজগুলো নিজেই অনুবাদ করুন',
  aiProfileAssistTitle: 'বলে বা লিখে প্রোফাইল ভরুন',
  aiProfileAssistPlaceholder: 'যেমন: আমি গড়িয়াহাট এলাকায় প্যাকিং ও ডেলিভারির কাজ করি',
  aiExtractProfileBtn: 'দক্ষতা ও এলাকা ভরুন',
  staySafeTitle: 'নিরাপদ থাকুন',
  staySafeBullet1: 'কাজ পাওয়ার জন্য কখনো টাকা, রেজিস্ট্রেশন ফি বা অগ্রিম দেবেন না।',
  staySafeBullet2: 'আপনার UPI পিন, ATM পিন বা ব্যাংকের OTP কখনো শেয়ার করবেন না।',
  staySafeBullet3: 'কাজ শুরুর আগে দিনের বেলায় জনবহুল পাবলিক জায়গায় দেখা করুন।',
  staySafeBullet4: 'কাজের আগে চ্যাটে সঠিক মজুরি ও সময় ঠিক করে নিন।',
  aiManualFallbackNote: 'AI উত্তর না দিলে আপনি নিচে নিজেই সব ঘর পূরণ করতে পারবেন।',
  workLocationTitle: 'কাজের স্থান (আবশ্যিক)',
  workLocationSub: 'কাছের কর্মীরা যাতে সহজে খুঁজে পান, তার জন্য দোকান বা কাজের সঠিক স্থান দিন।',
  useMyLocationBtn: 'আমার বর্তমান অবস্থান ব্যবহার করুন',
  locatingBtn: 'অবস্থান খোঁজা হচ্ছে...',
  searchAddressPlaceholder: 'বাজার, রাস্তা বা শহর লিখুন (যেমন: গড়িয়াহাট, কলকাতা)',
  findOnMapBtn: 'মানচিত্রে খুঁজুন',
  dragPinHint: 'সঠিক স্থান ঠিক করতে মানচিত্রে ট্যাপ করুন বা পিন সরান।',
  locationRequiredErr: 'প্রকাশ করার আগে অনুগ্রহ করে মানচিত্রে কাজের স্থান নির্বাচন করুন।',
  nearMeTitle: 'আমার কাছে',
  useLiveLocationBtn: 'আমার লাইভ লোকেশন ব্যবহার করুন',
  showAllJobsBtn: 'সব দেখুন',
  radiusKm: 'কিমি',
  listViewBtn: 'তালিকা',
  mapViewBtn: 'মানচিত্র',
  kmAway: 'কিমি দূরে',
  getDirectionsBtn: 'দিকনির্দেশ দেখুন',
  locationNotSet: 'অবস্থান দেওয়া নেই',
  manualAreaFallback: 'কাছের কাজ দেখতে আপনার এলাকা বা শহর লিখুন',
  setAreaBtn: 'এলাকা সেট করুন',
  gpsDeniedMsg: 'লোকেশন অনুমতি দেওয়া হয়নি। এগিয়ে যেতে ব্রাউজার সেটিংস থেকে লাইভ GPS চালু করুন।',
  gpsUnavailableMsg: 'GPS লোকেশন পাওয়া যায়নি। ডিভাইসের লোকেশন চালু করে আবার চেষ্টা করুন।',
  noWorkWithinRadius: '{radius} কিমির মধ্যে কোনো খোলা কাজ পাওয়া যায়নি।',
  widenRadiusBtn: '{nextRadius} কিমি দেখুন',
  signedOutBannerTitle: 'আবেদন করতে একটি ফ্রি অ্যাকাউন্ট তৈরি করুন',
  signedOutBannerSub:
    'খোলা কাজ, দূরত্ব এবং মানচিত্র বিনামূল্যে দেখুন। আবেদন, চ্যাট, ফোন নম্বর দেখতে, সেভ করতে বা কাজ পোস্ট করতে লগ ইন করুন।',
  createFreeAccountBtn: 'ফ্রি অ্যাকাউন্ট তৈরি করুন',
  signInReasonApply: 'এই কাজে আবেদন করতে লগ ইন করুন',
  signInReasonChat: 'দোকানদারের সাথে চ্যাট করতে লগ ইন করুন',
  signInReasonCall: 'ফোন নম্বর দেখতে ও কল করতে লগ ইন করুন',
  signInReasonSave: 'এই কাজটি সেভ করতে লগ ইন করুন',
  signInReasonPost: 'কাজ পোস্ট করতে লগ ইন করুন',
  signInReasonActivity: 'আপনার কাজ ও আবেদন দেখতে লগ ইন করুন',
  signInReasonMessages: 'আপনার মেসেজ দেখতে লগ ইন করুন',
  signInToSeePhone: 'নম্বর দেখতে লগ ইন করুন',
  viewPhoneBtn: 'নম্বর দেখুন',
  saveJobBtn: 'সেভ করুন',
  savedJobBtn: 'সেভ করা হয়েছে',
  viewDetailsBtn: 'বিস্তারিত দেখুন',
  closeBtn: 'বন্ধ করুন',
  verifyPhoneToPublish: 'এই কাজটি প্রকাশ করতে আপনার ফোন নম্বর (OTP) যাচাই করুন',
  draftSavedNote: 'আপনার খসড়া এই ডিভাইসে স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়েছে',
  clearDraftBtn: 'খসড়া মুছুন',
  signInForAiBtn: 'ভয়েস ও AI ব্যবহার করতে লগ ইন করুন (আপনার খসড়া সেভ থাকবে)',
  publishedSuccessTitle: 'আপনার কাজের পোস্ট লাইভ হয়েছে!',
  publishedSuccessSub: 'কাছের কর্মীরা এখন আপনার কাজের মজুরি, সময় ও দোকানের তথ্য দেখতে পারবেন।',
  viewMyPostsBtn: 'আমার পোস্ট দেখুন',
  backToWorkBoardBtn: 'কাজের বোর্ডে দেখুন',
  postAnotherJobBtn: 'আরেকটি কাজ পোস্ট করুন',
  dailyJobLimitReached:
    'দৈনিক সীমা শেষ: আপনি ২৪ ঘণ্টায় সর্বোচ্চ ৫টি কাজ পোস্ট করতে পারবেন। আগের পোস্টগুলো "আমার কাজ" ট্যাবে দেখুন।',
  dailyLimitCounter: 'আজকের পোস্ট: {used} / {max}',
  firstTimeRegTitle: 'প্রথমবার নিবন্ধন · ফোন নম্বর আবশ্যিক',
  firstTimeRegSub:
    'স্বাগতম! আপনার ফোন নম্বর, নাম ও শহর একবার সেভ করুন যাতে পরের বার লগ ইন সাথে সাথে হয়।',
  returningWelcomeTitle: 'আবার স্বাগতম, {name}',
  firstTimeWelcomeTitle: 'অ্যাকাউন্ট সেভ হয়েছে, {name}',
  signedInDashboardSub:
    'আপনার তথ্য ও ফোন নম্বর সেভ আছে। নিচে কাজ, আবেদন বা নিয়োগ বন্ধ করার অপশন দেখুন।',
  completePhoneRequiredErr: 'নিবন্ধন সম্পূর্ণ করতে অন্তত ৭ সংখ্যার বৈধ ফোন নম্বর দিন।',
  cancelRegistrationBtn: 'বাতিল করুন ও সাইন ইন ছাড়ুন',
  editProfilePhoneBtn: 'প্রোফাইল ও ফোন',
  closeRecruitmentBtn: 'নিয়োগ বন্ধ করুন (প্রয়োজন পূর্ণ)',
  reopenRecruitmentBtn: 'আবার নিয়োগ খুলুন',
  closePermanentlyBtn: 'স্থায়ীভাবে বন্ধ করুন',
  recruitmentClosedBadge: 'নিয়োগ বন্ধ · প্রয়োজন পূর্ণ হয়েছে',
  multiPayFilterHint: 'মজুরির ধরন (এক বা একাধিক বাছুন):',
  assistantTitle: 'কামসেতু ফর্ম অ্যাসিস্ট্যান্ট',
  assistantSub:
    'ফর্ম ভরতে অসুবিধা হচ্ছে? মুখে বলুন বা লিখুন—অ্যাসিস্ট্যান্ট নিজেই সব ঘর ভরে দেবে।',
  openVoiceAssistantBtn: 'ভয়েস অ্যাসিস্ট্যান্ট খুলুন (অটো-ফিল)',
  assistantSpeakHint: 'কাজ, মজুরি, সময়, শহর, দোকানের নাম বা ফোন নম্বর বলুন...',
  assistantApplyFormBtn: 'ফর্মে ভরুন',
  assistantListeningLabel: 'শুনছি...',
  assistantProcessingLabel: 'বুঝছি...',
  assistantReadAloudOn: 'ভয়েস উত্তর চালু',
  assistantReadAloudOff: 'ভয়েস উত্তর বন্ধ',
  assistantMissingFields: 'আরও যা দরকার:',
  assistantCompleteMsg: 'সব জরুরি তথ্য তৈরি! ফর্মে বসাতে নিচে চাপুন।',
  assistantSample1:
    'কাল আন্ধেরি মুম্বাইয়ে শর্মা কিরানা দোকানে ২ জন লোক চাই, দিনে ৭০০ টাকা, সকাল ৯টা থেকে সন্ধ্যা ৭টা, ফোন 9876543210',
  assistantSample2:
    'উৎসবের প্যাকিংয়ের জন্য দিল্লি করোল বাগে ৪ জন কর্মী চাই, দিনে ৮০০ টাকা',
  assistantSampleProfile1:
    'আমার নাম রমেশ যাদব, পুনে কোথরুডে ডেলিভারি ও লোডিংয়ের কাজ চাই, ফোন 9822011223',
  listenJobBtn: 'শুনুন',
  listeningAudioBtn: 'চলছে...',
  micBlockedTestingHint:
    'এই টেস্টিং/প্রিভিউতে মাইক্রোফোন অনুমতি বন্ধ আছে। ব্রাউজারে অনুমতি দিন অথবা নিচে টাইপ করুন / উদাহরণ চাপুন।',
  savedOnlyFilterBtn: 'শুধু সেভ করা কাজ',
  sampleDataBannerBtn: 'টেস্টিংয়ের জন্য নমুনা কাজ দেখুন',
  sampleDataActiveNote:
    'দূরত্ব, ফিল্টার ও ম্যাপ পরীক্ষা করতে নমুনা টেস্ট ডেটা দেখানো হচ্ছে।',
  sampleBadge: 'নমুনা টেস্ট কাজ',
  seedRealTestJobsBtn: 'ডেটাবেসে ৪টি টেস্ট কাজ যোগ করুন',
  quickPickCityLabel: 'দ্রুত শহর বাছুন:',
  subCategoryField: 'কাজের উপ-ধরন',
  shiftPresetField: 'কাজের সময় বাছুন',
  customOptionLabel: 'নিজে সময় লিখুন',
  numberOfDaysField: 'কত দিনের কাজ?',
  endDateField: 'শেষ তারিখ',
  daysCountSuffix: 'দিন',
  totalMultiDayBudget: '{days} দিনের মোট মজুরি: ₹{total}',
  pincodeField: 'পিন কোড (৬ সংখ্যা)',
  pincodePlaceholder: 'যেমন: 829122 বা 400058',
  cityDropdownLabel: 'শহর বাছুন (তালিকা)',
  localityDropdownLabel: 'বাজার / এলাকা বাছুন',
  selectCityOption: '-- শহর বাছুন --',
  selectLocalityOption: '-- বাজার / এলাকা বাছুন --',
  recentUsedLabel: 'আগে ব্যবহার করা হয়েছে',
  useLastShopBtn: 'আগের দোকান ও জায়গা ভরুন',
  placeSuggestionsHint: 'মিলে যাওয়া স্থানসমূহ (সঠিক পেতে আরও লিখুন):',
  applyFairWageBtn: 'ন্যায্য হার ₹{amount} বসান',
  recenterGpsBtn: 'আমার GPS-এ যান',
  workerModeBadge: 'কর্মী মোড · কাজ খুঁজুন',
  shopperModeBadge: 'দোকানদার মোড · কর্মী নিন',
  switchToWorkerBtn: 'কর্মী মোডে যান',
  switchToShopperBtn: 'দোকানদার মোডে যান',
  withinRadiusLabel: '{km} কিমির মধ্যে',
  allDistancesOption: 'সব দূরত্ব',
  addToGoogleCalendarBtn: 'Google Calendar-এ যোগ করুন',
  payBasisFilterLabel: 'বেতনের ধরন',
  workTypeFilterLabel: 'কাজের ধরন',
  whenFilterLabel: 'কাজের তারিখ',
  selectLocalityFromPin: 'PIN {pin}-এর এলাকা বাছুন',
  pinAreaOnMapBtn: 'মানচিত্রে এলাকা সেট করুন',
  locationStrictNote: '{area}-এর {km} কিমির মধ্যে কাজগুলো দেখানো হচ্ছে',
  setLocationToSeeWorkTitle: 'কাছের কাজ দেখতে আপনার এলাকা, শহর বা GPS সেট করুন',
  changeAreaBtn: 'এলাকা / শহর বদলান',
  withdrawBtn: 'আবেদন তুলে নিন',
  withdrawnBadge: 'তুলে নেওয়া হয়েছে',
  cancelJobBtn: 'কাজ বাতিল করুন',
  statusCancelled: 'বাতিল হয়েছে',
  cancelReasonField: 'কারণ (ঐচ্ছিক)',
  cancelReasonPlaceholder: 'যেমন: কাজের সময় বদলেছে বা অন্য জায়গায় কাজ পেয়েছি',
  confirmWithdrawTitle: 'এই আবেদনটি তুলে নিতে চান?',
  confirmWithdrawBtn: 'হ্যাঁ, তুলে নিন',
  keepApplicationBtn: 'আবেদন রাখুন',
  confirmCancelJobTitle: 'এই কাজটি বাতিল করতে চান?',
  confirmCancelJobBtn: 'হ্যাঁ, বাতিল করুন',
  keepJobBtn: 'কাজ চালু রাখুন',
  cancelledByWorkerLabel: 'কর্মী তুলে নিয়েছেন',
  cancelledByEmployerLabel: 'দোকানদার বাতিল করেছেন',
  cancelledByEmployerBadge: 'নিয়োগকর্তা কাজটি বাতিল করেছেন',
  findSimilarNearbyBtn: 'কাছাকাছি এমন আরও কাজ খুঁজুন',
  systemMsgEmployerCancelled: 'নিয়োগকর্তা এই কাজটি বাতিল করেছেন',
  systemMsgWorkerWithdrew: 'কর্মী আবেদন প্রত্যাহার করেছেন',
  chatDisabledCancelled: 'এই কাজ বা আবেদন বাতিল হওয়ায় চ্যাট বন্ধ আছে।',
  chatDisabledDeclined: 'এই আবেদনটি প্রত্যাখ্যাত হওয়ায় চ্যাট বন্ধ আছে।',
  jobNotOpenForDecision: 'এই কাজটি আর আবেদনের জন্য খোলা নেই।',
  partialCancelRetryMsg: 'কিছু আবেদন এখনও বাতিল হয়নি। সম্পূর্ণ করতে আবার চেষ্টা করুন।',
  retryCancelBtn: 'বাতিল করা আবার চেষ্টা করুন',
  micBrowserFallbackHint: 'পরের বার চাপলে ব্রাউজারের ভয়েস শনাক্তকরণ ব্যবহার হবে।',
  assistantLiveSyncedNote: 'তথ্য নিজে থেকেই ফর্মের ঘরে বসে গেছে। আরও তথ্য দিন বা শেষ হলে চাপুন।',
  assistantCancelEraseBtn: 'বাতিল করুন ও যোগ করা মুছুন',
  archiveJobBtn: 'আর্কাইভ',
  archivedJobsBtn: 'আর্কাইভ',
  archivedJobsTitle: 'আর্কাইভ করা কাজ (আপনার সরানো)',
  archivedJobsEmpty: 'এখনও কোনো কাজ আর্কাইভ করা হয়নি। সরাতে ও পরে দেখতে যেকোনো কার্ডে আর্কাইভ চাপুন।',
  restoreJobBtn: 'বোর্ডে ফিরিয়ে আনুন',
  jobArchivedToast: '"{title}" আর্কাইভে সরানো হয়েছে।',
  undoBtn: 'ফিরিয়ে আনুন',
  clearArchiveBtn: 'আর্কাইভ খালি করুন',
  liveLocationRequiredBoardTitle: 'কাছের কাজ দেখতে লাইভ লোকেশন চালু করুন',
  liveLocationRequiredBoardSub:
    'কামসেতু শুধুমাত্র আপনার বর্তমান GPS অবস্থানের 5 থেকে 50 কিমির মধ্যে থাকা স্থানীয় কাজগুলো দেখায়। কাজ বা বিস্তারিত দেখতে লাইভ লোকেশনের অনুমতি দিন।',
  gpsDeniedStrictMsg:
    'লাইভ লোকেশনের অনুমতি বন্ধ আছে। ব্রাউজার সেটিংস থেকে লোকেশনের অনুমতি দিন এবং আবার চেষ্টা করুন।',
  gpsUnavailableStrictMsg:
    'আপনার লাইভ GPS অবস্থান পাওয়া যায়নি। অনুগ্রহ করে ডিভাইসের লোকেশন / GPS চালু করে আবার চেষ্টা করুন।',
  retryLiveLocationBtn: 'আবার লাইভ লোকেশন চেষ্টা করুন',
  liveLocationActiveBadge: 'লাইভ GPS যাচাইকৃত',
  postingRangeLabel: 'লাইভ GPS থেকে কাজ দেওয়ার পরিসীমা',
  liveLocationPostRequiredErr:
    'প্রথমে আপনার লাইভ GPS লোকেশন চালু করুন। শুধুমাত্র আপনার লাইভ অবস্থানের 5–50 কিমির মধ্যেই কাজ পোস্ট করা যাবে।',
  postLocationOutOfRangeErr:
    'এই জায়গাটি {dist} কিমি দূরে, যা আপনার {km} কিমি লাইভ লোকেশন সীমার বাইরে। {km} কিমির মধ্যে একটি জায়গা বেছে নিন।',
  verifiedLiveCityBadge: 'লাইভ GPS শহর',
  withinMaxKmHint: 'সর্বোচ্চ 50 কিমি',
  offlineBannerText: 'আপনি অফলাইনে আছেন — এই ডিভাইসে সংরক্ষিত শেষ দেখা কাজগুলি দেখানো হচ্ছে।',
  offlineLastViewedTitle: 'শেষ দেখা কাজগুলি (অফলাইন)',
  offlineLastViewedSub: 'কাছের নতুন কাজ দেখতে, আবেদন করতে বা চ্যাট করতে ইন্টারনেটে যুক্ত হন।',
  offlineNoCachedJobs: 'এই ডিভাইসে এখনও সম্প্রতি দেখা কোনো কাজ সংরক্ষিত নেই।',
  installAppBtn: 'অ্যাপ ইনস্টল করুন',
  installIosTitle: 'ফোনে KaamSetu ইনস্টল করুন',
  installIosSteps: 'Safari-তে Share বোতামে ট্যাপ করুন, তারপর "Add to Home Screen" বেছে নিন।',
  updateAvailableMsg: 'নতুন সংস্করণ এসেছে — রিফ্রেশ করতে ট্যাপ করুন',
  refreshNowBtn: 'রিফ্রেশ করুন',
  dismissBtn: 'বাতিল করুন',
  setYourAreaTitle: 'কাজ দেখতে আপনার এলাকা সেট করুন',
  setYourAreaSub:
    'কাছের কাজ দেখতে লাইভ GPS চালু করুন অথবা আপনার শহর, বাজার বা ৬-সংখ্যার পিন কোড খুঁজুন।',
  searchAreaInputPlaceholder: 'শহর, বাজার বা ৬-সংখ্যার পিন কোড লিখুন...',
  manualAreaActiveBadge: 'এলাকা সেট আছে',
  useAnotherAreaBtn: 'অন্য এলাকা / পিন বাছুন',
  showJobsWithoutLocationToggle: 'লোকেশন ছাড়া কাজও দেখান',
  showJobsWithoutLocationHint: 'ম্যাপ পিন না থাকা পুরনো কাজগুলো দেখান',
  approximateLocationBanner: 'আনুমানিক অবস্থান - দয়া করে ম্যাপে নিশ্চিত করুন',
  approximateLocationSub:
    'এই পিনটি এলাকা/পিন কেন্দ্র বা AI থেকে আনুমানিকভাবে বসানো হয়েছে। প্রকাশ করার আগে পিনটি সঠিক দোকানে সরান বা নিচে নিশ্চিত করুন চাপুন।',
  confirmMapPinBtn: 'ম্যাপে পিন নিশ্চিত করুন',
  locationConfirmedBadge: 'পিন নিশ্চিত',
  approximateBadge: 'আনুমানিক',
  confirmApproximatePinErr:
    'পোস্ট প্রকাশ করার আগে দয়া করে ম্যাপে আনুমানিক পিনটি নিশ্চিত বা ঠিক করুন।',
  areaNotFoundErr:
    'সেই শহর, এলাকা বা পিন কোড পাওয়া যায়নি। অনুগ্রহ করে তালিকা থেকে বাছুন।',
  pasteMapsLinkLabel: 'Google Maps লিংক পেস্ট করুন',
  pasteMapsLinkPlaceholder: 'https://maps.app.goo.gl/... বা Google Maps লিংক',
  resolveMapsLinkBtn: 'পিন আনুন',
  resolvingMapsLinkBtn: 'যাচাই হচ্ছে...',
  mapsLinkHint: 'লিংক কীভাবে পাবেন: Google Maps খুলুন, দোকান খুঁজুন, Share চাপুন এবং এখানে পেস্ট করুন।',
  mapsLinkNoCoordsErr:
    'ঐ লিংক থেকে ম্যাপের অবস্থান পাওয়া যায়নি। সরাসরি দোকানের Google Maps লিংক দিন অথবা ম্যাপে পিন সরান।',
  mapsLinkResolvedNote: 'Google Maps লিংক থেকে সঠিক স্থান পিন করা হয়েছে।',
  openInGoogleMapsBtn: 'Google Maps-এ খুলুন',
  searchOnGoogleBtn: 'Google-এ খুঁজুন',
  mapTypeStreet: 'ম্যাপ',
  mapTypeSatellite: 'স্যাটেলাইট',
  neverPayBannerTitle: 'কাজ পাওয়ার জন্য কখনোই টাকা দেবেন না',
  neverPayBannerSub:
    'কোনো আসল দোকানদার রেজিস্ট্রেশন ফি, সিকিউরিটি ডিপোজিট বা অগ্রিম UPI চান না। টাকা চাইলে সাথে সাথে রিপোর্ট করুন।',
  safetyRulesBtn: 'নিরাপত্তা নিয়ম',
  reportBtn: 'রিপোর্ট করুন',
  blockBtn: 'ব্লক করুন',
  reportAndBlockTitle: 'রিপোর্ট বা ব্লক করুন',
  reportJobTitle: 'এই কাজের পোস্টটি রিপোর্ট করুন',
  reportUserTitle: 'এই ব্যবহারকারীকে রিপোর্ট করুন',
  reportReasonLabel: 'কেন রিপোর্ট করছেন?',
  reportDetailsLabel: 'অতিরিক্ত তথ্য (ঐচ্ছিক)',
  reportDetailsPlaceholder: 'কী হয়েছে সংক্ষেপে লিখুন...',
  alsoBlockUserToggle: 'এই ব্যবহারকারীকে ব্লক করুন এবং তার সব পোস্ট ও চ্যাট লুকান',
  alsoHideJobToggle: 'আমার বোর্ড থেকেও এই কাজটি লুকিয়ে রাখুন',
  submitReportBtn: 'রিপোর্ট পাঠান',
  blockOnlyBtn: 'শুধু ব্লক করুন',
  reportSubmittedMsg: 'রিপোর্ট জমা হয়েছে। কামসেতু নিরাপদ রাখতে সাহায্য করার জন্য ধন্যবাদ।',
  alreadyReportedMsg: 'আপনি ইতিমধ্যেই এটির বিরুদ্ধে রিপোর্ট করেছেন।',
  blockedSuccessMsg: 'ব্লক করা হয়েছে এবং আপনার তালিকা থেকে সরানো হয়েছে।',
  blockedListTitle: 'ব্লক করা অ্যাকাউন্ট ও লুকানো কাজ',
  blockedListEmpty: 'কোনো ব্লক করা অ্যাকাউন্ট বা লুকানো কাজ নেই।',
  unblockBtn: 'আনব্লক করুন',
  unhideJobBtn: 'আবার দেখান',
  signInReasonReport: 'রিপোর্ট বা ব্লক করতে অনুগ্রহ করে সাইন ইন করুন।',
  confirmBlockUserBtn: 'ব্যবহারকারী ব্লক করুন',
  privacyPolicyLink: 'গোপনীয়তা নীতি',
  termsOfUseLink: 'ব্যবহারের শর্তাবলী',
  dpdpConsentCheckbox:
    'আমি গোপনীয়তা নীতি এবং ব্যবহারের শর্তাবলীতে সম্মত এবং DPDP Act 2023 অনুযায়ী আমার প্রোফাইল ডেটা ব্যবহারে সম্মতি দিচ্ছি।',
  dpdpConsentRequiredErr: 'এগিয়ে যেতে অনুগ্রহ করে গোপনীয়তা নীতি ও সম্মতি বক্সে টিক দিন।',
  dpdpConsentedStatus: 'DPDP সম্মতি সংরক্ষিত হয়েছে',
  legalPrivacyTitle: 'গোপনীয়তা নীতি (DPDP Act 2023)',
  legalTermsTitle: 'ব্যবহারের শর্তাবলী ও নিরাপত্তা নিয়ম',
  legalPrivacySections: [
    {
      heading: '1. আমরা কী তথ্য সংগ্রহ করি',
      body: 'KaamSetu শুধু আপনার নাম, ভূমিকা (কর্মী বা দোকানদার), শহর/এলাকা, ভাষা ও দক্ষতা সংগ্রহ করে যাতে কাছাকাছি কাজের সাথে যুক্ত করা যায়।',
    },
    {
      heading: '2. ফোন নম্বর ও ইমেইল সুরক্ষা',
      body: 'আপনার ব্যক্তিগত ইমেইল ও ফোন শুধু আপনার নিজস্ব ভল্টে সুরক্ষিত থাকে। দোকানের নম্বর কেবল লগইন করা ব্যবহারকারীরা দেখতে পান এবং তা দোকানদারের অনুমতিতে।',
    },
    {
      heading: '3. কর্মীর লাইভ লোকেশন ব্যক্তিগত থাকে',
      body: 'আপনার লাইভ GPS বা সার্চ করা পিন শুধু ব্রাউজারে দূরত্ব মাপার জন্য ব্যবহার হয় এবং ডেটাবেসে সংরক্ষণ করা হয় না।',
    },
    {
      heading: '4. DPDP Act 2023 অনুযায়ী আপনার অধিকার',
      body: 'আপনি যেকোনো সময় আপনার তথ্য দেখতে, বদলাতে বা সম্মতি প্রত্যাহার করতে পারেন এবং অপব্যবহারকারীকে ব্লক করতে পারেন।',
    },
  ],
  legalTermsSections: [
    {
      heading: '1. বিনামূল্যের প্ল্যাটফর্ম (Zero-Fee)',
      body: 'KaamSetu সম্পূর্ণ বিনামূল্যের। কাজের জন্য রেজিস্ট্রেশন ফি, জামানত বা অগ্রিম টাকা চাওয়া সম্পূর্ণ নিষিদ্ধ।',
    },
    {
      heading: '2. সঠিক কাজ ও মজুরি',
      body: 'দোকানদারদের সঠিক তারিখ, সময়, অবস্থান ও মজুরি লিখতে হবে। স্প্যাম এড়াতে ২৪ ঘণ্টায় সর্বোচ্চ ৫টি পোস্ট করা যাবে।',
    },
    {
      heading: '3. শালীন আচরণ ও রেটিং',
      body: 'উভয় পক্ষকে সম্মানজনক আচরণ করতে হবে এবং নির্ধারিত সময় মানতে হবে। কাজ শেষে সৎ রেটিং দিন।',
    },
  ],
  grievanceNote: 'ডেটা সহায়তা: {email} · প্রোফাইল থেকে যেকোনো সময় তথ্য বদলান।',
  requestDeletionBtn: 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ করুন',
  requestDeletionTitle: 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ করুন',
  requestDeletionConfirmSub:
    'DPDP আইন ২০২৩ অনুযায়ী আপনার অ্যাকাউন্ট মুছে ফেলার অনুরোধ নথিভুক্ত করা হবে।',
  deletionReasonLabel: 'কারণ (ঐচ্ছিক)',
  deletionReasonPlaceholder: 'যেমন: আর অ্যাকাউন্টের প্রয়োজন নেই',
  confirmDeletionBtn: 'অনুরোধ জমা দিন',
  deletionRequestedBadge: 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ নথিভুক্ত হয়েছে',
  deletionRequestedDesc:
    'আপনার অ্যাকাউন্ট মুছে ফেলার অনুরোধ সংরক্ষণ করা হয়েছে। সহায়তার জন্য {email} ঠিকানায় লিখুন।',
  deletionSignOutBtn: 'এখনই সাইন আউট করুন',
  markWorkCompletedBtn: 'কাজ সম্পন্ন হয়েছে',
  rateShopkeeperBtn: 'দোকানদারকে রেট দিন',
  rateWorkerBtn: 'কর্মীকে রেট দিন',
  ratingModalTitle: 'কাজের অভিজ্ঞতা রেট করুন',
  ratingStarsLabel: '১ থেকে ৫ স্টার বেছে নিন',
  ratingQuickTagsLabel: 'দ্রুত ট্যাগ (সর্বোচ্চ ৪টি)',
  ratingCommentLabel: 'সংক্ষিপ্ত মন্তব্য (ঐচ্ছিক)',
  ratingCommentPlaceholder: 'যেমন: কাজ শেষে সময়মতো টাকা পেয়েছি...',
  submitRatingBtn: 'রেটিং সেভ করুন',
  ratingStarsRequiredErr: 'সেভ করার আগে অনুগ্রহ করে ১ থেকে ৫ স্টার দিন।',
  ratingSubmittedBadge: 'রেটেড',
  myRatingsTitle: 'আমার রেটিং ও মতামত',
  noRatingsYet: 'এখনো কোনো রেটিং পাওয়া যায়নি।',
  ratingCountLabel: 'রেটিং',
  newEmployerLabel: 'নতুন',
  statusHidden: 'লুকানো হয়েছে (রিপোর্ট)',
  ratingAfterWorkDateNote: 'কাজের তারিখ শেষ হলে রেটিং খোলা হবে',
  reportAutoHiddenMsg: 'রিপোর্ট সংরক্ষিত হয়েছে। ৩টি ভিন্ন রিপোর্টের পরে এটি তালিকা থেকে লুকানো হয়েছে।',
  deletionCompletedBadge: 'ডেটা মুছে ফেলা হয়েছে ও চ্যাট/রেটিং বেনামী হয়েছে',
  ownerReviewBtn: 'মালিকের পর্যালোচনা',
  ownerReviewTitle: 'মালিকের মডারেশন ও গোপনীয়তা পর্যালোচনা',
  ownerReviewSub: '৩টি রিপোর্টে লুকানো আইটেম এবং অ্যাকাউন্ট মুছে ফেলার অনুরোধ দেখুন।',
  ownerReportsTab: 'রিপোর্ট করা আইটেম',
  ownerDeletionsTab: 'মুছে ফেলার অনুরোধ',
  ownerNoReportedItems: 'এই মুহূর্তে কোনো রিপোর্ট করা আইটেম নেই।',
  ownerHiddenBadge: 'পাবলিক তালিকা থেকে লুকানো',
  ownerDismissUnhideBtn: 'বাতিল করুন ও ফিরিয়ে আনুন',
  ownerKeepHiddenBtn: 'লুকিয়ে রাখুন',
  ownerRestoredSuccessMsg: 'রিপোর্ট বাতিল করে আইটেমটি ফিরিয়ে আনা হয়েছে।',
  ownerKeptHiddenSuccessMsg: 'আইটেমটি পাবলিক তালিকা থেকে লুকানো রাখা হয়েছে।',
  ownerAuthDeleteNote:
    'প্রসেস করলে Firestore প্রোফাইল, ব্যক্তিগত তথ্য ও সংরক্ষিত কাজ মুছে যাবে এবং চ্যাট ও রেটিং বেনামী হবে। এরপর Firebase Console -> Authentication -> Users থেকে লগইন মুছে দিন।',
  ownerNoDeletionRequests: 'এখনো কোনো অ্যাকাউন্ট মুছে ফেলার অনুরোধ নেই।',
  ownerProcessDeletionBtn: 'ডেটা মুছুন ও বেনামী করুন',
  ownerDeletionProcessedMsg: 'ব্যবহারকারীর ডেটা মুছে ফেলা ও বেনামী করা হয়েছে।',
  ratingTags: {
    on_time_pay: 'সময়মতো বেতন',
    clear_work: 'স্পষ্ট কাজ',
    respectful: 'ভদ্র ব্যবহার',
    safe_workplace: 'নিরাপদ পরিবেশ',
    fair_wage: 'ন্যায্য মজুরি',
    late_pay: 'দেরিতে পেমেন্ট',
    unclear_work: 'অস্পষ্ট কাজ',
    punctual: 'সময়নিষ্ঠ',
    hardworking: 'পরিশ্রমী',
    polite: 'ভদ্র',
    skilled: 'দক্ষ',
    reliable: 'বিশ্বস্ত',
  },
  reportReasons: {
    advance_fee_scam: 'টাকা বা অগ্রিম ফি চাইছে',
    fake_job: 'ভুয়া বা ভুল কাজের পোস্ট',
    abusive_behavior: 'খারাপ বা অশালীন আচরণ',
    harassment: 'হয়রানি / স্প্যাম কল',
    wrong_info: 'ভুল মজুরি বা ভুল ঠিকানা',
    spam: 'স্প্যাম / বারবার পোস্ট',
    other: 'অন্যান্য নিরাপত্তা সমস্যা',
  },
  schedules: {
    today: 'আজ',
    tomorrow: 'আগামীকাল',
    day_after: 'পরশু',
    specific_date: 'নির্দিষ্ট / উৎসবের তারিখ',
    date_range: 'একাধিক দিনের কাজ',
  },
  wageTypes: {
    daily: 'প্রতি দিন',
    hourly: 'প্রতি ঘণ্টা',
    monthly: 'প্রতি মাস',
    festival: 'উৎসব / ১ দিন নির্দিষ্ট',
  },
  categories: {
    shop_helper: 'দোকানের সাহায্যকারী',
    loading: 'মাল ওঠানো-নামানো',
    delivery: 'লোকাল ডেলিভারি',
    cleaning: 'পরিষ্কার করা',
    festival_staff: 'উৎসব / ইভেন্ট স্টাফ',
    sales: 'বিক্রয় সহকারী',
    packaging: 'প্যাকিং কাজ',
    kitchen: 'রান্না / চায়ের সাহায্য',
    security: 'নিরাপত্তা প্রহরী',
    other: 'অন্যান্য স্থানীয় কাজ',
  },
};

const ta: TranslationDict = {
  ...en,
  navFindWork: 'வேலை தேடு',
  navHireHelpers: 'உதவியாளர் தேவை',
  navHowItWorks: 'எப்படி இயங்குகிறது',
  navSafety: 'பாதுகாப்பு',
  navWorkBoard: 'வேலை பலகை',
  navPostWork: 'வேலை பதிவிடு',
  navMyActivity: 'என் செயல்பாடு',
  navMessages: 'செய்திகள்',
  signIn: 'உள்நுழைக',
  signOut: 'வெளியேறு',
  heroTitle: 'தினசரி வேலை மற்றும் கடை உதவியாளர்கள், சில நிமிடங்களில் இணையுங்கள்.',
  heroSubtitle:
    'உங்கள் நகரத்தில் தினசரி, மணிநேர, மாதாந்திர அல்லது பண்டிகை நாள் வேலைகளை தெளிவான ஊதியத்துடன் பாருங்கள்—அல்லது கடை வேலைகளை பதிவிட்டு நேரடியாக அழைக்கவும் அல்லது சாட் செய்யவும்.',
  iNeedWorkBtn: 'எனக்கு வேலை வேண்டும் (தொழிலாளர்)',
  iOfferWorkBtn: 'உதவியாளர் தேவை (கடைக்காரர்)',
  callShopper: 'அழைக்கவும்',
  chatNow: 'சாட் செய்யவும்',
  applyNow: 'விண்ணப்பிக்கவும்',
  publishJobBtn: 'வேலையை வெளியிடு',
  preferredCategoryLabel: 'முக்கிய வேலை வகை',
  aiQuickFillTitle: 'பேசி அல்லது தட்டச்சு செய்து நிரப்பவும்',
  aiQuickFillSub: 'உங்கள் மொழியில் வேலையைப் பேசுங்கள் அல்லது எழுதுங்கள்—படிவம் தானாக நிரம்பும்.',
  aiQuickFillPlaceholder: 'எ.கா: நாளை காலை 3 பேர் தேவை, குடோனில் சரக்கு இறக்க, 600 ரூபாய்',
  aiFillFormBtn: 'படிவத்தை நிரப்பு',
  aiFillingBtn: 'நிரப்புகிறது...',
  aiSpeakBtn: 'பேசு',
  aiStopSpeakBtn: 'நிறுத்து',
  aiSpeechUnsupported: 'இந்த உலாவியில் குரல் உள்ளீடு இல்லை. தயவுசெய்து தட்டச்சு செய்யவும்.',
  aiCheckWageBtn: 'நியாயமான ஊதியம் சரிபார்',
  aiCheckingWageBtn: 'சரிபார்க்கிறது...',
  aiWageLowBadge: 'சராசரியை விடக் குறைவான ஊதியம்',
  aiWageFairBadge: 'நியாயமான உள்ளூர் ஊதியம்',
  aiWageHighBadge: 'சராசரியை விட அதிக ஊதியம்',
  aiTranslateBtn: 'மொழிபெயர்',
  aiTranslatingBtn: 'மொழிபெயர்க்கிறது...',
  aiShowOriginalBtn: 'அசலைக் காட்டு',
  aiAutoTranslateToggle: 'வேலைகளைத் தானாக மொழிபெயர்',
  aiProfileAssistTitle: 'பேசி அல்லது எழுதி சுயவிவரத்தை நிரப்பவும்',
  aiProfileAssistPlaceholder: 'எ.கா: நான் தி.நகர் பகுதியில் பேக்கிங் மற்றும் டெலிவரி வேலை செய்கிறேன்',
  aiExtractProfileBtn: 'திறன் & பகுதியை நிரப்பு',
  staySafeTitle: 'பாதுகாப்பாக இருங்கள்',
  staySafeBullet1: 'வேலை பெற ஒருபோதும் பணம், பதிவுக் கட்டணம் அல்லது முன்பணம் தராதீர்கள்.',
  staySafeBullet2: 'உங்கள் UPI PIN, ATM PIN அல்லது வங்கி OTP ஐ யாருடனும் பகிராதீர்கள்.',
  staySafeBullet3: 'வேலை தொடங்கும் முன் பகல் நேரத்தில் மக்கள் நடமாடும் பொது இடத்தில் சந்திக்கவும்.',
  staySafeBullet4: 'வேலைக்கு முன் சரியான கூலி மற்றும் நேரத்தை அரட்டையில் உறுதி செய்யுங்கள்.',
  aiManualFallbackNote: 'AI உதவியாளர் கிடைக்காதபோது நீங்கள் கைமுறையாகத் தகவலை நிரப்பலாம்.',
  workLocationTitle: 'வேலை இடம் (கட்டாயம்)',
  workLocationSub: 'அருகிலுள்ள தொழிலாளர்கள் உங்களைக் கண்டறிய கடை அல்லது வேலை இடத்தை அமைக்கவும்.',
  useMyLocationBtn: 'என் தற்போதைய இடத்தைப் பயன்படுத்து',
  locatingBtn: 'இடம் தேடப்படுகிறது...',
  searchAddressPlaceholder: 'சந்தை, தெரு அல்லது நகரம் எழுதவும் (எ.கா: தி.நகர், சென்னை)',
  findOnMapBtn: 'வரைபடத்தில் தேடு',
  dragPinHint: 'சரியான இடத்தை அமைக்க வரைபடத்தில் தட்டவும் அல்லது பின்னை நகர்த்தவும்.',
  locationRequiredErr: 'வெளியிடுவதற்கு முன் வரைபடத்தில் வேலை இடத்தைத் தேர்ந்தெடுக்கவும்.',
  nearMeTitle: 'என் அருகில்',
  useLiveLocationBtn: 'என் நேரலை இடத்தைப் பயன்படுத்து',
  showAllJobsBtn: 'அனைத்தும் காட்டு',
  radiusKm: 'கி.மீ',
  listViewBtn: 'பட்டியல்',
  mapViewBtn: 'வரைபடம்',
  kmAway: 'கி.மீ தூரம்',
  getDirectionsBtn: 'வழி காட்டு',
  locationNotSet: 'இடம் அமைக்கப்படவில்லை',
  manualAreaFallback: 'அருகிலுள்ள வேலைகளைப் பார்க்க உங்கள் பகுதியை உள்ளிடவும்',
  setAreaBtn: 'பகுதியை அமை',
  gpsDeniedMsg: 'இட அனுமதி மறுக்கப்பட்டது. தொடர உங்கள் உலாவி அமைப்புகளில் நேரலை GPS ஐ இயக்கவும்.',
  gpsUnavailableMsg: 'GPS இடத்தைப் பெற முடியவில்லை. சாதன இட சேவையை இயக்கி மீண்டும் முயற்சிக்கவும்.',
  noWorkWithinRadius: '{radius} கி.மீ சுற்றளவில் வேலை எதுவும் இல்லை.',
  widenRadiusBtn: '{nextRadius} கி.மீ முயற்சி',
  signedOutBannerTitle: 'விண்ணப்பிக்க இலவச கணக்கைத் தொடங்குங்கள்',
  signedOutBannerSub:
    'வேலைகள், தூரம் மற்றும் வரைபடத்தை இலவசமாகப் பாருங்கள். விண்ணப்பிக்க, சாட் செய்ய, தொலைபேசி எண்ணைப் பார்க்க, சேமிக்க அல்லது பதிவிட உள்நுழையவும்.',
  createFreeAccountBtn: 'இலவச கணக்கு தொடங்கு',
  signInReasonApply: 'இந்த வேலைக்கு விண்ணப்பிக்க உள்நுழையவும்',
  signInReasonChat: 'கடைக்காரருடன் சாட் செய்ய உள்நுழையவும்',
  signInReasonCall: 'தொலைபேசி எண்ணைப் பார்த்து அழைக்க உள்நுழையவும்',
  signInReasonSave: 'இந்த வேலையைச் சேமிக்க உள்நுழையவும்',
  signInReasonPost: 'வேலை பதிவிட உள்நுழையவும்',
  signInReasonActivity: 'உங்கள் வேலைகள் மற்றும் விண்ணப்பங்களைப் பார்க்க உள்நுழையவும்',
  signInReasonMessages: 'உங்கள் செய்திகளைப் பார்க்க உள்நுழையவும்',
  signInToSeePhone: 'எண்ணைப் பார்க்க உள்நுழையவும்',
  viewPhoneBtn: 'எண்ணைக் காட்டு',
  saveJobBtn: 'சேமி',
  savedJobBtn: 'சேமிக்கப்பட்டது',
  viewDetailsBtn: 'விவரங்கள் பார்',
  closeBtn: 'மூடு',
  verifyPhoneToPublish: 'இந்த வேலையை வெளியிட உங்கள் தொலைபேசி எண்ணை (OTP) சரிபார்க்கவும்',
  draftSavedNote: 'உங்கள் வரைவு இந்த சாதனத்தில் தானாகச் சேமிக்கப்பட்டது',
  clearDraftBtn: 'வரைவை அழி',
  signInForAiBtn: 'குரல் மற்றும் AI நிரப்பலைப் பயன்படுத்த உள்நுழையவும் (வரைவு சேமிக்கப்பட்டிருக்கும்)',
  publishedSuccessTitle: 'உங்கள் வேலைப் பதிவு வெளியிடப்பட்டது!',
  publishedSuccessSub: 'அருகிலுள்ள தொழிலாளர்கள் இப்போது உங்கள் ஊதியம், நேரம் மற்றும் கடை விவரங்களைப் பார்க்கலாம்.',
  viewMyPostsBtn: 'என் பதிவுகளைப் பார்',
  backToWorkBoardBtn: 'வேலைப் பலகையில் பார்',
  postAnotherJobBtn: 'மற்றொரு வேலையைப் பதிவிடு',
  dailyJobLimitReached:
    'தினசரி வரம்பு முடிந்தது: 24 மணி நேரத்தில் அதிகபட்சம் 5 வேலைகள் மட்டுமே பதிவிட முடியும். பழைய பதிவுகளை "என் செயல்பாடு" பகுதியில் பார்க்கவும்.',
  dailyLimitCounter: 'இன்றைய பதிவுகள்: {used} / {max}',
  firstTimeRegTitle: 'முதல் முறை பதிவு · தொலைபேசி எண் அவசியம்',
  firstTimeRegSub:
    'வரவேற்கிறோம்! உங்கள் தொலைபேசி எண், பெயர் மற்றும் நகரத்தை ஒருமுறை சேமிக்கவும்; அடுத்த முறை உடனடியாக உள்நுழையலாம்.',
  returningWelcomeTitle: 'மீண்டும் வருக, {name}',
  firstTimeWelcomeTitle: 'பதிவு சேமிக்கப்பட்டது, {name}',
  signedInDashboardSub:
    'உங்கள் விவரங்களும் தொலைபேசி எண்ணும் சேமிக்கப்பட்டுள்ளன. கீழே வேலை, விண்ணப்பங்கள் அல்லது ஆட்சேர்ப்பை நிர்வகிக்கவும்.',
  completePhoneRequiredErr: 'பதிவை முடிக்க குறைந்தது 7 இலக்க தொலைபேசி எண்ணை உள்ளிடவும்.',
  cancelRegistrationBtn: 'ரத்து செய்து வெளியேறு',
  editProfilePhoneBtn: 'சுயவிவரம் & எண்',
  closeRecruitmentBtn: 'ஆட்சேர்ப்பை மூடு (தேவை பூர்த்தி)',
  reopenRecruitmentBtn: 'மீண்டும் திறக்கவும்',
  closePermanentlyBtn: 'நிரந்தரமாக மூடு',
  recruitmentClosedBadge: 'ஆட்சேர்ப்பு மூடப்பட்டது · தேவை பூர்த்தி',
  multiPayFilterHint: 'ஊதிய வகை (ஒன்று அல்லது அதற்கு மேல் தேர்ந்தெடுக்கவும்):',
  assistantTitle: 'காம்சேது படிவ உதவியாளர்',
  assistantSub:
    'படிவத்தை நிரப்ப சிரமமாக உள்ளதா? பேசவும் அல்லது தட்டச்சு செய்யவும்—உதவியாளர் அனைத்து விவரங்களையும் நிரப்பும்.',
  openVoiceAssistantBtn: 'குரல் உதவியாளரைத் திற (தானாக நிரப்பு)',
  assistantSpeakHint: 'வேலை, ஊதியம், நேரம், நகரம், கடை பெயர் அல்லது எண்ணைச் சொல்லுங்கள்...',
  assistantApplyFormBtn: 'படிவத்தில் நிரப்பு',
  assistantListeningLabel: 'கேட்கிறது...',
  assistantProcessingLabel: 'புரிந்துகொள்கிறது...',
  assistantReadAloudOn: 'குரல் பதில் இயக்கத்தில்',
  assistantReadAloudOff: 'குரல் பதில் நிறுத்தப்பட்டது',
  assistantMissingFields: 'இன்னும் தேவை:',
  assistantCompleteMsg: 'அனைத்து முக்கிய விவரங்களும் தயார்! படிவத்தில் நிரப்ப கீழே தட்டவும்.',
  assistantSample1:
    'நாளை மும்பை அந்தேரியில் உள்ள சர்மா கடைக்கு 2 உதவியாளர்கள் தேவை, நாள் ரூ.700, காலை 9 முதல் மாலை 7, எண் 9876543210',
  assistantSample2:
    'டெல்லி கரோல் பாக்கில் பண்டிகை பேக்கிங் வேலைக்கு 4 பேர் தேவை, நாள் ரூ.800',
  assistantSampleProfile1:
    'என் பெயர் ரமேஷ் யாதவ், புனே கோத்ரூட்டில் டெலிவரி மற்றும் லோடிங் வேலை தேவை, எண் 9822011223',
  listenJobBtn: 'கேளுங்கள்',
  listeningAudioBtn: 'ஒலிக்கிறது...',
  micBlockedTestingHint:
    'இந்த சோதனை/முன்னோட்டத்தில் மைக்ரோஃபோன் அனுமதி தடுக்கப்பட்டுள்ளது. உலாவியில் அனுமதி வழங்கவும் அல்லது கீழே தட்டச்சு செய்யவும்.',
  savedOnlyFilterBtn: 'சேமித்தவை மட்டும்',
  sampleDataBannerBtn: 'சோதனைக்கான மாதிரி வேலைகளைப் பார்',
  sampleDataActiveNote:
    'தூரம், வடிகட்டி மற்றும் வரைபடத்தை சோதிக்க மாதிரி சோதனை தரவு காட்டப்படுகிறது.',
  sampleBadge: 'மாதிரி சோதனை வேலை',
  seedRealTestJobsBtn: 'தரவுத்தளத்தில் 4 சோதனை வேலைகளைச் சேர்',
  quickPickCityLabel: 'விரைவு நகரம்:',
  subCategoryField: 'வேலை துணை வகை',
  shiftPresetField: 'வேலை நேரம் தேர்ந்தெடு',
  customOptionLabel: 'நீங்களே நேரத்தை எழுதுங்கள்',
  numberOfDaysField: 'எத்தனை நாட்கள் வேலை?',
  endDateField: 'கடைசி வேலை தேதி',
  daysCountSuffix: 'நாட்கள்',
  totalMultiDayBudget: '{days} நாட்களுக்கு மொத்தம்: ₹{total}',
  pincodeField: 'பின் குறியீடு (6 இலக்கம்)',
  pincodePlaceholder: 'எ.கா: 829122 அல்லது 400058',
  cityDropdownLabel: 'நகரம் தேர்வு',
  localityDropdownLabel: 'சந்தை / பகுதி தேர்வு',
  selectCityOption: '-- நகரத்தைத் தேர்ந்தெடுக்கவும் --',
  selectLocalityOption: '-- பகுதியைத் தேர்ந்தெடுக்கவும் --',
  recentUsedLabel: 'முன்பு பயன்படுத்தியது',
  useLastShopBtn: 'முந்தைய கடை & இடத்தை நிரப்பு',
  placeSuggestionsHint: 'பொருந்தும் இடங்கள் (குறைக்க மேலும் தட்டச்சு செய்க):',
  applyFairWageBtn: 'நியாய ஊதியம் ₹{amount} பயன்படுத்து',
  recenterGpsBtn: 'GPS இடத்திற்குச் செல்',
  workerModeBadge: 'தொழிலாளர் நிலை · வேலை தேடு',
  shopperModeBadge: 'கடைக்காரர் நிலை · ஆட்கள் தேர்வு',
  switchToWorkerBtn: 'தொழிலாளர் நிலைக்கு மாறு',
  switchToShopperBtn: 'கடைக்காரர் நிலைக்கு மாறு',
  withinRadiusLabel: '{km} கி.மீக்குள்',
  allDistancesOption: 'அனைத்து தூரம்',
  addToGoogleCalendarBtn: 'Google Calendar-இல் சேர்',
  payBasisFilterLabel: 'சம்பள முறை',
  workTypeFilterLabel: 'வேலை வகை',
  whenFilterLabel: 'வேலை தேதி',
  selectLocalityFromPin: 'PIN {pin} பகுதியைத் தேர்ந்தெடுக்கவும்',
  pinAreaOnMapBtn: 'வரைபடத்தில் பகுதியை அமை',
  locationStrictNote: '{area} பகுதியிலிருந்து {km} கி.மீக்குள் உள்ள வேலைகள் மட்டும்',
  setLocationToSeeWorkTitle: 'அருகிலுள்ள வேலைகளைப் பார்க்க உங்கள் பகுதி, நகரம் அல்லது GPS அமைக்கவும்',
  changeAreaBtn: 'பகுதி / நகரத்தை மாற்று',
  withdrawBtn: 'விண்ணப்பத்தைத் திரும்பப் பெறு',
  withdrawnBadge: 'திரும்பப் பெறப்பட்டது',
  cancelJobBtn: 'வேலையை ரத்து செய்',
  statusCancelled: 'ரத்து செய்யப்பட்டது',
  cancelReasonField: 'காரணம் (விருப்பம்)',
  cancelReasonPlaceholder: 'எ.கா: திட்டம் மாறியது அல்லது வேறு வேலை கிடைத்தது',
  confirmWithdrawTitle: 'இந்த விண்ணப்பத்தைத் திரும்பப் பெறவா?',
  confirmWithdrawBtn: 'ஆம், திரும்பப் பெறு',
  keepApplicationBtn: 'விண்ணப்பத்தை வைத்திரு',
  confirmCancelJobTitle: 'இந்த வேலையை ரத்து செய்யவா?',
  confirmCancelJobBtn: 'ஆம், ரத்து செய்',
  keepJobBtn: 'வேலையைத் தொடரவும்',
  cancelledByWorkerLabel: 'தொழிலாளர் திரும்பப் பெற்றார்',
  cancelledByEmployerLabel: 'கடைக்காரர் ரத்து செய்தார்',
  cancelledByEmployerBadge: 'முதலாளி வேலையை ரத்து செய்தார்',
  findSimilarNearbyBtn: 'அருகிலுள்ள இதே போன்ற வேலைகளைத் தேடு',
  systemMsgEmployerCancelled: 'முதலாளி இந்த வேலையை ரத்து செய்துவிட்டார்',
  systemMsgWorkerWithdrew: 'தொழிலாளி விண்ணப்பத்தைத் திரும்பப் பெற்றார்',
  chatDisabledCancelled: 'இந்த வேலை அல்லது விண்ணப்பம் ரத்து செய்யப்பட்டதால் உரையாடல் மூடப்பட்டுள்ளது.',
  chatDisabledDeclined: 'இந்த விண்ணப்பம் நிராகரிக்கப்பட்டதால் உரையாடல் மூடப்பட்டுள்ளது.',
  jobNotOpenForDecision: 'இந்த வேலை இனி விண்ணப்பங்களுக்குத் திறந்திருக்காது.',
  partialCancelRetryMsg: 'சில விண்ணப்பங்கள் இன்னும் ரத்து செய்யப்படவில்லை. முடிக்க மீண்டும் முயற்சிக்கவும்.',
  retryCancelBtn: 'ரத்து செய்வதை மீண்டும் முயற்சிக்கவும்',
  micBrowserFallbackHint: 'அடுத்த முறை தட்டும்போது உலாவியின் குரல் அறிதல் பயன்படுத்தப்படும்.',
  assistantLiveSyncedNote: 'விவரங்கள் படிவப் பெட்டிகளில் தானாக நிரப்பப்பட்டன. மேலும் சேர்க்கவும் அல்லது முடிக்கவும்.',
  assistantCancelEraseBtn: 'ரத்து செய்து சேர்த்ததை அழி',
  archiveJobBtn: 'காப்பகம்',
  archivedJobsBtn: 'காப்பகம்',
  archivedJobsTitle: 'காப்பகப்படுத்திய வேலைகள் (நீங்கள் நீக்கியவை)',
  archivedJobsEmpty: 'இன்னும் காப்பகப்படுத்திய வேலைகள் இல்லை. மறைத்துப் பின்னர் பார்க்க காப்பகம் என்பதைத் தட்டவும்.',
  restoreJobBtn: 'மீண்டும் பட்டியலில் சேர்',
  jobArchivedToast: '"{title}" காப்பகத்திற்கு நகர்த்தப்பட்டது.',
  undoBtn: 'திரும்பப் பெறு',
  clearArchiveBtn: 'காப்பகத்தை அழி',
  liveLocationRequiredBoardTitle: 'அருகிலுள்ள வேலைகளைப் பார்க்க நேரலை இடத்தை இயக்கவும்',
  liveLocationRequiredBoardSub:
    'உங்கள் தற்போதைய GPS இடத்திலிருந்து 5 முதல் 50 கி.மீக்குள் உள்ள உள்ளூர் வேலைகளை மட்டுமே காம்சேது காட்டுகிறது. வேலைகள் அல்லது விவரங்களைப் பார்க்க நேரலை இட அனுமதியை வழங்கவும்.',
  gpsDeniedStrictMsg:
    'நேரலை இட அனுமதி தடுக்கப்பட்டுள்ளது. உங்கள் உலாவி தள அமைப்புகளில் இட அனுமதியை இயக்கி மீண்டும் முயற்சிக்கவும்.',
  gpsUnavailableStrictMsg:
    'உங்கள் நேரலை GPS இடத்தைப் பெற முடியவில்லை. சாதனத்தின் இடம் / GPS ஐ இயக்கி மீண்டும் முயற்சிக்கவும்.',
  retryLiveLocationBtn: 'நேரலை இடத்தை மீண்டும் முயற்சிக்கவும்',
  liveLocationActiveBadge: 'நேரலை GPS சரிபார்க்கப்பட்டது',
  postingRangeLabel: 'நேரலை GPS சுற்றளவு வரம்பு',
  liveLocationPostRequiredErr:
    'முதலில் உங்கள் நேரலை GPS இடத்தை இயக்கவும். உங்கள் நேரலை இடத்திலிருந்து 5–50 கி.மீக்குள் மட்டுமே வேலைகளைப் பதிவிட முடியும்.',
  postLocationOutOfRangeErr:
    'இந்த இடம் {dist} கி.மீ தொலைவில் உள்ளது; இது உங்கள் {km} கி.மீ நேரலை இட வரம்பிற்கு வெளியே உள்ளது. {km} கி.மீக்குள் உள்ள இடத்தைத் தேர்ந்தெடுக்கவும்.',
  verifiedLiveCityBadge: 'நேரலை GPS நகரம்',
  withinMaxKmHint: 'அதிகபட்சம் 50 கி.மீ',
  offlineBannerText: 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள் — இந்தச் சாதனத்தில் சேமிக்கப்பட்ட கடைசியாகப் பார்த்த வேலைகள் காட்டப்படுகின்றன.',
  offlineLastViewedTitle: 'கடைசியாகப் பார்த்த வேலைகள் (ஆஃப்லைன்)',
  offlineLastViewedSub: 'புதிய அருகிலுள்ள வேலைகளைப் பார்க்க, விண்ணப்பிக்க அல்லது அரட்டை செய்ய இணையத்துடன் இணையுங்கள்.',
  offlineNoCachedJobs: 'இந்தச் சாதனத்தில் சமீபத்தில் பார்த்த வேலைகள் எதுவும் இன்னும் சேமிக்கப்படவில்லை.',
  installAppBtn: 'ஆப்பை நிறுவு',
  installIosTitle: 'உங்கள் ஃபோனில் KaamSetu-வை நிறுவுங்கள்',
  installIosSteps: 'Safari-யில் Share பொத்தானைத் தட்டி, பின்னர் "Add to Home Screen"-ஐத் தேர்ந்தெடுக்கவும்.',
  updateAvailableMsg: 'புதிய பதிப்பு உள்ளது — புதுப்பிக்கத் தட்டவும்',
  refreshNowBtn: 'புதுப்பி',
  dismissBtn: 'மூடு',
  setYourAreaTitle: 'வேலைகளைப் பார்க்க உங்கள் பகுதியை அமைக்கவும்',
  setYourAreaSub:
    'அருகிலுள்ள வேலைகளைப் பார்க்க நேரலை GPS-ஐ இயக்கவும் அல்லது உங்கள் நகரம், சந்தை அல்லது 6-இலக்க பின்கோடைத் தேடவும்.',
  searchAreaInputPlaceholder: 'நகரம், சந்தை அல்லது 6-இலக்க பின்கோட் தேடுங்கள்...',
  manualAreaActiveBadge: 'பகுதி அமைக்கப்பட்டது',
  useAnotherAreaBtn: 'வேறு பகுதி / பின்கோட் தேர்வு செய்',
  showJobsWithoutLocationToggle: 'இடம் இல்லாத வேலைகளையும் காட்டு',
  showJobsWithoutLocationHint: 'வரைபட பின் இல்லாத பழைய வேலைகளையும் காட்டு',
  approximateLocationBanner: 'தோராயமான இடம் - வரைபடத்தில் உறுதிப்படுத்தவும்',
  approximateLocationSub:
    'இந்த பின் பகுதி/பின்கோட் மையம் அல்லது AI உரையிலிருந்து வைக்கப்பட்டது. வெளியிடும் முன் கடையின் சரியான இடத்திற்கு பின்-ஐ நகர்த்தவும் அல்லது கீழே உறுதிப்படுத்தவும்.',
  confirmMapPinBtn: 'வரைபடத்தில் பின்-ஐ உறுதி செய்',
  locationConfirmedBadge: 'பின் உறுதி செய்யப்பட்டது',
  approximateBadge: 'தோராயமானது',
  confirmApproximatePinErr:
    'வெளியிடும் முன் வரைபடத்தில் உள்ள தோராயமான பின்-ஐ உறுதிப்படுத்தவும் அல்லது நகர்த்தவும்.',
  areaNotFoundErr:
    'அந்த நகரம், பகுதி அல்லது பின்கோட் கிடைக்கவில்லை. பரிந்துரைகளிலிருந்து தேர்வு செய்யவும்.',
  pasteMapsLinkLabel: 'Google Maps இணைப்பை ஒட்டவும்',
  pasteMapsLinkPlaceholder: 'https://maps.app.goo.gl/... அல்லது Google Maps இணைப்பு',
  resolveMapsLinkBtn: 'பின் பெறுக',
  resolvingMapsLinkBtn: 'சரிபார்க்கிறது...',
  mapsLinkHint: 'இணைப்பு பெறுவது எப்படி: Google Maps திறந்து, கடையைக் கண்டறிந்து, Share தட்டி இங்கே ஒட்டவும்.',
  mapsLinkNoCoordsErr:
    'அந்த இணைப்பில் வரைபட ஆயத்தொலைவுகள் இல்லை. நேரடி Google Maps கடை இணைப்பை ஒட்டவும் அல்லது வரைபடத்தில் பின்-ஐ நகர்த்தவும்.',
  mapsLinkResolvedNote: 'Google Maps இணைப்பிலிருந்து இடம் பின் செய்யப்பட்டது.',
  openInGoogleMapsBtn: 'Google Maps-இல் திற',
  searchOnGoogleBtn: 'Google-இல் தேடு',
  mapTypeStreet: 'வரைபடம்',
  mapTypeSatellite: 'செயற்கைக்கோள்',
  neverPayBannerTitle: 'வேலை பெற ஒருபோதும் பணம் கொடுக்காதீர்கள்',
  neverPayBannerSub:
    'உண்மையான கடைக்காரர்கள் பதிவுக் கட்டணம், டெபாசிட் அல்லது முன்பணம் கேட்க மாட்டார்கள். பணம் கேட்பவர்களை உடனே புகார் செய்யவும்.',
  safetyRulesBtn: 'பாதுகாப்பு விதிகள்',
  reportBtn: 'புகார் செய்',
  blockBtn: 'தடு (Block)',
  reportAndBlockTitle: 'புகார் அல்லது தடுப்பு',
  reportJobTitle: 'இந்த வேலை பதிவைப் புகார் செய்',
  reportUserTitle: 'இந்தப் பயனரைப் புகார் செய்',
  reportReasonLabel: 'புகார் செய்வதற்கான காரணம்?',
  reportDetailsLabel: 'கூடுதல் விவரம் (விருப்பம்)',
  reportDetailsPlaceholder: 'என்ன நடந்தது என்பதை சுருக்கமாக எழுதவும்...',
  alsoBlockUserToggle: 'இந்தப் பயனரைத் தடுத்து அவர்களின் பதிவுகள் & அரட்டைகளை மறைக்கவும்',
  alsoHideJobToggle: 'என் வேலைப் பலகையிலிருந்தும் இந்த வேலையை மறைக்கவும்',
  submitReportBtn: 'புகாரை அனுப்பு',
  blockOnlyBtn: 'தடுக்க மட்டும்',
  reportSubmittedMsg: 'புகார் பதிவு செய்யப்பட்டது. KaamSetu-வை பாதுகாப்பாக வைத்திருக்க உதவியதற்கு நன்றி.',
  alreadyReportedMsg: 'இதற்கான புகாரை நீங்கள் ஏற்கனவே பதிவு செய்துள்ளீர்கள்.',
  blockedSuccessMsg: 'தடுக்கப்பட்டு உங்கள் பார்வையிலிருந்து மறைக்கப்பட்டது.',
  blockedListTitle: 'தடுக்கப்பட்ட கணக்குகள் & மறைக்கப்பட்ட வேலைகள்',
  blockedListEmpty: 'தடுக்கப்பட்ட கணக்குகள் அல்லது மறைக்கப்பட்ட வேலைகள் இல்லை.',
  unblockBtn: 'தடையை நீக்கு',
  unhideJobBtn: 'மீண்டும் காட்டு',
  signInReasonReport: 'புகார் செய்ய அல்லது தடுக்க உள்நுழையவும்.',
  confirmBlockUserBtn: 'பயனரைத் தடு',
  privacyPolicyLink: 'தனியுரிமைக் கொள்கை',
  termsOfUseLink: 'பயன்பாட்டு விதிகள்',
  dpdpConsentCheckbox:
    'தனியுரிமைக் கொள்கை மற்றும் பயன்பாட்டு விதிகளை ஏற்றுக்கொள்கிறேன்; DPDP Act 2023-ன் கீழ் என் சுயவிவரத் தரவைப் பயன்படுத்த சம்மதிக்கிறேன்.',
  dpdpConsentRequiredErr: 'தொடர தனியுரிமைக் கொள்கை மற்றும் சம்மதப் பெட்டியைத் தேர்ந்தெடுக்கவும்.',
  dpdpConsentedStatus: 'DPDP சம்மதம் பதிவு செய்யப்பட்டது',
  legalPrivacyTitle: 'தனியுரிமைக் கொள்கை (DPDP Act 2023)',
  legalTermsTitle: 'பயன்பாட்டு விதிகள் & பாதுகாப்பு',
  legalPrivacySections: [
    {
      heading: '1. நாங்கள் சேகரிக்கும் தகவல்கள்',
      body: 'உள்ளூர் வேலை மற்றும் உதவியாளர்களை இணைக்க மட்டுமே KaamSetu உங்கள் பெயர், பங்கு (தொழிலாளர்/கடைக்காரர்), நகரம்/பகுதி, மொழி மற்றும் திறன்களைச் சேகரிக்கிறது.',
    },
    {
      heading: '2. தொலைபேசி எண் & மின்னஞ்சல் பாதுகாப்பு',
      body: 'உங்கள் தனிப்பட்ட மின்னஞ்சல் மற்றும் எண் உரிமையாளர் பெட்டகத்தில் பாதுகாப்பாக இருக்கும். கடைக்காரர் அனுமதித்தால் மட்டுமே உள்நுழைந்தவர்களுக்கு வேலை எண் தெரியும்.',
    },
    {
      heading: '3. தொழிலாளரின் நேரலை இருப்பிடம் தனிப்பட்டது',
      body: 'உங்கள் நேரலை GPS அல்லது தேடிய பின்கோட் தூரத்தைக் கணக்கிட உலாவியில் மட்டுமே இருக்கும்; தரவுத்தளத்தில் சேமிக்கப்படாது.',
    },
    {
      heading: '4. DPDP Act 2023 உரிமைகள்',
      body: 'நீங்கள் எப்போது வேண்டுமானாலும் உங்கள் தகவலைப் பார்க்கலாம், மாற்றலாம், சம்மதத்தைத் திரும்பப் பெறலாம் அல்லது தவறானவர்களைத் தடுக்கலாம்.',
    },
  ],
  legalTermsSections: [
    {
      heading: '1. கட்டணமில்லா தளம் (Zero-Fee)',
      body: 'KaamSetu இலவசம். வேலைக்காக பதிவுக் கட்டணம், டெபாசிட் அல்லது முன்பணம் கேட்பது கடுமையாகத் தடைசெய்யப்பட்டுள்ளது.',
    },
    {
      heading: '2. உண்மையான வேலை & கூலி விவரம்',
      body: 'கடைக்காரர்கள் சரியான தேதி, நேரம், இடம் மற்றும் கூலியைக் குறிப்பிட வேண்டும். ஸ்பாம் தடுக்க 24 மணி நேரத்தில் அதிகபட்சம் 5 பதிவுகள் மட்டுமே.',
    },
    {
      heading: '3. மரியாதையான நடத்தை & மதிப்பீடு',
      body: 'இரு தரப்பினரும் மரியாதையுடன் நடந்து, ஒப்புக்கொண்ட நேரத்தைப் பின்பற்ற வேண்டும். வேலை முடிந்ததும் நேர்மையான மதிப்பீடு வழங்கவும்.',
    },
  ],
  grievanceNote: 'தரவு உதவி: {email} · சுயவிவரத்தில் தகவலை எப்போதும் மாற்றலாம்.',
  requestDeletionBtn: 'கணக்கை நீக்கக் கோரிக்கை இடுங்கள்',
  requestDeletionTitle: 'கணக்கை நீக்கக் கோரிக்கை இடுங்கள்',
  requestDeletionConfirmSub:
    'DPDP சட்டம் 2023 இன்படி உங்கள் கணக்கு நீக்கக் கோரிக்கை பதிவு செய்யப்படும்.',
  deletionReasonLabel: 'காரணம் (விருப்பம்)',
  deletionReasonPlaceholder: 'எ.கா: இனி இந்தக் கணக்கு தேவையில்லை',
  confirmDeletionBtn: 'கோரிக்கையை உறுதிசெய்',
  deletionRequestedBadge: 'கணக்கு நீக்கக் கோரிக்கை பதிவு செய்யப்பட்டது',
  deletionRequestedDesc:
    'உங்கள் கணக்கு நீக்கக் கோரிக்கை சேமிக்கப்பட்டது. உதவிக்கு {email} முகவரிக்கு எழுதுங்கள்.',
  deletionSignOutBtn: 'இப்போதே வெளியேறுங்கள்',
  markWorkCompletedBtn: 'வேலை முடிந்தது',
  rateShopkeeperBtn: 'கடைக்காரரை மதிப்பிடு',
  rateWorkerBtn: 'தொழிலாளரை மதிப்பிடு',
  ratingModalTitle: 'வேலை அனுபவத்தை மதிப்பிடுங்கள்',
  ratingStarsLabel: '1 முதல் 5 நட்சத்திரங்கள் தேர்ந்தெடுக்கவும்',
  ratingQuickTagsLabel: 'விரைவு குறிச்சொற்கள் (அதிகபட்சம் 4)',
  ratingCommentLabel: 'சிறிய கருத்து (விருப்பம்)',
  ratingCommentPlaceholder: 'எ.கா: வேலை முடிந்ததும் சரியான நேரத்தில் பணம் கொடுத்தார்...',
  submitRatingBtn: 'மதிப்பீட்டைச் சேமி',
  ratingStarsRequiredErr: 'சேமிக்கும் முன் 1 முதல் 5 நட்சத்திரங்களைத் தேர்ந்தெடுக்கவும்.',
  ratingSubmittedBadge: 'மதிப்பிடப்பட்டது',
  myRatingsTitle: 'என் மதிப்பீடுகள் & கருத்துகள்',
  noRatingsYet: 'இதுவரை மதிப்பீடுகள் எதுவும் இல்லை.',
  ratingCountLabel: 'மதிப்பீடுகள்',
  newEmployerLabel: 'புதியது',
  statusHidden: 'மறைக்கப்பட்டது (புகார்)',
  ratingAfterWorkDateNote: 'வேலை தேதி முடிந்த பிறகு மதிப்பீடு திறக்கும்',
  reportAutoHiddenMsg: 'புகார் சேமிக்கப்பட்டது. 3 வேறுபட்ட புகார்களுக்குப் பிறகு பொது பட்டியலிலிருந்து மறைக்கப்பட்டது.',
  deletionCompletedBadge: 'தரவு நீக்கப்பட்டது & அரட்டை/மதிப்பீடுகள் அடையாளமற்றதாக்கப்பட்டன',
  ownerReviewBtn: 'உரிமையாளர் ஆய்வு',
  ownerReviewTitle: 'உரிமையாளர் கட்டுப்பாடு & தனியுரிமை ஆய்வு',
  ownerReviewSub: '3 புகார்களால் மறைக்கப்பட்டவை மற்றும் கணக்கு நீக்கக் கோரிக்கைகளைப் பார்க்கவும்.',
  ownerReportsTab: 'புகார் செய்யப்பட்டவை',
  ownerDeletionsTab: 'நீக்கக் கோரிக்கைகள்',
  ownerNoReportedItems: 'தற்போது புகார்கள் எதுவும் இல்லை.',
  ownerHiddenBadge: 'பொது பட்டியலிலிருந்து மறைக்கப்பட்டது',
  ownerDismissUnhideBtn: 'தள்ளுபடி செய்து மீட்டெடு',
  ownerKeepHiddenBtn: 'மறைத்தே வை',
  ownerRestoredSuccessMsg: 'புகார்கள் தள்ளுபடி செய்யப்பட்டு மீண்டும் காட்டப்பட்டது.',
  ownerKeptHiddenSuccessMsg: 'பொது பட்டியலிலிருந்து மறைத்தே வைக்கப்பட்டது.',
  ownerAuthDeleteNote:
    'செயல்படுத்து என்பதைக் கிளிக் செய்தால் Firestore சுயவிவரம், தனிப்பட்ட தகவல், சேமித்த வேலைகள் நீக்கப்பட்டு அரட்டை/மதிப்பீடுகள் அடையாளமற்றதாக்கப்படும். பிறகு Firebase Console -> Authentication -> Users இல் கணக்கை நீக்கவும்.',
  ownerNoDeletionRequests: 'கணக்கு நீக்கக் கோரிக்கைகள் இன்னும் இல்லை.',
  ownerProcessDeletionBtn: 'தரவை நீக்கி அடையாளமற்றதாக்கு',
  ownerDeletionProcessedMsg: 'பயனர் தரவு நீக்கப்பட்டு அடையாளமற்றதாக்கப்பட்டது.',
  ratingTags: {
    on_time_pay: 'நேரத்திற்கு சம்பளம்',
    clear_work: 'தெளிவான வேலை',
    respectful: 'மரியாதையான நடத்தை',
    safe_workplace: 'பாதுகாப்பான இடம்',
    fair_wage: 'நியாயமான கூலி',
    late_pay: 'தாமதமான பணம்',
    unclear_work: 'தெளிவற்ற வேலை',
    punctual: 'நேரந்தவறாதவர்',
    hardworking: 'கடின உழைப்பாளி',
    polite: 'பணிவானவர்',
    skilled: 'திறமையானவர்',
    reliable: 'நம்பகமானவர்',
  },
  reportReasons: {
    advance_fee_scam: 'பணம் அல்லது முன்பணம் கேட்கிறார்',
    fake_job: 'போலி அல்லது தவறான வேலை',
    abusive_behavior: 'தவறான அல்லது அவமதிக்கும் நடத்தை',
    harassment: 'தொந்தரவு / ஸ்பாம் அழைப்பு',
    wrong_info: 'தவறான கூலி அல்லது இடம்',
    spam: 'ஸ்பாம் / மீண்டும் மீண்டும் பதிவு',
    other: 'பிற பாதுகாப்பு பிரச்சனை',
  },
  schedules: {
    today: 'இன்று',
    tomorrow: 'நாளை',
    day_after: 'நாளை மறுநாள்',
    specific_date: 'குறிப்பிட்ட / பண்டிகை தேதி',
    date_range: 'பல நாட்கள் வேலை',
  },
  wageTypes: {
    daily: 'நாள் ஒன்றுக்கு',
    hourly: 'மணிக்கு',
    monthly: 'மாதத்திற்கு',
    festival: 'பண்டிகை / 1 நாள்',
  },
  categories: {
    shop_helper: 'கடை உதவியாளர்',
    loading: 'சரக்கு ஏற்றி இறக்குதல்',
    delivery: 'உள்ளூர் டெலிவரி',
    cleaning: 'சுத்தம் செய்தல்',
    festival_staff: 'பண்டிகை / நிகழ்வு உதவி',
    sales: 'விற்பனை உதவியாளர்',
    packaging: 'பேக்கிங் வேலை',
    kitchen: 'சமையல் / தேநீர் உதவி',
    security: 'காவலாளி',
    other: 'பிற உள்ளூர் வேலை',
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en,
  hi,
  mr,
  bn,
  ta,
};
