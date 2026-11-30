/**
 * ONE FILE TO RE-SKIN THE PRODUCT.
 * Brand, palette, language, modules and role access all read from here.
 */
export type Language = 'en' | 'ar';
export type ModuleKey =
  | 'dashboard'
  | 'sell'
  | 'products'
  | 'inventory'
  | 'sales'
  | 'suppliers'
  | 'reports'
  | 'settings';

export const appConfig = {
  brand: {
    name: 'Sandooq',
    nameAr: 'صندوق',
    product: 'POS & Inventory',
    productAr: 'نقاط البيع والمخزون',
    tagline: 'Sell, count and restock from one screen',
    taglineAr: 'بيع وعدّ وشراء من شاشة واحدة',
    logoMark: import.meta.env.BASE_URL + 'logo-mark.svg',
    supportEmail: 'hello@sandooq.example',
  },

  theme: {
    light: {
      primary: '24 82% 40%',
      primaryForeground: '0 0% 100%',
      primarySoft: '30 92% 95%',
      accent: '32 88% 94%',
      accentForeground: '24 82% 32%',
      background: '36 24% 98%',
      ring: '24 82% 40%',
    },
    dark: {
      primary: '30 90% 62%',
      primaryForeground: '24 60% 8%',
      primarySoft: '26 40% 18%',
      accent: '28 32% 20%',
      accentForeground: '30 90% 82%',
      background: '26 14% 7%',
      ring: '30 90% 62%',
    },
    radius: '0.75rem',
  },

  locale: {
    default: 'en' as Language,
    supported: ['en', 'ar'] as Language[],
    rtl: ['ar'] as Language[],
    direction: { en: 'ltr', ar: 'rtl' } as Record<Language, 'ltr' | 'rtl'>,
  },

  currency: { code: 'EGP', symbol: 'EGP', locale: 'en-EG' },

  modules: {
    dashboard: true,
    sell: true,
    products: true,
    inventory: true,
    sales: true,
    suppliers: true,
    reports: true,
    settings: true,
  } as Record<ModuleKey, boolean>,

  roleModules: {
    admin: ['dashboard', 'sell', 'products', 'inventory', 'sales', 'suppliers', 'reports', 'settings'],
    manager: ['dashboard', 'sell', 'products', 'inventory', 'sales', 'suppliers', 'reports', 'settings'],
    cashier: ['sell', 'products', 'sales'],
  } as Record<string, ModuleKey[]>,

  sampleData: {
    enabled: true,
    text: 'Sample data: a demo store with fictional products and sales. Nothing here is connected to a real till or card terminal.',
    textAr: 'بيانات تجريبية: متجر وهمي بمنتجات ومبيعات خيالية. لا يوجد اتصال بأي كاشير أو ماكينة دفع حقيقية.',
  },
};

export type AppConfig = typeof appConfig;
