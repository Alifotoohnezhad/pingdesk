import type { Locale } from "@/types/domain";

export interface Dictionary {
  readonly brand: string;
  readonly nav: {
    readonly home: string;
    readonly features: string;
    readonly howItWorks: string;
    readonly installGuide: string;
    readonly getStartedSection: string;
    readonly login: string;
    readonly getStarted: string;
    readonly overview: string;
    readonly inbox: string;
    readonly studio: string;
    readonly team: string;
    readonly analytics: string;
    readonly diagnostics: string;
    readonly workspaces: string;
    readonly sites: string;
    readonly notifications: string;
    readonly billing: string;
    readonly settings: string;
    readonly profile: string;
    readonly security: string;
    readonly logout: string;
    readonly commandHint: string;
  };
  readonly landing: {
    readonly badge: string;
    readonly titleA: string;
    readonly titleAccent: string;
    readonly subtitle: string;
    readonly ctaPrimary: string;
    readonly ctaSecondary: string;
    readonly demoLabel: string;
    readonly sectionLabel: string;
    readonly featuresBadge: string;
    readonly featuresTitle: string;
    readonly featuresSubtitle: string;
    readonly stepsBadge: string;
    readonly stepsTitle: string;
    readonly stepsSubtitle: string;
    readonly ctaBadge: string;
    readonly ctaBannerTitle: string;
    readonly ctaBannerDesc: string;
    readonly footerDesc: string;
    readonly footerProduct: string;
    readonly footerAccount: string;
    readonly footerRights: string;
  };
  readonly auth: {
    readonly loginTitle: string;
    readonly loginSubtitle: string;
    readonly registerTitle: string;
    readonly registerSubtitle: string;
    readonly verifyTitle: string;
    readonly verifySubtitle: string;
    readonly forgotTitle: string;
    readonly forgotSubtitle: string;
    readonly resetTitle: string;
    readonly resetSubtitle: string;
    readonly fullName: string;
    readonly email: string;
    readonly password: string;
    readonly newPassword: string;
    readonly otpCode: string;
    readonly forgotLink: string;
    readonly signInBtn: string;
    readonly registerBtn: string;
    readonly verifyBtn: string;
    readonly resendBtn: string;
    readonly sendRecoveryBtn: string;
    readonly resetBtn: string;
    readonly noAccount: string;
    readonly hasAccount: string;
    readonly securityNote: string;
  };
  readonly common: {
    readonly save: string;
    readonly cancel: string;
    readonly publish: string;
    readonly create: string;
    readonly search: string;
    readonly loading: string;
    readonly copy: string;
    readonly copied: string;
    readonly darkMode: string;
    readonly lightMode: string;
    readonly language: string;
    readonly active: string;
    readonly inactive: string;
    readonly online: string;
    readonly offline: string;
    readonly retry: string;
    readonly back: string;
  };
}

