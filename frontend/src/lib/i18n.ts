import { SupportedLanguage } from '@/types';

interface CopyDictionary {
  dir: 'ltr' | 'rtl';
  slogan: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  searchButton: string;
  emergencyLabel: string;
  visitorGuideLabel: string;
  exploreAll: string;
}

export const COPY: Record<SupportedLanguage, CopyDictionary> = {
  en: {
    dir: 'ltr',
    slogan: 'One City. One Platform. Every Service.',
    heroTitle: 'Discover, book & access every service in Juba.',
    heroSubtitle:
      'Connecting residents, visitors, businesses, technicians, and civic institutions across Juba City, South Sudan.',
    searchPlaceholder: 'Search hospitals, airport taxis, hotels, plumbers, restaurants...',
    searchButton: 'Search Juba',
    emergencyLabel: 'Emergency Centre',
    visitorGuideLabel: 'Visitor Guide',
    exploreAll: 'Explore All Services',
  },
  ar: {
    dir: 'rtl',
    slogan: 'مدينة واحدة. منصة واحدة. كل الخدمات.',
    heroTitle: 'اكتشف واحجز جميع الخدمات في مدينة جوبا.',
    heroSubtitle:
      'نربط السكان والزوار والشركات ومقدمي الخدمات والمؤسسات العامة في جوبا، جنوب السودان.',
    searchPlaceholder: 'ابحث عن مستشفى، تاكسي المطار، فندق، سباك، مطعم...',
    searchButton: 'ابحث في جوبا',
    emergencyLabel: 'مركز الطوارئ',
    visitorGuideLabel: 'دليل الزائر',
    exploreAll: 'استكشف كل الخدمات',
  },
  juba_ar: {
    dir: 'ltr',
    slogan: 'Madina Wahed. Manassa Wahed. Kulu Khidma.',
    heroTitle: 'Ligo, ahgiz, wa istakhdim kulu khidma fi Juba.',
    heroSubtitle:
      'JubaConnect biwasil nas Juba, duyuf, dukanat, shogol yad, wa makatib hukuma fi makan wahed.',
    searchPlaceholder: 'Fattish mustashfa, taxi matar, fundug, sabaak, mataam...',
    searchButton: 'Fattish',
    emergencyLabel: 'Tawari (Emergency)',
    visitorGuideLabel: 'Dalil Duyuf',
    exploreAll: 'Shuf Kulu Khidma',
  },
};
