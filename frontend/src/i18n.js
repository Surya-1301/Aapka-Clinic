const LANG_STORAGE_KEY = 'aapka_clinic_lang';

export function getSavedLanguage() {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang === 'hi' ? 'hi' : 'en');
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export const TRANSLATIONS = {
  en: {
    navBook: 'Book Token',
    navConfirm: 'Confirm',
    navQueue: 'Live Queue',
    privacyLink: 'Privacy & Legal Terms',
    bookTitle: 'Book OPD Token',
    bookSubtitle: 'Reserve your spot online and skip the waiting line.',
    selectClinic: 'Select Clinic',
    selectDoctor: 'Select Doctor / OPD',
    visitDay: 'Visit Day',
    today: 'Today',
    tomorrow: 'Tomorrow',
    patientName: 'Patient Name',
    patientNamePlaceholder: 'Enter full name',
    mobileNumber: 'Mobile Number',
    mobilePlaceholder: '10-digit mobile number',
    bookButton: 'Book Token',
    booking: 'Booking...',
    bookingClosed: 'Online token booking is currently closed.',
    noDoctors: 'No doctors available for this clinic yet.',
    estWait: 'Est. wait',
    mins: 'mins',
    confirmTitle: 'Token Confirmed',
    yourToken: 'Your Token',
    estimatedTime: 'Estimated Time',
    viewLiveQueue: 'View Live Queue',
    shareWhatsApp: 'Share on WhatsApp',
    cancelToken: 'Cancel Token',
    noActiveToken: 'No active token booked yet.',
    bookNow: 'Book a Token',
    liveQueueTitle: 'Live Queue',
    nowServing: 'NOW SERVING',
    upNext: 'UP NEXT',
    aheadOfYou: 'Ahead of you',
    noServing: 'No patient is currently being served',
    noWaiting: 'No patients waiting',
    voiceOn: 'Voice on',
    voiceOff: 'Voice off',
    opd: 'OPD',
    callToBookTitle: 'Prefer to book by phone?',
    callToBookDesc: 'Call our automated voice booking line to reserve a token without filling out the form.',
    callNow: 'Call to Book',
    talkToAiTitle: 'Book with AI Voice',
    talkToAiDesc: 'Speak your name and mobile number — our AI books your token and reads it aloud.',
    talkToAiStart: 'Talk to AI',
    talkToAiListening: 'Listening…',
    talkToAiThinking: 'AI is thinking…',
    talkToAiStop: 'Stop',
    talkToAiTapMic: 'Tap Mic to Speak',
    talkToAiPlaceholder: 'Or type your reply…',
    talkToAiSend: 'Send',
  },
  hi: {
    navBook: 'टोकन बुक करें',
    navConfirm: 'पुष्टि',
    navQueue: 'लाइव कतार',
    privacyLink: 'गोपनीयता और कानूनी शर्तें',
    bookTitle: 'ओपीडी टोकन बुक करें',
    bookSubtitle: 'ऑनलाइन अपना नंबर बुक करें और लाइन से बचें।',
    selectClinic: 'क्लिनिक चुनें',
    selectDoctor: 'डॉक्टर / ओपीडी चुनें',
    visitDay: 'विजिट का दिन',
    today: 'आज',
    tomorrow: 'कल',
    patientName: 'मरीज का नाम',
    patientNamePlaceholder: 'पूरा नाम दर्ज करें',
    mobileNumber: 'मोबाइल नंबर',
    mobilePlaceholder: '10 अंकों का मोबाइल नंबर',
    bookButton: 'टोकन बुक करें',
    booking: 'बुक हो रहा है...',
    bookingClosed: 'ऑनलाइन टोकन बुकिंग अभी बंद है।',
    noDoctors: 'इस क्लिनिक के लिए अभी कोई डॉक्टर उपलब्ध नहीं है।',
    estWait: 'अनुमानित प्रतीक्षा',
    mins: 'मिनट',
    confirmTitle: 'टोकन कन्फर्म हो गया',
    yourToken: 'आपका टोकन',
    estimatedTime: 'अनुमानित समय',
    viewLiveQueue: 'लाइव कतार देखें',
    shareWhatsApp: 'व्हाट्सएप पर शेयर करें',
    cancelToken: 'टोकन रद्द करें',
    noActiveToken: 'अभी कोई सक्रिय टोकन बुक नहीं है।',
    bookNow: 'टोकन बुक करें',
    liveQueueTitle: 'लाइव कतार',
    nowServing: 'अभी चल रहा है',
    upNext: 'अगला नंबर',
    aheadOfYou: 'आपसे आगे',
    noServing: 'अभी कोई मरीज केबिन में नहीं है',
    noWaiting: 'कोई मरीज प्रतीक्षा में नहीं है',
    voiceOn: 'आवाज़ चालू',
    voiceOff: 'आवाज़ बंद',
    opd: 'ओपीडी',
    callToBookTitle: 'फ़ोन कॉल से टोकन बुक करें',
    callToBookDesc: 'फॉर्म भरे बिना टोकन बुक करने के लिए हमारी ऑटोमेटेड वॉइस बुकिंग लाइन पर कॉल करें।',
    callNow: 'कॉल करके बुक करें',
    talkToAiTitle: 'AI वॉइस से बुक करें',
    talkToAiDesc: 'अपना नाम और मोबाइल नंबर बोलें — हमारा AI आपका टोकन बुक करके बोलकर बताएगा।',
    talkToAiStart: 'AI से बात करें',
    talkToAiListening: 'सुन रहा है…',
    talkToAiThinking: 'AI सोच रहा है…',
    talkToAiStop: 'रोकें',
    talkToAiTapMic: 'बोलने के लिए माइक दबाएं',
    talkToAiPlaceholder: 'या यहाँ लिखें…',
    talkToAiSend: 'भेजें',
  },
};

export function getT(lang) {
  return TRANSLATIONS[lang === 'hi' ? 'hi' : 'en'];
}

export function buildVoiceAnnouncement(token, lang) {
  if (!token) return '';
  if (lang === 'hi') {
    return `टोकन नंबर ${token.number}, ${token.patientName}, कृपया ${token.opdName || 'ओपीडी'} में आएं।`;
  }
  return `Token number ${token.number}, ${token.patientName}, please proceed to ${token.opdName || 'OPD'}.`;
}
