import type { LanguageCode } from '../types/verification.ts';

export const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string; native: string }> = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export const UI_COPY: Record<
  LanguageCode,
  {
    navHome: string;
    navAbout: string;
    navFeatures: string;
    navHowItWorks: string;
    navResources: string;
    navLogin: string;
    navGetStarted: string;
    navDashboard: string;
    heroTagline: string;
    heroDesc: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    verifyNow: string;
    clear: string;
    tabTextUrl: string;
    tabImage: string;
    tabVideo: string;
    tabAudio: string;
    tabTelugu: string;
    textPlaceholder: string;
    urlPlaceholder: string;
    teluguPlaceholder: string;
    verdicts: {
      VERIFIED_TRUE: string;
      FALSE: string;
      MISLEADING: string;
      UNVERIFIED: string;
    };
    strengths: {
      STRONG: string;
      MODERATE: string;
      LIMITED: string;
      INSUFFICIENT: string;
    };
    trustHeadline: string;
    trustSub: string;
    footerNote: string;
  }
> = {
  en: {
    navHome: 'Home',
    navAbout: 'About',
    navFeatures: 'Features',
    navHowItWorks: 'How It Works',
    navResources: 'Resources',
    navLogin: 'Login',
    navGetStarted: 'Get Started',
    navDashboard: 'Dashboard',
    heroTagline: 'Think. Verify. Be Sure.',
    heroDesc:
      'An intelligent platform designed to investigate misinformation, verify news and uncover reliable evidence across text, images, videos and audio.',
    heroPrimaryCta: 'Verify Something',
    heroSecondaryCta: 'Explore Platform',
    verifyNow: 'Verify Now',
    clear: 'Clear',
    tabTextUrl: 'Text / URL',
    tabImage: 'Image',
    tabVideo: 'Video',
    tabAudio: 'Audio',
    tabTelugu: 'Telugu',
    textPlaceholder: 'Paste a news article, forwarded message, or factual claim to investigate…',
    urlPlaceholder: 'Optional: paste an article URL (https://...)',
    teluguPlaceholder: 'తెలుగులో వార్త, సందేశం లేదా క్లెయిమ్ ఇక్కడ పేస్ట్ చేయండి (Telugu or Telugu-English mixed)…',
    verdicts: {
      VERIFIED_TRUE: 'Verified True',
      FALSE: 'False',
      MISLEADING: 'Misleading',
      UNVERIFIED: 'Unverified',
    },
    strengths: {
      STRONG: 'Strong Evidence',
      MODERATE: 'Moderate Evidence',
      LIMITED: 'Limited Evidence',
      INSUFFICIENT: 'Insufficient Evidence',
    },
    trustHeadline: "Don't Just Believe. Verify.",
    trustSub:
      'TRUTHGUARD never relies on unsupported AI guesses. Every finding is grounded in retrieved evidence, traceable publication records, and transparent uncertainty.',
    footerNote: 'Independent, evidence-first news verification and misinformation intelligence.',
  },
  te: {
    navHome: 'హోమ్',
    navAbout: 'గురించి',
    navFeatures: 'ఫీచర్లు',
    navHowItWorks: 'ఎలా పనిచేస్తుంది',
    navResources: 'వనరులు',
    navLogin: 'లాగిన్',
    navGetStarted: 'ప్రారంభించండి',
    navDashboard: 'డాష్‌బోర్డ్',
    heroTagline: 'ఆలోచించండి. నిర్ధారించండి. నిశ్చింతగా ఉండండి.',
    heroDesc:
      'టెక్స్ట్, చిత్రాలు, వీడియోలు మరియు ఆడియో ద్వారా తప్పుడు సమాచారాన్ని పరిశోధించి, విశ్వసనీయమైన ఆధారాలతో వార్తలను నిర్ధారించే వేదిక.',
    heroPrimaryCta: 'వార్తను నిర్ధారించండి',
    heroSecondaryCta: 'ప్లాట్‌ఫాం చూడండి',
    verifyNow: 'ఇప్పుడే నిర్ధారించండి',
    clear: 'క్లియర్',
    tabTextUrl: 'టెక్స్ట్ / URL',
    tabImage: 'చిత్రం',
    tabVideo: 'వీడియో',
    tabAudio: 'ఆడియో',
    tabTelugu: 'తెలుగు',
    textPlaceholder: 'వార్తా కథనం, ఫార్వర్డ్ చేసిన సందేశం లేదా వాస్తవ క్లెయిమ్ ఇక్కడ పేస్ట్ చేయండి…',
    urlPlaceholder: 'ఐచ్ఛికం: ఆర్టికల్ URL పేస్ట్ చేయండి (https://...)',
    teluguPlaceholder: 'తెలుగు లేదా తెలుగు-ఇంగ్లీష్ మిక్స్డ్ వార్త లేదా క్లెయిమ్ ఇక్కడ రాయండి…',
    verdicts: {
      VERIFIED_TRUE: 'నిజమని నిర్ధారించబడింది',
      FALSE: 'అసత్యం',
      MISLEADING: 'తప్పుదారి పట్టించేది',
      UNVERIFIED: 'నిర్ధారించబడలేదు',
    },
    strengths: {
      STRONG: 'బలమైన ఆధారాలు',
      MODERATE: 'మధ్యస్థ ఆధారాలు',
      LIMITED: 'పరిమిత ఆధారాలు',
      INSUFFICIENT: 'తగినంత ఆధారాలు లేవు',
    },
    trustHeadline: 'నమ్మకండి. ముందుగా నిర్ధారించండి.',
    trustSub:
      'ప్రతి నిర్ధారణ వెనుక విశ్వసనీయ వనరులు, ప్రచురణ తేదీలు, స్పష్టమైన వివరణలు మరియు అనిశ్చితి సూచికలు ఉంటాయి.',
    footerNote: 'ఆధారాల ఆధారిత వార్తల నిర్ధారణ మరియు తప్పుడు సమాచార పరిశోధన వేదిక.',
  },
  hi: {
    navHome: 'होम',
    navAbout: 'परिचय',
    navFeatures: 'विशेषताएँ',
    navHowItWorks: 'कैसे काम करता है',
    navResources: 'संसाधन',
    navLogin: 'लॉगिन',
    navGetStarted: 'शुरू करें',
    navDashboard: 'डैशबोर्ड',
    heroTagline: 'सोचिए। जाँचिए। निश्चिंत रहिए।',
    heroDesc:
      'टेक्स्ट, इमेज, वीडियो और ऑडियो में भ्रामक जानकारी की जाँच करने और विश्वसनीय प्रमाण खोजने का आधुनिक मंच।',
    heroPrimaryCta: 'दावे की जाँच करें',
    heroSecondaryCta: 'प्लेटफ़ॉर्म देखें',
    verifyNow: 'अभी जाँचें',
    clear: 'साफ़ करें',
    tabTextUrl: 'टेक्स्ट / URL',
    tabImage: 'इमेज',
    tabVideo: 'वीडियो',
    tabAudio: 'ऑडियो',
    tabTelugu: 'तेलुगु',
    textPlaceholder: 'जाँच के लिए समाचार लेख, संदेश या तथ्यात्मक दावा यहाँ पेस्ट करें…',
    urlPlaceholder: 'वैकल्पिक: लेख का URL पेस्ट करें (https://...)',
    teluguPlaceholder: 'तेलुगु या तेलुगु-अंग्रेज़ी मिश्रित दावा यहाँ लिखें…',
    verdicts: {
      VERIFIED_TRUE: 'सत्य प्रमाणित',
      FALSE: 'असत्य',
      MISLEADING: 'भ्रामक',
      UNVERIFIED: 'अप्रमाणित',
    },
    strengths: {
      STRONG: 'मज़बूत प्रमाण',
      MODERATE: 'मध्यम प्रमाण',
      LIMITED: 'सीमित प्रमाण',
      INSUFFICIENT: 'अपर्याप्त प्रमाण',
    },
    trustHeadline: 'सिर्फ़ विश्वास न करें। प्रमाणित करें।',
    trustSub:
      'हर निष्कर्ष उपलब्ध साक्ष्यों, सत्यापित स्रोतों, प्रकाशन तिथियों और स्पष्ट व्याख्या पर आधारित होता है।',
    footerNote: 'साक्ष्य-आधारित समाचार सत्यापन और भ्रामक सूचना विश्लेषण मंच।',
  },
};
