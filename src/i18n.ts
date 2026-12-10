import { JobCategory, LanguageCode, ScheduleType, WageType } from './types';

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
  helperBotTitle: string;
  helperBotSubtitle: string;
  helperBotPlaceholder: string;
  helperQuickQ1: string;
  helperQuickQ2: string;
  helperQuickQ3: string;
  askSafetyHelp: string;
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
  helperBotTitle: 'Help & Safety Guide',
  helperBotSubtitle: 'Ask simple questions about applying or staying safe with unknown shops.',
  helperBotPlaceholder: 'Ask a question (e.g. How do I apply? Is this job safe?)',
  helperQuickQ1: 'How do I apply?',
  helperQuickQ2: 'Is this job safe?',
  helperQuickQ3: 'Safety tips for unknown shops',
  askSafetyHelp: 'Safety Help',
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
  gpsDeniedMsg: 'Location permission was denied. Enter your area below or tap Show all.',
  gpsUnavailableMsg: 'Could not read GPS location. Enter your area below or tap Show all.',
  noWorkWithinRadius: 'No open work within {radius} km.',
  widenRadiusBtn: 'Try {nextRadius} km',
  schedules: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    day_after: 'Day After Tomorrow',
    specific_date: 'Specific / Festival Date',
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
  helperBotTitle: 'मदद और सुरक्षा गाइड',
  helperBotSubtitle: 'आवेदन करने या अनजान दुकान की सुरक्षा जांचने के बारे में आसान सवाल पूछें।',
  helperBotPlaceholder: 'अपना सवाल पूछें (जैसे: आवेदन कैसे करें? क्या यह काम सुरक्षित है?)',
  helperQuickQ1: 'आवेदन कैसे करें?',
  helperQuickQ2: 'क्या यह काम सुरक्षित है?',
  helperQuickQ3: 'अनजान दुकान के लिए सुरक्षा टिप्स',
  askSafetyHelp: 'सुरक्षा मदद',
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
  gpsDeniedMsg: 'लोकेशन की अनुमति नहीं मिली। नीचे अपना इलाका लिखें या "सभी दिखाएं" चुनें।',
  gpsUnavailableMsg: 'GPS लोकेशन नहीं मिल सकी। नीचे अपना इलाका लिखें या "सभी दिखाएं" चुनें।',
  noWorkWithinRadius: '{radius} किमी के अंदर कोई खुला काम नहीं मिला।',
  widenRadiusBtn: '{nextRadius} किमी में देखें',
  schedules: {
    today: 'आज',
    tomorrow: 'कल',
    day_after: 'परसों',
    specific_date: 'तारीख / त्योहार का दिन',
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
  helperBotTitle: 'मदत आणि सुरक्षा मार्गदर्शक',
  helperBotSubtitle: 'अर्ज कसा करावा किंवा नवीन दुकानाची सुरक्षितता कशी तपासावी ते विचारा.',
  helperBotPlaceholder: 'प्रश्न विचारा (उदा. अर्ज कसा करावा? हे काम सुरक्षित आहे का?)',
  helperQuickQ1: 'अर्ज कसा करावा?',
  helperQuickQ2: 'हे काम सुरक्षित आहे का?',
  helperQuickQ3: 'अनोळखी दुकानासाठी सुरक्षा टिप्स',
  askSafetyHelp: 'सुरक्षा मदत',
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
  gpsDeniedMsg: 'लोकेशन परवानगी नाकारली आहे. खाली भाग लिहा किंवा सर्व दाखवा निवडा.',
  gpsUnavailableMsg: 'GPS लोकेशन मिळाले नाही. खाली भाग लिहा किंवा सर्व दाखवा निवडा.',
  noWorkWithinRadius: '{radius} किमी मध्ये कोणतेही काम सापडले नाही.',
  widenRadiusBtn: '{nextRadius} किमी पहा',
  schedules: {
    today: 'आज',
    tomorrow: 'उद्या',
    day_after: 'परवा',
    specific_date: 'ठराविक / सणाची तारीख',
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
  helperBotTitle: 'সহায়তা ও নিরাপত্তা গাইড',
  helperBotSubtitle: 'কীভাবে আবেদন করবেন বা অচেনা দোকানে নিরাপদ থাকবেন তা জিজ্ঞাসা করুন।',
  helperBotPlaceholder: 'প্রশ্ন লিখুন (যেমন: কীভাবে আবেদন করব? কাজটি কি নিরাপদ?)',
  helperQuickQ1: 'কীভাবে আবেদন করব?',
  helperQuickQ2: 'এই কাজটি কি নিরাপদ?',
  helperQuickQ3: 'অচেনা দোকানের জন্য নিরাপত্তা টিপস',
  askSafetyHelp: 'নিরাপত্তা সহায়তা',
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
  gpsDeniedMsg: 'লোকেশন অনুমতি দেওয়া হয়নি। নিচে এলাকা লিখুন বা সব দেখুন চাপুন।',
  gpsUnavailableMsg: 'GPS লোকেশন পাওয়া যায়নি। নিচে এলাকা লিখুন বা সব দেখুন চাপুন।',
  noWorkWithinRadius: '{radius} কিমির মধ্যে কোনো খোলা কাজ পাওয়া যায়নি।',
  widenRadiusBtn: '{nextRadius} কিমি দেখুন',
  schedules: {
    today: 'আজ',
    tomorrow: 'আগামীকাল',
    day_after: 'পরশু',
    specific_date: 'নির্দিষ্ট / উৎসবের তারিখ',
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
  helperBotTitle: 'உதவி மற்றும் பாதுகாப்பு வழிகாட்டி',
  helperBotSubtitle: 'விண்ணப்பிப்பது அல்லது புதிய கடைகளின் பாதுகாப்பு பற்றி எளிய கேள்விகள் கேட்கவும்.',
  helperBotPlaceholder: 'கேள்வி கேளுங்கள் (எ.கா: எப்படி விண்ணப்பிப்பது? இது பாதுகாப்பானதா?)',
  helperQuickQ1: 'எப்படி விண்ணப்பிப்பது?',
  helperQuickQ2: 'இந்த வேலை பாதுகாப்பானதா?',
  helperQuickQ3: 'தெரியாத கடைகளுக்கான பாதுகாப்பு குறிப்புகள்',
  askSafetyHelp: 'பாதுகாப்பு உதவி',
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
  gpsDeniedMsg: 'இட அனுமதி மறுக்கப்பட்டது. கீழே பகுதியை உள்ளிடவும் அல்லது அனைத்தும் காட்டு என்பதைத் தட்டவும்.',
  gpsUnavailableMsg: 'GPS இடத்தைப் பெற முடியவில்லை. கீழே பகுதியை உள்ளிடவும் அல்லது அனைத்தும் காட்டு என்பதைத் தட்டவும்.',
  noWorkWithinRadius: '{radius} கி.மீ சுற்றளவில் வேலை எதுவும் இல்லை.',
  widenRadiusBtn: '{nextRadius} கி.மீ முயற்சி',
  schedules: {
    today: 'இன்று',
    tomorrow: 'நாளை',
    day_after: 'நாளை மறுநாள்',
    specific_date: 'குறிப்பிட்ட / பண்டிகை தேதி',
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