export const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = {
  fa: {
    brand: "PingDesk",
    nav: {
      home: "معرفی",
      features: "امکانات",
      howItWorks: "نحوه عملکرد",
      installGuide: "راهنمای نصب",
      getStartedSection: "شروع کار",
      login: "ورود",
      getStarted: "شروع رایگان",
      overview: "نمای کلی",
      inbox: "صندوق گفتگو",
      studio: "استودیو ویجت",
      team: "تیم و دپارتمان‌ها",
      analytics: "آنالیتیکس و SLA",
      diagnostics: "عیب‌یابی نصب",
      workspaces: "فضاهای کاری",
      sites: "مدیریت سایت‌ها",
      notifications: "اعلان‌ها",
      billing: "اشتراک و مصرف",
      settings: "تنظیمات",
      profile: "پروفایل کاربری",
      security: "امنیت و نشست‌ها",
      logout: "خروج از حساب",
      commandHint: "جستجوی سریع (Ctrl+K)",
    },
    landing: {
      badge: "پلتفرم پشتیبانی زنده چندمستاجره با معماری Real-Time",
      titleA: "پشتیبانی آنلاین حرفه‌ای؛",
      titleAccent: "دقیقاً هم‌رنگ برند سایت شما",
      subtitle:
        "تنها با یک خط اسکریپت سبک زیر ۳ کیلوبایت، ویجت چت آنلاین ماژولار، مسیریابی هوشمند دپارتمان‌ها و صندوق گفتگوی لحظه‌ای را به وب‌سایت Next.js، React، WordPress یا HTML خود اضافه کنید.",
      ctaPrimary: "ساخت فضای کاری رایگان",
      ctaSecondary: "مشاهده راهنمای نصب",
      demoLabel: "پیش‌نمایش زنده ویجت پشتیبانی",
      sectionLabel: "بخش فعلی",
      featuresBadge: "۰۱ • امکانات کلیدی",
      featuresTitle: "همه‌چیز برای پشتیبانی سریع، منظم و امن",
      featuresSubtitle:
        "طراحی‌شده برای تیم‌های محصول و پشتیبانی که به سرعت پاسخ‌گویی، ایزوله‌سازی داده و کنترل دقیق ظاهر اهمیت می‌دهند.",
      stepsBadge: "۰۲ • نحوه عملکرد و نصب",
      stepsTitle: "نصب در کمتر از ۲ دقیقه",
      stepsSubtitle:
        "در سه مرحله ساده فضای کاری خود را بسازید، ظاهر ویجت را تنظیم کنید و با یک خط اسکریپت روی سایت منتشر کنید.",
      ctaBadge: "۰۳ • راه‌اندازی سریع",
      ctaBannerTitle: "آماده ارتقای تجربه پشتیبانی مشتریان خود هستید؟",
      ctaBannerDesc:
        "فضای کاری خود را بسازید، رنگ و ماژول‌های ویجت را دقیق تنظیم کنید و بلافاصله اولین گفتگو را پاسخ دهید.",
      footerDesc:
        "پلتفرم پشتیبانی زنده و ویجت چت قابل نصب برای وب‌سایت‌های مدرن با معماری Multi-Tenant و امنیت سازمانی.",
      footerProduct: "محصول و مستندات",
      footerAccount: "حساب کاربری",
      footerRights: "تمامی حقوق برای PingDesk محفوظ است.",
    },
    auth: {
      loginTitle: "ورود به حساب کاربری",
      loginSubtitle:
        "پس از تأیید ایمیل و رمز عبور، کد تأیید ۶ رقمی یک‌بارمصرف به ایمیل شما ارسال می‌شود.",
      registerTitle: "ایجاد حساب PingDesk",
      registerSubtitle:
        "در کمتر از یک دقیقه حساب خود را بسازید و اولین ویجت پشتیبانی را راه‌اندازی کنید.",
      verifyTitle: "تأیید کد ۶ رقمی ایمیل",
      verifySubtitle:
        "کد تأیید ارسال‌شده به ایمیل خود را وارد کنید. این کد تا ۵ دقیقه معتبر و یک‌بارمصرف است.",
      forgotTitle: "بازیابی رمز عبور",
      forgotSubtitle: "ایمیل حساب خود را وارد کنید تا کد بازیابی ۶ رقمی برای شما ارسال شود.",
      resetTitle: "تنظیم رمز عبور جدید",
      resetSubtitle:
        "کد ۶ رقمی دریافتی و رمز عبور جدید را وارد کنید. پس از تغییر، تمام نشست‌های قبلی لغو می‌شوند.",
      fullName: "نام و نام خانوادگی",
      email: "نشانی ایمیل",
      password: "رمز عبور",
      newPassword: "رمز عبور جدید",
      otpCode: "کد تأیید ۶ رقمی",
      forgotLink: "رمز عبور را فراموش کرده‌اید؟",
      signInBtn: "ادامه و دریافت کد ایمیل",
      registerBtn: "ثبت‌نام و ادامه",
      verifyBtn: "تأیید کد و ورود به پنل",
      resendBtn: "ارسال مجدد کد",
      sendRecoveryBtn: "ارسال کد بازیابی",
      resetBtn: "ذخیره رمز عبور جدید",
      noAccount: "حساب کاربری ندارید؟ ثبت‌نام کنید",
      hasAccount: "قبلاً ثبت‌نام کرده‌اید؟ وارد شوید",
      securityNote: "احراز هویت دو مرحله‌ای با ایمیل + توکن سرور-محور و رمزنگاری HMAC-SHA256",
    },
    common: {
      save: "ذخیره تغییرات",
      cancel: "انصراف",
      publish: "انتشار نسخه جدید",
      create: "ایجاد",
      search: "جستجو...",
      loading: "در حال بارگذاری...",
      copy: "کپی",
      copied: "کپی شد!",
      darkMode: "تم تیره",
      lightMode: "تم روشن",
      language: "زبان رابط کاربری",
      active: "فعال",
      inactive: "غیرفعال",
      online: "آنلاین",
      offline: "آفلاین",
      retry: "تلاش مجدد",
      back: "بازگشت",
    },
  },
  en: {
    brand: "PingDesk",
    nav: {
      home: "Overview",
      features: "Features",
      howItWorks: "How It Works",
      installGuide: "Installation",
      getStartedSection: "Launch",
      login: "Sign In",
      getStarted: "Get Started",
      overview: "Overview",
      inbox: "Live Inbox",
      studio: "Widget Studio",
      team: "Team & Departments",
      analytics: "Analytics & SLA",
      diagnostics: "Install Diagnostics",
      workspaces: "Workspaces",
      sites: "Sites",
      notifications: "Notifications",
      billing: "Plan & Usage",
      settings: "Settings",
      profile: "Profile",
      security: "Security & Sessions",
      logout: "Sign Out",
      commandHint: "Quick jump (Ctrl+K)",
    },
    landing: {
      badge: "Multi-Tenant Real-Time Support Workspace",
      titleA: "Live customer support,",
      titleAccent: "matched pixel-perfect to your brand",
      subtitle:
        "Add a sub-3KB isolated live chat widget, modular department routing, and a real-time support inbox to Next.js, React, WordPress, or plain HTML with a single script tag.",
      ctaPrimary: "Create Free Workspace",
      ctaSecondary: "View Install Guide",
      demoLabel: "Interactive Support Widget Preview",
      sectionLabel: "Current section",
      featuresBadge: "01 • Key Capabilities",
      featuresTitle: "Everything your support team needs — zero bloat",
      featuresSubtitle:
        "Engineered for high-velocity teams that demand strict tenant isolation, sub-second response times, and complete visual control.",
      stepsBadge: "02 • How It Works",
      stepsTitle: "Live on your site in under 2 minutes",
      stepsSubtitle:
        "Configure your workspace, fine-tune the widget appearance in Studio, and embed one async script tag.",
      ctaBadge: "03 • Quick Launch",
      ctaBannerTitle: "Ready to upgrade your customer conversations?",
      ctaBannerDesc:
        "Spin up your workspace, fine-tune your widget colors and modules, and answer your first live chat in minutes.",
      footerDesc:
        "Multi-tenant real-time live chat platform and embeddable support widget built for modern web products.",
      footerProduct: "Product & Docs",
      footerAccount: "Account",
      footerRights: "All rights reserved by PingDesk.",
    },
    auth: {
      loginTitle: "Sign in to PingDesk",
      loginSubtitle:
        "After verifying your password, we send a single-use 6-digit OTP to your email.",
      registerTitle: "Create your PingDesk account",
      registerSubtitle: "Launch your multi-tenant support workspace in less than a minute.",
      verifyTitle: "Verify 6-digit email code",
      verifySubtitle:
        "Enter the 6-digit code sent to your inbox. Valid for 5 minutes and single-use.",
      forgotTitle: "Recover your password",
      forgotSubtitle: "Enter your email address to receive a 6-digit recovery code.",
      resetTitle: "Set a new password",
      resetSubtitle:
        "Enter your 6-digit recovery code and new password. All existing sessions will be revoked.",
      fullName: "Full name",
      email: "Email address",
      password: "Password",
      newPassword: "New password",
      otpCode: "6-digit verification code",
      forgotLink: "Forgot your password?",
      signInBtn: "Continue & Send Email Code",
      registerBtn: "Create Account",
      verifyBtn: "Verify & Enter Workspace",
      resendBtn: "Resend code",
      sendRecoveryBtn: "Send Recovery Code",
      resetBtn: "Save New Password",
      noAccount: "New to PingDesk? Create an account",
      hasAccount: "Already have an account? Sign in",
      securityNote: "Two-step Email OTP verification backed by server-side HMAC-SHA256 challenges",
    },
    common: {
      save: "Save Changes",
      cancel: "Cancel",
      publish: "Publish Version",
      create: "Create",
      search: "Search...",
      loading: "Loading...",
      copy: "Copy",
      copied: "Copied!",
      darkMode: "Dark Mode",
      lightMode: "Light Mode",
      language: "Interface Language",
      active: "Active",
      inactive: "Inactive",
      online: "Online",
      offline: "Offline",
      retry: "Retry",
      back: "Back",
    },
  },
};
