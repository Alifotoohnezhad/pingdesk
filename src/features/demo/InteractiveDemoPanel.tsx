"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  Globe,
  History,
  Inbox,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Moon,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { HeaderAccountButton } from "@/components/layout/HeaderAccountButton";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { ColorPickerPro } from "@/components/ui/ColorPickerPro";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Avatar, Badge, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Switch, Textarea } from "@/components/ui/FormControls";
import { DemoAgentOverviewSection } from "@/features/demo/DemoAgentOverviewSection";
import { DemoAnalyticsSection } from "@/features/demo/DemoAnalyticsSection";
import { DemoMacrosView, type DemoMacroItem } from "@/features/demo/DemoMacrosView";
import { DemoProfileView } from "@/features/demo/DemoProfileView";
import { useDismissOnOutside } from "@/hooks/useClickOutside";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import type { WidgetConfigDto } from "@/lib/validation/schemas";
import type { ConversationPriority, ConversationStatus } from "@/types/domain";
import { DEFAULT_WIDGET_CONFIG } from "@/types/database";

type DemoTab =
  | "overview"
  | "inbox"
  | "macros"
  | "studio"
  | "team"
  | "sites"
  | "notifications"
  | "settings"
  | "profile";

type DemoRole = "OWNER" | "ADMIN" | "SUPERVISOR" | "AGENT" | "VIEWER";

interface DemoMessage {
  readonly id: string;
  readonly sender: "VISITOR" | "AGENT";
  readonly senderNameFa: string;
  readonly senderNameEn: string;
  readonly contentFa: string;
  readonly contentEn: string;
  readonly isInternalNote: boolean;
  readonly isSystemEvent?: boolean;
  readonly timeFa: string;
  readonly timeEn: string;
}

interface DemoConversation {
  readonly id: string;
  readonly visitorNameFa: string;
  readonly visitorNameEn: string;
  readonly visitorEmail: string;
  readonly departmentNameFa: string;
  readonly departmentNameEn: string;
  readonly departmentEmoji: string;
  readonly status: ConversationStatus;
  readonly priority: ConversationPriority;
  readonly assignedAgentId: string;
  readonly currentPage: string;
  readonly browser: string;
  readonly tags: readonly string[];
  readonly version: number;
  readonly messages: readonly DemoMessage[];
}

interface DemoDepartment {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly descFa: string;
  readonly descEn: string;
  readonly emoji: string;
  readonly color: string;
  readonly isDefault: boolean;
  readonly enabled: boolean;
  readonly specialistId: string;
}

interface DemoSite {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly siteKey: string;
  readonly status: "ACTIVE" | "PAUSED";
  readonly domains: readonly string[];
}

interface DemoNotification {
  readonly id: string;
  readonly titleFa: string;
  readonly titleEn: string;
  readonly bodyFa: string;
  readonly bodyEn: string;
  readonly targetTab: DemoTab;
  readonly read: boolean;
  readonly timeFa: string;
  readonly timeEn: string;
}

interface DemoWidgetVersion {
  readonly version: number;
  readonly publishedAtFa: string;
  readonly publishedAtEn: string;
  readonly config: WidgetConfigDto;
}

interface DemoInviteItem {
  readonly id: string;
  readonly email: string;
  readonly role: Exclude<DemoRole, "OWNER">;
  readonly inviteLink: string;
}

const DEMO_AGENTS: readonly {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly role: DemoRole;
  readonly email: string;
  readonly online: boolean;
}[] = [
  {
    id: "ag-1",
    nameFa: "آرش کاظمی (شما)",
    nameEn: "Arash Kazemi (You)",
    role: "OWNER",
    email: "arash@pingdesk.demo",
    online: true,
  },
  {
    id: "ag-2",
    nameFa: "نیلوفر احمدی",
    nameEn: "Niloofar Ahmadi",
    role: "ADMIN",
    email: "niloofar@pingdesk.demo",
    online: true,
  },
  {
    id: "ag-3",
    nameFa: "سهیل مرادی",
    nameEn: "Soheil Moradi",
    role: "SUPERVISOR",
    email: "soheil@pingdesk.demo",
    online: true,
  },
  {
    id: "ag-4",
    nameFa: "مریم حسینی",
    nameEn: "Maryam Hosseini",
    role: "AGENT",
    email: "maryam@pingdesk.demo",
    online: false,
  },
  {
    id: "ag-5",
    nameFa: "پویا نادری",
    nameEn: "Pouya Naderi",
    role: "VIEWER",
    email: "pouya@pingdesk.demo",
    online: false,
  },
];

const INITIAL_DEMO_MACROS: readonly DemoMacroItem[] = [
  {
    id: "mac-1",
    shortcut: "/welcome",
    titleFa: "خوش‌آمدگویی سریع",
    titleEn: "Quick Welcome",
    category: "greeting",
    bodyFa:
      "سلام وقت بخیر! ممنون که با پشتیبانی PingDesk تماس گرفتید. همین الان درخواست شما را بررسی می‌کنم.",
    bodyEn:
      "Hi there! Thanks for reaching out to PingDesk Support. I am looking into your request right now.",
    scope: "SHARED",
    ownerId: "ag-1",
    usageCount: 48,
  },
  {
    id: "mac-2",
    shortcut: "/install",
    titleFa: "راهنمای نصب اسکریپت",
    titleEn: "Script Install Guide",
    category: "technical",
    bodyFa:
      "کافی است تگ script اختصاصی سایت را از بخش «وب‌سایت‌ها و دامنه‌ها» کپی کرده و پیش از </body> قرار دهید.",
    bodyEn:
      "Copy your dedicated async script snippet from Sites & Domains and place it right before </body>.",
    scope: "SHARED",
    ownerId: "ag-1",
    usageCount: 31,
  },
  {
    id: "mac-3",
    shortcut: "/invoice",
    titleFa: "ارسال فاکتور رسمی",
    titleEn: "Send Official Invoice",
    category: "billing",
    bodyFa: "فاکتور رسمی شما صادر شد و نسخه PDF تا چند دقیقه دیگر به ایمیل ثبت‌شده ارسال می‌گردد.",
    bodyEn:
      "Your official invoice has been generated and the PDF will arrive in your inbox shortly.",
    scope: "SHARED",
    ownerId: "ag-1",
    usageCount: 19,
  },
  {
    id: "mac-4",
    shortcut: "/csp-check",
    titleFa: "بررسی دامنه مجاز CSP",
    titleEn: "Verify Allowed CSP Domain",
    category: "technical",
    bodyFa:
      "لطفاً آدرس دقیق دامنه‌ای که ویجت را روی آن قرار داده‌اید ارسال کنید تا در لیست مجاز CSP frame-ancestors بررسی و فعال کنم.",
    bodyEn:
      "Please share the exact hostname where you embedded the widget so I can verify your CSP frame-ancestors allow-list.",
    scope: "PERSONAL",
    ownerId: "ag-4",
    usageCount: 27,
  },
  {
    id: "mac-5",
    shortcut: "/followup",
    titleFa: "پیگیری رضایت پس از حل مشکل",
    titleEn: "Post-Resolution Follow-Up",
    category: "general",
    bodyFa:
      "خوشحال شدم که مشکل برطرف شد! اگر سوال یا نکته دیگری داشتید همین‌جا پیام بگذارید تا بلافاصله راهنمایی کنم.",
    bodyEn: "Glad we got that resolved! Feel free to reply here anytime if you need anything else.",
    scope: "PERSONAL",
    ownerId: "ag-4",
    usageCount: 14,
  },
];

const DEMO_AGENT_ID = "ag-4";

const INITIAL_CONVERSATIONS: readonly DemoConversation[] = [
  {
    id: "conv-1",
    visitorNameFa: "سارا محمدی",
    visitorNameEn: "Sara Mohammadi",
    visitorEmail: "sara.m@shop-example.com",
    departmentNameFa: "فروش و مشاوره خرید",
    departmentNameEn: "Sales & Pre-Purchase",
    departmentEmoji: "💼",
    status: "OPEN",
    priority: "HIGH",
    assignedAgentId: "ag-1",
    currentPage: "https://shop-example.com/checkout",
    browser: "Chrome 132 • Windows 11",
    tags: ["multi-site", "vip"],
    version: 3,
    messages: [
      {
        id: "m1",
        sender: "VISITOR",
        senderNameFa: "سارا محمدی",
        senderNameEn: "Sara Mohammadi",
        contentFa:
          "سلام! ما ۳ فروشگاه آنلاین مجزا داریم. آیا میشه برای هرکدوم رنگ ویجت، دپارتمان‌ها و دامنه‌های مجاز جداگانه داشت؟",
        contentEn:
          "Hi! We operate 3 separate storefronts. Can each site have its own widget colors, departments, and allowed CSP domains?",
        isInternalNote: false,
        timeFa: "۱۴:۰۵",
        timeEn: "14:05",
      },
      {
        id: "m2",
        sender: "AGENT",
        senderNameFa: "آرش کاظمی",
        senderNameEn: "Arash Kazemi",
        contentFa:
          "سلام سارا جان 👋 بله کاملاً! هر وب‌سایت کلید اختصاصی، استودیو رنگ، دپارتمان‌ها و ایزوله‌سازی کامل RLS خودش را دارد.",
        contentEn:
          "Hi Sara 👋 Absolutely! Each website has its own Site Key, Color Studio, departments, and full RLS isolation.",
        isInternalNote: false,
        timeFa: "۱۴:۰۶",
        timeEn: "14:06",
      },
      {
        id: "m3",
        sender: "AGENT",
        senderNameFa: "آرش کاظمی",
        senderNameEn: "Arash Kazemi",
        contentFa:
          "یادداشت داخلی تیمی: مشتری درخواست نصب روی ۳ دامنه دارد — این یادداشت هرگز برای مشتری نمایش داده نمی‌شود.",
        contentEn:
          "Private team note: Customer plans to roll out across 3 domains — internal notes are never exposed to the visitor widget.",
        isInternalNote: true,
        timeFa: "۱۴:۰۷",
        timeEn: "14:07",
      },
      {
        id: "m4",
        sender: "VISITOR",
        senderNameFa: "سارا محمدی",
        senderNameEn: "Sara Mohammadi",
        contentFa: "فوق‌العاده‌ست! اگر رنگ دکمه ویجت رو عوض کنیم، روی نسخه زنده سریع اعمال میشه؟",
        contentEn:
          "Awesome! If we customize the widget color in Studio, does it publish live right away?",
        isInternalNote: false,
        timeFa: "۱۴:۰۹",
        timeEn: "14:09",
      },
    ],
  },
  {
    id: "conv-2",
    visitorNameFa: "امیرحسین رضایی",
    visitorNameEn: "Amirhossein Rezaei",
    visitorEmail: "amir.dev@acme-tech.io",
    departmentNameFa: "پشتیبانی فنی و باگ",
    departmentNameEn: "Technical Support & Bugs",
    departmentEmoji: "🛠️",
    status: "OPEN",
    priority: "HIGH",
    assignedAgentId: "ag-4",
    currentPage: "https://acme-tech.io/docs/nextjs",
    browser: "Firefox 134 • macOS",
    tags: ["nextjs", "csp"],
    version: 3,
    messages: [
      {
        id: "m5",
        sender: "VISITOR",
        senderNameFa: "امیرحسین رضایی",
        senderNameEn: "Amirhossein Rezaei",
        contentFa:
          "سلام، اسکریپت widget.js رو در Next.js 16 اضافه کردم؛ چطور زیر‌دامنه app.acme-tech.io رو هم مجاز کنم؟",
        contentEn:
          "Hey! I added widget.js to Next.js 16. How do I authorize the subdomain app.acme-tech.io in CSP?",
        isInternalNote: false,
        timeFa: "۱۳:۴۰",
        timeEn: "13:40",
      },
      {
        id: "m5b",
        sender: "AGENT",
        senderNameFa: "مریم حسینی",
        senderNameEn: "Maryam Hosseini",
        contentFa:
          "یادداشت داخلی تیمی: دامنه اصلی ثبت شده ولی تیک زیردامنه‌ها (*.acme-tech.io) هنوز فعال نیست.",
        contentEn:
          "Private team note: Root domain is registered, but wildcard subdomains (*.acme-tech.io) are still disabled.",
        isInternalNote: true,
        timeFa: "۱۳:۴۱",
        timeEn: "13:41",
      },
      {
        id: "m6",
        sender: "AGENT",
        senderNameFa: "مریم حسینی",
        senderNameEn: "Maryam Hosseini",
        contentFa:
          "کافی است مالک سایت در بخش «وب‌سایت‌ها و دامنه‌ها» تیک زیردامنه‌ها (*.acme-tech.io) را فعال کند تا هدر frame-ancestors فوراً به‌روزرسانی شود.",
        contentEn:
          "Ask the site owner to enable wildcard subdomains (*.acme-tech.io) under Sites & Domains so the dynamic frame-ancestors header updates immediately.",
        isInternalNote: false,
        timeFa: "۱۳:۴۲",
        timeEn: "13:42",
      },
    ],
  },
  {
    id: "conv-4",
    visitorNameFa: "کیانوش رحیمی",
    visitorNameEn: "Kianoush Rahimi",
    visitorEmail: "kianoush@store-plus.ir",
    departmentNameFa: "پشتیبانی فنی و باگ",
    departmentNameEn: "Technical Support & Bugs",
    departmentEmoji: "🛠️",
    status: "PENDING",
    priority: "NORMAL",
    assignedAgentId: "ag-4",
    currentPage: "https://store-plus.ir/checkout",
    browser: "Chrome 132 • Windows 11",
    tags: ["wordpress", "launcher"],
    version: 2,
    messages: [
      {
        id: "m9",
        sender: "VISITOR",
        senderNameFa: "کیانوش رحیمی",
        senderNameEn: "Kianoush Rahimi",
        contentFa: "سلام، چطور می‌تونم با دکمه منوی سایتم مستقیم پنجره چت رو باز کنم؟",
        contentEn: "Hi, how can I programmatically open the chat widget from our header button?",
        isInternalNote: false,
        timeFa: "۱۳:۱۵",
        timeEn: "13:15",
      },
      {
        id: "m10",
        sender: "AGENT",
        senderNameFa: "مریم حسینی",
        senderNameEn: "Maryam Hosseini",
        contentFa:
          "سلام کیانوش جان 👋 کافی است روی کلیک دکمه، دستور window.PingDesk.open() را صدا بزنید.",
        contentEn:
          "Hi Kianoush 👋 Simply call window.PingDesk.open() inside your button click handler.",
        isInternalNote: false,
        timeFa: "۱۳:۱۶",
        timeEn: "13:16",
      },
    ],
  },
  {
    id: "conv-3",
    visitorNameFa: "نگین کریمی",
    visitorNameEn: "Negin Karimi",
    visitorEmail: "negin.k@studio-art.ir",
    departmentNameFa: "امور مالی و فاکتور",
    departmentNameEn: "Billing & Invoices",
    departmentEmoji: "💳",
    status: "RESOLVED",
    priority: "LOW",
    assignedAgentId: "ag-3",
    currentPage: "https://studio-art.ir/billing",
    browser: "Safari 18 • iOS",
    tags: ["invoice"],
    version: 4,
    messages: [
      {
        id: "m7",
        sender: "VISITOR",
        senderNameFa: "نگین کریمی",
        senderNameEn: "Negin Karimi",
        contentFa: "ممنون از ارسال سریع فاکتور رسمی، همه‌چیز کامل و بدون مشکل بود!",
        contentEn: "Thanks for sending the official invoice so quickly — everything looks great!",
        isInternalNote: false,
        timeFa: "۱۲:۲۰",
        timeEn: "12:20",
      },
      {
        id: "m8",
        sender: "AGENT",
        senderNameFa: "سهیل مرادی",
        senderNameEn: "Soheil Moradi",
        contentFa: "خواهش می‌کنم نگین جان، هر زمان سوال دیگری داشتید در خدمتیم.",
        contentEn: "Happy to help, Negin! Reach out anytime if you need anything else.",
        isInternalNote: false,
        timeFa: "۱۲:۲۲",
        timeEn: "12:22",
      },
    ],
  },
];

const INITIAL_DEPARTMENTS: readonly DemoDepartment[] = [
  {
    id: "d-sales",
    nameFa: "فروش و مشاوره خرید",
    nameEn: "Sales & Pre-Purchase",
    descFa: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    descEn: "Guidance on plans, discounts, and pre-purchase questions",
    emoji: "💼",
    color: "#6366F1",
    isDefault: true,
    enabled: true,
    specialistId: "ag-1",
  },
  {
    id: "d-tech",
    nameFa: "پشتیبانی فنی و باگ",
    nameEn: "Technical Support & Bugs",
    descFa: "نصب اسکریپت، تنظیم دامنه CSP و رفع خطاهای فنی",
    descEn: "Script installation, CSP allow-listing, and troubleshooting",
    emoji: "🛠️",
    color: "#22D3EE",
    isDefault: true,
    enabled: true,
    specialistId: "ag-2",
  },
  {
    id: "d-billing",
    nameFa: "امور مالی و فاکتور",
    nameEn: "Billing & Invoices",
    descFa: "پیگیری پرداخت‌ها، صدور فاکتور و امور مالی",
    descEn: "Payments, refunds, and official invoicing",
    emoji: "💳",
    color: "#10B981",
    isDefault: true,
    enabled: true,
    specialistId: "ag-3",
  },
  {
    id: "d-onboarding",
    nameFa: "آموزش و راه‌اندازی",
    nameEn: "Onboarding & Training",
    descFa: "جلسات معرفی امکانات و راهنمایی تیم پشتیبانی",
    descEn: "Walkthroughs and onboarding for new support teams",
    emoji: "🎓",
    color: "#F59E0B",
    isDefault: true,
    enabled: false,
    specialistId: "ag-4",
  },
];

const INITIAL_SITES: readonly DemoSite[] = [
  {
    id: "site-1",
    nameFa: "فروشگاه اصلی PingDesk",
    nameEn: "PingDesk Flagship Store",
    siteKey: "pk_live_demo_site_01",
    status: "ACTIVE",
    domains: ["shop-example.com", "app.shop-example.com"],
  },
  {
    id: "site-2",
    nameFa: "پورتال مستندات Acme",
    nameEn: "Acme Docs Portal",
    siteKey: "pk_live_demo_docs_02",
    status: "ACTIVE",
    domains: ["docs.acme-tech.io"],
  },
];

const INITIAL_NOTIFICATIONS: readonly DemoNotification[] = [
  {
    id: "n-1",
    titleFa: "گفتگوی جدید با اولویت بالا در بخش فروش",
    titleEn: "New high-priority conversation in Sales",
    bodyFa: "سارا محمدی درباره راه‌اندازی هم‌زمان ۳ فروشگاه پیام ارسال کرده است.",
    bodyEn: "Sara Mohammadi asked about managing 3 storefronts simultaneously.",
    targetTab: "inbox",
    read: false,
    timeFa: "۵ دقیقه پیش",
    timeEn: "5m ago",
  },
  {
    id: "n-2",
    titleFa: "نسخه v1 ویجت چت با موفقیت منتشر شد",
    titleEn: "Widget configuration v1 published",
    bodyFa: "پیکربندی رنگ و ماژول‌های ویجت برای PingDesk Flagship Store فعال شد.",
    bodyEn: "Color and module configuration is now live for PingDesk Flagship Store.",
    targetTab: "studio",
    read: false,
    timeFa: "۲۴ دقیقه پیش",
    timeEn: "24m ago",
  },
  {
    id: "n-3",
    titleFa: "امتیاز رضایت ۵ از ۵ ثبت شد",
    titleEn: "New 5/5 CSAT rating received",
    bodyFa: "نگین کریمی به گفتگوی امور مالی امتیاز کامل داد.",
    bodyEn: "Negin Karimi rated her Billing conversation 5 out of 5.",
    targetTab: "overview",
    read: true,
    timeFa: "۱ ساعت پیش",
    timeEn: "1h ago",
  },
];

function getRoleLabel(role: DemoRole, isFa: boolean): string {
  const map: Record<DemoRole, [string, string]> = {
    OWNER: ["مالک (OWNER)", "OWNER"],
    ADMIN: ["مدیر (ADMIN)", "ADMIN"],
    SUPERVISOR: ["سرپرست (SUPERVISOR)", "SUPERVISOR"],
    AGENT: ["پشتیبان (AGENT)", "AGENT"],
    VIEWER: ["مشاهده‌گر (VIEWER)", "VIEWER"],
  };
  return isFa ? map[role][0] : map[role][1];
}

function getStatusLabel(status: ConversationStatus, isFa: boolean): string {
  const map: Record<ConversationStatus, [string, string]> = {
    OPEN: ["باز", "Open"],
    PENDING: ["در انتظار", "Pending"],
    RESOLVED: ["حل‌شده", "Resolved"],
    ARCHIVED: ["آرشیو", "Archived"],
  };
  return isFa ? map[status][0] : map[status][1];
}

function getPriorityLabel(priority: ConversationPriority, isFa: boolean): string {
  const map: Record<ConversationPriority, [string, string]> = {
    LOW: ["کم", "Low"],
    NORMAL: ["معمولی", "Normal"],
    HIGH: ["بالا", "High"],
    URGENT: ["فوری", "Urgent"],
  };
  return isFa ? map[priority][0] : map[priority][1];
}

/**
 * 100% Isolated Client-Side Interactive Live Demo Panel.
 * Zero database calls, zero Supabase Auth sessions/tokens, zero mutations to real tenant data.
 */
export function InteractiveDemoPanel() {
  const router = useRouter();
  const { locale, theme, toggleLocale, toggleTheme, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [demoRoleView, setDemoRoleView] = useState<"OWNER" | "AGENT">("OWNER");
  const [agentAvailability, setAgentAvailability] = useState<"online" | "busy" | "away">("online");
  const [activeTab, setActiveTab] = useState<DemoTab>("overview");
  const [conversations, setConversations] =
    useState<readonly DemoConversation[]>(INITIAL_CONVERSATIONS);
  const [selectedConvId, setSelectedConvId] = useState<string>("conv-1");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ConversationStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerText, setComposerText] = useState("");
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [macros, setMacros] = useState<readonly DemoMacroItem[]>(INITIAL_DEMO_MACROS);

  // Studio state (local sandbox only)
  const [widgetConfig, setWidgetConfig] = useState<WidgetConfigDto>(DEFAULT_WIDGET_CONFIG);
  const [widgetHeaderEdited, setWidgetHeaderEdited] = useState(false);
  const [widgetWelcomeEdited, setWidgetWelcomeEdited] = useState(false);
  const [widgetVersions, setWidgetVersions] = useState<readonly DemoWidgetVersion[]>([
    {
      version: 1,
      publishedAtFa: "امروز، ۱۴:۰۰",
      publishedAtEn: "Today, 14:00",
      config: DEFAULT_WIDGET_CONFIG,
    },
  ]);
  const [studioPreviewOpen, setStudioPreviewOpen] = useState(true);

  // Team & Departments state + validation & shake feedback
  const [departments, setDepartments] = useState<readonly DemoDepartment[]>(INITIAL_DEPARTMENTS);
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [deptError, setDeptError] = useState<string | null>(null);
  const [deptShakeKey, setDeptShakeKey] = useState(0);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<DemoRole, "OWNER">>("AGENT");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteShakeKey, setInviteShakeKey] = useState(0);
  const [pendingInvites, setPendingInvites] = useState<readonly DemoInviteItem[]>([]);

  // Sites & Domains state + validation & shake feedback
  const [sites, setSites] = useState<readonly DemoSite[]>(INITIAL_SITES);
  const [newSiteName, setNewSiteName] = useState("");
  const [siteError, setSiteError] = useState<string | null>(null);
  const [siteShakeKey, setSiteShakeKey] = useState(0);
  const [newDomainBySite, setNewDomainBySite] = useState<Readonly<Record<string, string>>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Notifications & Settings state
  const [notifications, setNotifications] =
    useState<readonly DemoNotification[]>(INITIAL_NOTIFICATIONS);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    "appearance" | "notifications" | "workflow"
  >("appearance");
  const [demoProfileName, setDemoProfileName] = useState("آرش کاظمی");
  const [demoProfileNameEdited, setDemoProfileNameEdited] = useState(false);
  const [demoProfileJobTitle, setDemoProfileJobTitle] = useState("");
  const [demoProfileBio, setDemoProfileBio] = useState("");
  const [demoAvatarDataUrl, setDemoAvatarDataUrl] = useState<string | null>(null);
  const [inAppPref, setInAppPref] = useState(true);
  const [emailPref, setEmailPref] = useState(true);
  const [slaAlertPref, setSlaAlertPref] = useState(true);
  const [mentionPref, setMentionPref] = useState(true);
  const [soundAlertPref, setSoundAlertPref] = useState(true);
  const [sendOnEnter, setSendOnEnter] = useState(true);
  const [slashMacrosEnabled, setSlashMacrosEnabled] = useState(true);
  const [typingIndicatorPref, setTypingIndicatorPref] = useState(true);
  const [autoAdvanceResolvedPref, setAutoAdvanceResolvedPref] = useState(false);
  const notifPopoverRef = useRef<HTMLDivElement>(null);
  const slashPopupRef = useRef<HTMLDivElement>(null);
  const slashTriggerRef = useRef<HTMLButtonElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const transferPopoverRef = useRef<HTMLDivElement>(null);
  const [transferPopoverOpen, setTransferPopoverOpen] = useState(false);
  const [transferTargetDeptId, setTransferTargetDeptId] = useState("dept-billing");
  const [transferHandoffNote, setTransferHandoffNote] = useState("");

  const replyTimerRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  useDismissOnOutside(notifPopoverRef, notifPopoverOpen, () => setNotifPopoverOpen(false));
  useDismissOnOutside(transferPopoverRef, transferPopoverOpen, () => setTransferPopoverOpen(false));

  const displayedHeaderTitle = widgetHeaderEdited
    ? widgetConfig.headerTitle
    : t("پشتیبانی زنده PingDesk", "PingDesk Live Support");
  const displayedWelcomeMessage = widgetWelcomeEdited
    ? widgetConfig.welcomeMessage
    : t(
        "سلام 👋 هر سوالی درباره سفارش، فاکتور یا پشتیبانی فنی دارید همین‌جا بپرسید تا فوراً به کارشناس متصل شوید.",
        "Hi 👋 Ask anything about orders, billing, or technical support and connect instantly with a specialist.",
      );

  const isAgentView = demoRoleView === "AGENT";

  const scopedConversations = useMemo(
    () =>
      isAgentView
        ? conversations.filter((c) => c.assignedAgentId === DEMO_AGENT_ID)
        : conversations,
    [conversations, isAgentView],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedConversations.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.visitorNameFa.toLowerCase().includes(q) ||
        c.visitorNameEn.toLowerCase().includes(q) ||
        c.visitorEmail.toLowerCase().includes(q) ||
        c.messages.some(
          (m) => m.contentFa.toLowerCase().includes(q) || m.contentEn.toLowerCase().includes(q),
        )
      );
    });
  }, [scopedConversations, statusFilter, searchQuery]);

  const activeConv =
    scopedConversations.find((c) => c.id === selectedConvId) ?? filteredConversations[0] ?? null;

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeConv?.id, activeConv?.messages.length]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const openCount = scopedConversations.filter((c) => c.status === "OPEN").length;
  const pendingCount = scopedConversations.filter((c) => c.status === "PENDING").length;
  const resolvedCount = scopedConversations.filter((c) => c.status === "RESOLVED").length;
  const hiddenByRlsCount = Math.max(0, conversations.length - scopedConversations.length);
  const displayedProfileName = demoProfileNameEdited
    ? demoProfileName
    : isAgentView
      ? isFa
        ? "مریم حسینی"
        : "Maryam Hosseini"
      : isFa
        ? "آرش کاظمی"
        : "Arash Kazemi";
  const fmtNum = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));

  const handleSwitchDemoRole = (nextRole: "OWNER" | "AGENT") => {
    setDemoRoleView(nextRole);
    if (nextRole === "AGENT") {
      if (
        !["overview", "inbox", "macros", "settings", "notifications", "profile"].includes(activeTab)
      ) {
        setActiveTab("overview");
      }
      setSelectedConvId("conv-2");
    } else {
      setSelectedConvId("conv-1");
    }
  };

  const handleResetDemo = () => {
    setConversations(INITIAL_CONVERSATIONS);
    setSelectedConvId("conv-1");
    setWidgetConfig(DEFAULT_WIDGET_CONFIG);
    setWidgetHeaderEdited(false);
    setWidgetWelcomeEdited(false);
    setWidgetVersions([
      {
        version: 1,
        publishedAtFa: "امروز، ۱۴:۰۰",
        publishedAtEn: "Today, 14:00",
        config: DEFAULT_WIDGET_CONFIG,
      },
    ]);
    setDepartments(INITIAL_DEPARTMENTS);
    setSites(INITIAL_SITES);
    setMacros(INITIAL_DEMO_MACROS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setPendingInvites([]);
    setDeptError(null);
    setInviteError(null);
    setSiteError(null);
    pushToast({
      title: t("محیط دمو به حالت اولیه بازنشانی شد", "Demo sandbox reset to defaults"),
      variant: "info",
    });
  };

  const handleSendInboxMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = composerText.trim();
    if (!trimmed || !activeConv) return;

    const targetConvId = activeConv.id;
    const sendingInternal = isInternalNote;

    const newMsg: DemoMessage = {
      id: `msg-${Date.now()}`,
      sender: "AGENT",
      senderNameFa: "آرش کاظمی",
      senderNameEn: "Arash Kazemi",
      contentFa: trimmed,
      contentEn: trimmed,
      isInternalNote: sendingInternal,
      timeFa: "الآن",
      timeEn: "Now",
    };

    setConversations((prev) =>
      prev.map((c) => (c.id === targetConvId ? { ...c, messages: [...c.messages, newMsg] } : c)),
    );
    setComposerText("");

    if (!sendingInternal) {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = window.setTimeout(() => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  messages: [
                    ...c.messages,
                    {
                      id: `vis-${Date.now()}`,
                      sender: "VISITOR",
                      senderNameFa: c.visitorNameFa,
                      senderNameEn: c.visitorNameEn,
                      contentFa: "ممنون بابت پاسخ سریع شما! همه‌چیز کاملاً شفاف شد.",
                      contentEn: "Thanks for the quick reply! That answers everything clearly.",
                      isInternalNote: false,
                      timeFa: "الآن",
                      timeEn: "Now",
                    },
                  ],
                }
              : c,
          ),
        );
      }, 750);
    }
  };

  const handleTransferDemoDepartment = () => {
    if (!activeConv) return;
    const targetDept = departments.find((d) => d.id === transferTargetDeptId);
    if (!targetDept) return;

    const deptAgentMap: Record<string, { id: string; fa: string; en: string }> = {
      "dept-sales": { id: "ag-1", fa: "آرش کاظمی", en: "Arash Kazemi" },
      "dept-tech": { id: "ag-4", fa: "مریم حسینی", en: "Maryam Hosseini" },
      "dept-billing": { id: "ag-2", fa: "سارا رضایی", en: "Sara Rezaei" },
      "dept-general": { id: "ag-3", fa: "نیما فرهادی", en: "Nima Farhadi" },
    };
    const nextAgent = deptAgentMap[targetDept.id] ?? {
      id: activeConv.assignedAgentId,
      fa: "سارا رضایی",
      en: "Sara Rezaei",
    };

    const newMessages: DemoMessage[] = [];
    const trimmedNote = transferHandoffNote.trim();
    if (trimmedNote.length > 0) {
      newMessages.push({
        id: `m-note-${Date.now()}`,
        sender: "AGENT",
        senderNameFa: displayedProfileName,
        senderNameEn: displayedProfileName,
        contentFa: trimmedNote,
        contentEn: trimmedNote,
        isInternalNote: true,
        timeFa: "الان",
        timeEn: "Just now",
      });
    }
    newMessages.push({
      id: `m-sys-${Date.now() + 1}`,
      sender: "AGENT",
      senderNameFa: displayedProfileName,
      senderNameEn: displayedProfileName,
      contentFa: `⇄ گفتگو توسط ${displayedProfileName} به بخش «${targetDept.emoji} ${targetDept.nameFa}» (${nextAgent.fa}) ارجاع شد`,
      contentEn: `⇄ Transferred by ${displayedProfileName} to "${targetDept.emoji} ${targetDept.nameEn}" (${nextAgent.en})`,
      isInternalNote: false,
      isSystemEvent: true,
      timeFa: "الان",
      timeEn: "Just now",
    });

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConv.id
          ? {
              ...c,
              departmentNameFa: targetDept.nameFa,
              departmentNameEn: targetDept.nameEn,
              departmentEmoji: targetDept.emoji,
              assignedAgentId: isAgentView ? c.assignedAgentId : nextAgent.id,
              version: c.version + 1,
              messages: [...c.messages, ...newMessages],
            }
          : c,
      ),
    );
    setNotifications((prev) => [
      {
        id: `n-tr-${Date.now()}`,
        titleFa: `ارجاع گفتگو به ${targetDept.emoji} ${targetDept.nameFa}`,
        titleEn: `Chat transferred to ${targetDept.emoji} ${targetDept.nameEn}`,
        bodyFa: `${activeConv.visitorNameFa} با یادداشت داخلی به بخش ${targetDept.nameFa} منتقل شد.`,
        bodyEn: `${activeConv.visitorNameEn} transferred to ${targetDept.nameEn} with handoff context.`,
        timeFa: "الان",
        timeEn: "Just now",
        read: false,
        targetTab: "inbox",
      },
      ...prev,
    ]);
    setTransferPopoverOpen(false);
    setTransferHandoffNote("");
    pushToast({
      title: t(
        `گفتگو به بخش «${targetDept.emoji} ${targetDept.nameFa}» ارجاع شد`,
        `Transferred to "${targetDept.emoji} ${targetDept.nameEn}"`,
      ),
      variant: "success",
    });
  };

  const updateConversationField = (
    convId: string,
    patch: Partial<Pick<DemoConversation, "status" | "priority" | "assignedAgentId">>,
  ) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, ...patch, version: c.version + 1 } : c)),
    );
    pushToast({
      title: t(
        "وضعیت گفتگو به‌روزرسانی شد (نسخه جدید ثبت شد)",
        "Conversation updated (version incremented)",
      ),
      variant: "success",
    });
  };

  const handlePublishStudio = () => {
    const nextVersion = (widgetVersions[0]?.version ?? 0) + 1;
    const snapshot: WidgetConfigDto = {
      ...widgetConfig,
      headerTitle: displayedHeaderTitle,
      welcomeMessage: displayedWelcomeMessage,
    };
    setWidgetVersions((prev) => [
      {
        version: nextVersion,
        publishedAtFa: "الآن",
        publishedAtEn: "Just now",
        config: snapshot,
      },
      ...prev,
    ]);
    pushToast({
      title: t(
        `نسخه v${nextVersion} ویجت در پیش‌نمایش دمو منتشر شد`,
        `Widget v${nextVersion} published in demo sandbox`,
      ),
      variant: "success",
    });
  };

  const handleRollbackStudio = (ver: DemoWidgetVersion) => {
    setWidgetConfig({ ...ver.config });
    const nextVersion = (widgetVersions[0]?.version ?? 0) + 1;
    setWidgetVersions((prev) => [
      {
        version: nextVersion,
        publishedAtFa: `بازگردانی از v${ver.version}`,
        publishedAtEn: `Restored from v${ver.version}`,
        config: { ...ver.config },
      },
      ...prev,
    ]);
    pushToast({
      title: t(`تنظیمات به نسخه v${ver.version} بازگردانی شد`, `Rolled back to v${ver.version}`),
      variant: "info",
    });
  };

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDeptName.trim();
    if (trimmed.length < 2) {
      const msg = t(
        "لطفاً نام دپارتمان را وارد کنید (حداقل ۲ کاراکتر).",
        "Please enter a department name (at least 2 characters).",
      );
      setDeptError(msg);
      setDeptShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    setDeptError(null);
    setDepartments((prev) => [
      ...prev,
      {
        id: `d-custom-${Date.now()}`,
        nameFa: trimmed,
        nameEn: trimmed,
        descFa: newDeptDesc.trim() || "دپارتمان اختصاصی",
        descEn: newDeptDesc.trim() || "Custom department",
        emoji: "🚀",
        color: "#8B5CF6",
        isDefault: false,
        enabled: true,
        specialistId: "ag-1",
      },
    ]);
    setNewDeptName("");
    setNewDeptDesc("");
    pushToast({
      title: t("دپارتمان سفارشی جدید اضافه شد", "Custom department added"),
      variant: "success",
    });
  };

  const handleInviteMember = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteEmail.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleaned) {
      const msg = t(
        "لطفاً آدرس ایمیل همکار را پیش از ایجاد دعوت‌نامه وارد کنید.",
        "Please enter a teammate's email address before creating an invitation.",
      );
      setInviteError(msg);
      setInviteShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    if (!emailPattern.test(cleaned)) {
      const msg = t(
        "فرمت آدرس ایمیل معتبر نیست (مثال: agent@company.com).",
        "Invalid email format (e.g. agent@company.com).",
      );
      setInviteError(msg);
      setInviteShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    setInviteError(null);
    const tokenSuffix = Math.random().toString(36).slice(2, 12);
    const inviteLink = `/invitations/demo_${tokenSuffix}`;
    setPendingInvites((prev) => [
      { id: `inv-${Date.now()}`, email: cleaned, role: inviteRole, inviteLink },
      ...prev,
    ]);
    setInviteEmail("");
    pushToast({
      title: t("لینک دعوت یک‌بارمصرف در محیط دمو ساخته شد", "Demo single-use invite link created"),
      description: t(
        "در حالت دمو ایمیل واقعی ارسال نمی‌شود؛ لینک دعوت را از فهرست زیر کپی کنید.",
        "Demo mode does not dispatch real emails; copy the generated invite link below.",
      ),
      variant: "success",
    });
  };

  const handleCreateSite = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSiteName.trim();
    if (trimmed.length < 2) {
      const msg = t("لطفاً نام وب‌سایت جدید را وارد کنید.", "Please enter a name for the new site.");
      setSiteError(msg);
      setSiteShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    setSiteError(null);
    const randSuffix = Math.random().toString(36).slice(2, 10);
    setSites((prev) => [
      ...prev,
      {
        id: `site-${Date.now()}`,
        nameFa: trimmed,
        nameEn: trimmed,
        siteKey: `pk_live_demo_${randSuffix}`,
        status: "ACTIVE",
        domains: ["example.com"],
      },
    ]);
    setNewSiteName("");
    pushToast({
      title: t("وب‌سایت جدید در دمو اضافه شد", "New demo site created"),
      variant: "success",
    });
  };

  const handleAddDomain = (siteId: string) => {
    const raw =
      (newDomainBySite[siteId] ?? "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .split("/")[0] ?? "";
    if (!raw || raw.length < 3 || !raw.includes(".")) {
      pushToast({
        title: t(
          "لطفاً یک دامنه معتبر وارد کنید (مثلاً app.example.com)",
          "Please enter a valid domain (e.g. app.example.com)",
        ),
        variant: "danger",
      });
      return;
    }
    setSites((prev) =>
      prev.map((s) =>
        s.id === siteId && !s.domains.includes(raw) ? { ...s, domains: [...s.domains, raw] } : s,
      ),
    );
    setNewDomainBySite((prev) => ({ ...prev, [siteId]: "" }));
    pushToast({
      title: t("دامنه مجاز به سیاست CSP اضافه شد", "Domain added to CSP allow-list"),
      variant: "success",
    });
  };

  const handleCopyText = async (
    textToCopy: string,
    key: string,
    successFa: string,
    successEn: string,
  ) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedKey(key);
      pushToast({ title: t(successFa, successEn), variant: "success" });
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      pushToast({
        title: t("امکان کپی خودکار توسط مرورگر وجود ندارد", "Clipboard access unavailable"),
        variant: "warning",
      });
    }
  };

  const navItems: readonly {
    readonly id: DemoTab;
    readonly label: string;
    readonly icon: typeof LayoutDashboard;
    readonly badge?: number;
  }[] = isAgentView
    ? [
        {
          id: "overview",
          label: t("نمای کلی و آمار من", "My Overview & Stats"),
          icon: LayoutDashboard,
        },
        {
          id: "inbox",
          label: t("صندوق گفتگوی من", "My Assigned Inbox"),
          icon: Inbox,
          badge: openCount + pendingCount,
        },
        { id: "settings", label: t("تنظیمات شخصی", "Personal Settings"), icon: Settings },
      ]
    : [
        {
          id: "overview",
          label: t("نمای کلی و آمار", "Overview & Analytics"),
          icon: LayoutDashboard,
        },
        { id: "inbox", label: t("صندوق گفتگوی زنده", "Live Inbox"), icon: Inbox, badge: openCount },
        { id: "studio", label: t("استودیو ویجت", "Widget Studio"), icon: Palette },
        { id: "team", label: t("تیم و دپارتمان‌ها", "Team & Departments"), icon: Users },
        { id: "sites", label: t("وب‌سایت‌ها و دامنه‌ها", "Sites & Domains"), icon: Globe },
        { id: "settings", label: t("تنظیمات و امنیت", "Settings & Security"), icon: Settings },
      ];

  const topOpenConv =
    scopedConversations.find((c) => c.status === "OPEN") ??
    scopedConversations.find((c) => c.status === "PENDING") ??
    null;
  const topOpenLastMsg = topOpenConv?.messages[topOpenConv.messages.length - 1] ?? null;

  const studioHeaderBg = hexWithOpacityToRgba(widgetConfig.brandHex, widgetConfig.opacity);
  const studioHeaderFg = getAutoContrastForeground(widgetConfig.brandHex);
  const isWidgetDark = widgetConfig.widgetTheme === "dark";
  const slashOpen = slashMacrosEnabled && composerText.startsWith("/") && !slashDismissed;
  useDismissOnOutside([slashPopupRef, slashTriggerRef, composerInputRef], slashOpen, () => {
    setSlashDismissed(true);
    if (composerText.trim() === "/") {
      setComposerText("");
    }
  });
  const scopedMacros = useMemo(
    () => macros.filter((m) => m.scope === "SHARED" || !isAgentView || m.ownerId === DEMO_AGENT_ID),
    [macros, isAgentView],
  );
  const filteredMacros = slashOpen
    ? scopedMacros.filter(
        (m) =>
          m.shortcut.toLowerCase().includes(composerText.slice(1).toLowerCase()) ||
          m.titleFa.includes(composerText.slice(1)) ||
          m.titleEn.toLowerCase().includes(composerText.slice(1).toLowerCase()),
      )
    : [];

  const renderStudioLauncher = () => {
    const style = { backgroundColor: studioHeaderBg, color: studioHeaderFg };
    switch (widgetConfig.launcherStyle) {
      case "bubble":
        return (
          <button
            type="button"
            onClick={() => setStudioPreviewOpen((p) => !p)}
            style={style}
            aria-label={t("باز یا بسته کردن چت", "Toggle chat")}
            className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-6 w-6" />
          </button>
        );
      case "squircle":
        return (
          <button
            type="button"
            onClick={() => setStudioPreviewOpen((p) => !p)}
            style={style}
            aria-label={t("باز یا بسته کردن چت", "Toggle chat")}
            className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-6 w-6" />
          </button>
        );
      case "pill":
        return (
          <button
            type="button"
            onClick={() => setStudioPreviewOpen((p) => !p)}
            style={style}
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full px-5 text-xs font-bold shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-4 w-4" />
            <span>{t("گفتگوی آنلاین", "Live Chat")}</span>
          </button>
        );
      case "card":
        return (
          <button
            type="button"
            onClick={() => setStudioPreviewOpen((p) => !p)}
            style={style}
            className="flex max-w-[260px] cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-start shadow-xl transition-transform hover:scale-[1.02]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/15">
              <MessageSquare className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">
                {t("نیاز به راهنمایی دارید؟", "Need quick help?")}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-90">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                <span>{t("پاسخ‌گویی زیر ۱ دقیقه", "Replies in under 1 min")}</span>
              </p>
            </div>
          </button>
        );
      case "tab":
        return (
          <button
            type="button"
            onClick={() => setStudioPreviewOpen((p) => !p)}
            style={style}
            className="inline-flex cursor-pointer items-center gap-2 rounded-t-2xl rounded-b-none border border-b-0 border-white/20 px-5 py-2.5 text-xs font-bold shadow-xl transition-all hover:py-3"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-300" />
            <MessageSquare className="h-4 w-4" />
            <span>{t("پشتیبانی آنلاین", "Online Support")}</span>
          </button>
        );
    }
  };

  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)] font-sans text-[var(--text-primary)]">
      {/* Desktop Sidebar (Sticky, full viewport height, zero scroll) */}
      <aside className="sticky inset-bs-0 hidden h-dvh w-64 shrink-0 flex-col justify-between overflow-hidden border-e border-[var(--border-default)] bg-[var(--bg-sidebar)] lg:flex">
        <div>
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-default)] px-4">
            <Link href="/" className="flex items-center gap-2">
              <PingDeskLogo size={30} showWordmark />
            </Link>
            <Badge tone={isAgentView ? "success" : "primary"}>
              {isAgentView ? t("پشتیبان", "AGENT") : t("مالک", "OWNER")}
            </Badge>
          </div>

          {/* Interactive Role Switcher (OWNER <-> Site Support AGENT) */}
          <div className="shrink-0 space-y-2 border-b border-[var(--border-default)] px-3 py-2.5">
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5">
              <p className="mb-1 px-1 text-[10px] font-semibold text-[var(--text-muted)]">
                {t("تغییر نمای نقش پنل", "Switch Panel Role View")}
              </p>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => handleSwitchDemoRole("OWNER")}
                  className={[
                    "cursor-pointer rounded-lg py-1.5 text-[11px] font-bold transition-all",
                    !isAgentView
                      ? "bg-[var(--primary-bg)] text-white shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  {t("مالک", "OWNER")}
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchDemoRole("AGENT")}
                  className={[
                    "cursor-pointer rounded-lg py-1.5 text-[11px] font-bold transition-all",
                    isAgentView
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  {t("پشتیبان", "AGENT")}
                </button>
              </div>
            </div>

            <div
              className={[
                "rounded-xl border px-3 py-2",
                isAgentView
                  ? "border-[var(--success-border)] bg-[var(--success-bg)]"
                  : "border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)]",
              ].join(" ")}
            >
              <p
                className={[
                  "text-[11px] font-bold",
                  isAgentView ? "text-[var(--success-fg)]" : "text-[var(--primary-soft-fg)]",
                ].join(" ")}
              >
                {isAgentView
                  ? t("سایت: فروشگاه اصلی PingDesk", "Site: PingDesk Flagship Store")
                  : t("فضای کاری دموی زنده", "Live Demo Workspace")}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                {isAgentView
                  ? t("دپارتمان فنی • پنل مستقل پشتیبان", "Tech Dept • Isolated Agent Portal")
                  : t(
                      "ایزوله در مرورگر • بدون اتصال دیتابیس",
                      "Isolated in browser • Zero DB access",
                    )}
              </p>
            </div>
          </div>

          <nav
            className="space-y-1 overflow-hidden p-3"
            aria-label={t("منوی پنل دمو", "Demo sidebar")}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={[
                    "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] ring-1 ring-[var(--primary-soft-border)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--primary-bg)] px-1.5 text-[10px] font-bold text-white tabular-nums">
                      {fmtNum(item.badge)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Compact RBAC Isolation Pill */}
        <div className="shrink-0 p-3">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
            {isAgentView ? (
              <>
                <strong className="text-[var(--text-primary)]">
                  {t("ایزوله‌سازی AGENT فعال:", "AGENT Isolation Active:")}
                </strong>{" "}
                {t(
                  "استودیو ویجت، تیم، سایت‌ها و CSP مخفی و در سرور مسدود هستند.",
                  "Widget Studio, Team, Sites & CSP are hidden and server-blocked.",
                )}
              </>
            ) : (
              <>
                <strong className="text-[var(--text-primary)]">
                  {t("حالت مالک (OWNER):", "OWNER Mode:")}
                </strong>{" "}
                {t(
                  "دسترسی کامل مدیریتی؛ برای مشاهده پنل مستقل پشتیبان، دکمه بالا را بزنید.",
                  "Full admin view; click AGENT above to inspect the isolated support desk.",
                )}
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky inset-bs-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/" className="lg:hidden">
              <PingDeskLogo size={28} />
            </Link>
            <Badge tone={isAgentView ? "success" : "info"} dot>
              <Sparkles className="h-3 w-3" />
              {isAgentView
                ? t(
                    "پنل مستقل پشتیبان • فروشگاه اصلی PingDesk",
                    "Isolated Agent Desk • Flagship Store",
                  )
                : t("دموی زنده پنل (بدون اتصال به دیتابیس)", "Live Panel Demo (Sandboxed)")}
            </Badge>

            {isAgentView ? (
              <div
                role="group"
                aria-label={t("وضعیت حضور پشتیبان", "Agent availability status")}
                className="hidden items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 text-[11px] md:inline-flex"
              >
                {(
                  [
                    { id: "online", label: t("آنلاین", "Online"), dot: "bg-emerald-400" },
                    { id: "busy", label: t("مشغول", "Busy"), dot: "bg-amber-400" },
                    { id: "away", label: t("استراحت", "Away"), dot: "bg-slate-400" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAgentAvailability(st.id)}
                    className={[
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition-all",
                      agentAvailability === st.id
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                    <span>{st.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetDemo}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              <span className="hidden sm:inline">{t("بازنشانی دمو", "Reset Demo")}</span>
            </Button>

            {/* Header Notifications Bell + Popover (replaces sidebar notifications & header theme/lang) */}
            <div ref={notifPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifPopoverOpen((o) => !o)}
                aria-label={t("اعلان‌ها", "Notifications")}
                aria-expanded={notifPopoverOpen}
                className={[
                  "relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors",
                  notifPopoverOpen || activeTab === "notifications"
                    ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 ? (
                  <span className="absolute -end-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--primary-bg)] px-1 text-[10px] font-bold text-white tabular-nums">
                    {fmtNum(unreadNotifCount)}
                  </span>
                ) : null}
              </button>

              {notifPopoverOpen ? (
                <div className="absolute end-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">{t("اعلان‌ها", "Notifications")}</span>
                      {unreadNotifCount > 0 ? (
                        <Badge tone="primary">
                          {t(`${fmtNum(unreadNotifCount)} جدید`, `${unreadNotifCount} new`)}
                        </Badge>
                      ) : null}
                    </div>
                    {unreadNotifCount > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                        }
                        className="cursor-pointer text-[11px] font-semibold text-[var(--primary-soft-fg)] hover:underline"
                      >
                        {t("خواندن همه", "Mark all read")}
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-80 divide-y divide-[var(--border-default)] overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)),
                          );
                          setActiveTab(
                            isAgentView &&
                              !["overview", "inbox", "settings", "notifications"].includes(
                                n.targetTab,
                              )
                              ? "overview"
                              : n.targetTab,
                          );
                          setNotifPopoverOpen(false);
                        }}
                        className="flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-start transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        <span
                          className={[
                            "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                            n.read ? "bg-transparent" : "bg-[var(--primary-bg)]",
                          ].join(" ")}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            {isFa ? n.titleFa : n.titleEn}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                            {isFa ? n.bodyFa : n.bodyEn}
                          </p>
                          <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                            {isFa ? n.timeFa : n.timeEn}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-[var(--border-default)] p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifPopoverOpen(false);
                        setActiveTab("notifications");
                      }}
                      className="w-full cursor-pointer rounded-xl py-2 text-center text-xs font-semibold text-[var(--primary-soft-fg)] transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      {t("مشاهده مرکز کامل اعلان‌ها", "View all notifications")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <HeaderAccountButton
              variant="primary"
              {...(isAgentView
                ? {
                    fallbackProfile: {
                      fullName: displayedProfileName,
                      avatarUrl: demoAvatarDataUrl,
                      status:
                        agentAvailability === "online"
                          ? "online"
                          : agentAvailability === "busy"
                            ? "away"
                            : "offline",
                      onOpenProfile: () => setActiveTab("profile"),
                      onSignOut: () => {
                        pushToast({
                          title: t("از پنل پشتیبان خارج شدید", "Signed out of support agent desk"),
                          variant: "info",
                        });
                        router.push("/login");
                      },
                    },
                  }
                : {})}
            />
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 lg:pb-8">
          {/* 1. UNIFIED OVERVIEW & SLA ANALYTICS COMMAND CENTER (OWNER vs AGENT) */}
          {activeTab === "overview" ? (
            isAgentView ? (
              <DemoAgentOverviewSection
                assignedLiveTotal={scopedConversations.length}
                assignedLiveOpen={openCount}
                assignedLivePending={pendingCount}
                assignedLiveResolved={resolvedCount}
                topUrgentChat={
                  topOpenConv && topOpenLastMsg
                    ? {
                        id: topOpenConv.id,
                        visitorNameFa: topOpenConv.visitorNameFa,
                        visitorNameEn: topOpenConv.visitorNameEn,
                        previewFa: topOpenLastMsg.contentFa,
                        previewEn: topOpenLastMsg.contentEn,
                        departmentEmoji: topOpenConv.departmentEmoji,
                      }
                    : null
                }
                onNavigateInbox={() => setActiveTab("inbox")}
                onOpenConversation={(convId) => {
                  setSelectedConvId(convId);
                  setActiveTab("inbox");
                }}
              />
            ) : (
              <DemoAnalyticsSection
                totalLiveConversations={conversations.length}
                openLiveConversations={openCount}
                pendingLiveConversations={pendingCount}
                resolvedLiveConversations={resolvedCount}
                topOpenChat={
                  topOpenConv && topOpenLastMsg
                    ? {
                        id: topOpenConv.id,
                        visitorNameFa: topOpenConv.visitorNameFa,
                        visitorNameEn: topOpenConv.visitorNameEn,
                        previewFa: topOpenLastMsg.contentFa,
                        previewEn: topOpenLastMsg.contentEn,
                        departmentEmoji: topOpenConv.departmentEmoji,
                      }
                    : null
                }
                onNavigateTab={(target) => setActiveTab(target)}
                onOpenConversation={(convId) => {
                  setSelectedConvId(convId);
                  setActiveTab("inbox");
                }}
              />
            )
          ) : null}

          {/* 2. LIVE INBOX (3-PANEL) */}
          {activeTab === "inbox" ? (
            <div className="mx-auto grid max-w-7xl gap-4 lg:grid-cols-12">
              {/* Column 1: Conversations List */}
              <Card elevated className="flex flex-col overflow-hidden lg:col-span-3">
                <div className="space-y-2.5 border-b border-[var(--border-default)] p-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute inset-is-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t("جستجو در گفتگوها...", "Search chats...")}
                      className="h-9 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] ps-9 pe-3 text-xs focus:border-[var(--primary-border)] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(["ALL", "OPEN", "PENDING", "RESOLVED"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={[
                          "cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors",
                          statusFilter === st
                            ? "bg-[var(--primary-bg)] text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {st === "ALL" ? t("همه", "All") : getStatusLabel(st, isFa)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-[540px] divide-y divide-[var(--border-default)] overflow-y-auto">
                  {filteredConversations.map((c) => {
                    const lastMsg = c.messages[c.messages.length - 1];
                    const selected = activeConv?.id === c.id;
                    const visitorName = isFa ? c.visitorNameFa : c.visitorNameEn;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedConvId(c.id)}
                        className={[
                          "flex w-full cursor-pointer flex-col gap-1 p-3 text-start transition-colors",
                          selected ? "bg-[var(--primary-soft-bg)]" : "hover:bg-[var(--bg-subtle)]",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold">{visitorName}</span>
                          <Badge
                            tone={
                              c.status === "OPEN"
                                ? "primary"
                                : c.status === "PENDING"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {getStatusLabel(c.status, isFa)}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {c.departmentEmoji} {isFa ? c.departmentNameFa : c.departmentNameEn}
                        </span>
                        <p className="line-clamp-1 text-[11px] text-[var(--text-secondary)]">
                          {lastMsg ? (isFa ? lastMsg.contentFa : lastMsg.contentEn) : ""}
                        </p>
                      </button>
                    );
                  })}
                  {isAgentView && hiddenByRlsCount > 0 ? (
                    <div className="bg-[var(--bg-subtle)]/70 p-3 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                      <Lock className="mx-auto mb-1 h-3.5 w-3.5 text-[var(--success-fg)]" />
                      {t(
                        `${fmtNum(hiddenByRlsCount)} گفتگوی دیگر این سایت به کارشناسان دیگر محول شده‌اند و طبق RLS مخفی هستند.`,
                        `${hiddenByRlsCount} other site conversations are assigned elsewhere and hidden by RLS.`,
                      )}
                    </div>
                  ) : null}
                </div>
              </Card>

              {/* Column 2: Chat Timeline + Unified Composer */}
              <Card elevated className="flex min-h-[600px] flex-col overflow-hidden lg:col-span-6">
                {activeConv ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          name={isFa ? activeConv.visitorNameFa : activeConv.visitorNameEn}
                          size="sm"
                          status="online"
                        />
                        <div>
                          <p className="text-sm font-bold">
                            {isFa ? activeConv.visitorNameFa : activeConv.visitorNameEn}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {activeConv.departmentEmoji}{" "}
                            {isFa ? activeConv.departmentNameFa : activeConv.departmentNameEn} •{" "}
                            <span className="font-mono">v{activeConv.version}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div ref={transferPopoverRef} className="relative">
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<ArrowLeftRight className="h-3.5 w-3.5" />}
                            onClick={() => setTransferPopoverOpen((prev) => !prev)}
                          >
                            {t("ارجاع به دپارتمان", "Transfer Dept")}
                          </Button>
                          {transferPopoverOpen ? (
                            <div className="absolute end-0 top-full z-40 mt-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-2xl">
                              <p className="text-xs font-bold text-[var(--text-primary)]">
                                {t(
                                  "ارجاع هوشمند به دپارتمان تخصصی (Warm Handoff)",
                                  "Transfer to Specialist Department",
                                )}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                {t(
                                  "مشتری بدون قطع گفتگو به کارشناس بخش مقصد متصل می‌شود و یادداشت زیر مخفی می‌ماند.",
                                  "Customer stays connected seamlessly while your handoff note stays private.",
                                )}
                              </p>
                              <div className="mt-3 space-y-1.5">
                                {departments
                                  .filter((d) => d.enabled)
                                  .map((d) => {
                                    const selected = transferTargetDeptId === d.id;
                                    return (
                                      <button
                                        key={d.id}
                                        type="button"
                                        onClick={() => setTransferTargetDeptId(d.id)}
                                        className={[
                                          "flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-start text-xs font-semibold transition-all",
                                          selected
                                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                                        ].join(" ")}
                                      >
                                        <span>
                                          {d.emoji} {isFa ? d.nameFa : d.nameEn}
                                        </span>
                                        <span className="text-[10px] text-emerald-400">
                                          ● {t("آنلاین", "Online")}
                                        </span>
                                      </button>
                                    );
                                  })}
                              </div>
                              <textarea
                                rows={2}
                                value={transferHandoffNote}
                                onChange={(e) => setTransferHandoffNote(e.target.value)}
                                placeholder={t(
                                  "یادداشت محرمانه برای کارشناس مقصد (مثلاً: سوال درباره فاکتور رسمی است)...",
                                  "Private handoff note (e.g. customer needs an official invoice)...",
                                )}
                                className="mt-3 w-full resize-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs focus:border-[var(--primary-border)] focus:outline-none"
                              />
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={handleTransferDemoDepartment}
                                className="mt-3 w-full"
                              >
                                {t("تأیید و ارجاع فوری گفتگو", "Confirm Department Transfer")}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                        <Badge tone={activeConv.priority === "HIGH" ? "danger" : "neutral"}>
                          {getPriorityLabel(activeConv.priority, isFa)}
                        </Badge>
                      </div>
                    </div>

                    <div
                      ref={chatScrollRef}
                      className="flex flex-1 flex-col gap-3 overflow-y-auto p-4"
                    >
                      {activeConv.messages.map((m) =>
                        m.isSystemEvent ? (
                          <div
                            key={m.id}
                            className="mx-auto rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-center text-[11px] font-bold text-emerald-400"
                          >
                            {isFa ? m.contentFa : m.contentEn}
                          </div>
                        ) : (
                          <div
                            key={m.id}
                            className={[
                              "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                              m.isInternalNote
                                ? "ms-auto border border-amber-500/40 bg-amber-500/12 text-amber-100"
                                : m.sender === "AGENT"
                                  ? "ms-auto rounded-ee-sm bg-[var(--primary-bg)] text-white"
                                  : "me-auto rounded-es-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                            ].join(" ")}
                          >
                            {m.isInternalNote ? (
                              <p className="mb-1 flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                <Lock className="h-3 w-3" />
                                {t("یادداشت داخلی تیمی (مخفی از مشتری)", "Private Internal Note")}
                              </p>
                            ) : null}
                            <p className="whitespace-pre-wrap break-words">
                              {isFa ? m.contentFa : m.contentEn}
                            </p>
                            <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                              <span>{isFa ? m.timeFa : m.timeEn}</span>
                              {m.sender === "AGENT" && !m.isInternalNote ? (
                                <CheckCheck className="h-3 w-3" />
                              ) : null}
                            </p>
                          </div>
                        ),
                      )}
                    </div>

                    {/* Unified Composer with Customer Reply vs Internal Note & / Macros */}
                    <form
                      onSubmit={handleSendInboxMessage}
                      className={[
                        "relative border-t p-3",
                        isInternalNote
                          ? "border-[var(--warning-border)] bg-[var(--warning-bg)]"
                          : "border-[var(--border-default)] bg-[var(--bg-surface)]",
                      ].join(" ")}
                    >
                      {slashOpen ? (
                        <div
                          ref={slashPopupRef}
                          className="absolute inset-x-3 bottom-full z-20 mb-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/80 px-3 py-2">
                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                              <Sparkles className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                              {t("پاسخ‌های آماده", "Canned Responses")}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setComposerText("");
                                setActiveTab("macros");
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--primary-bg)] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-[var(--primary-hover)]"
                            >
                              <Plus className="h-3 w-3" />
                              {t("ساخت پاسخ آماده جدید", "Create New Macro")}
                            </button>
                          </div>

                          <div className="max-h-60 overflow-y-auto p-1.5">
                            {filteredMacros.length === 0 ? (
                              <p className="px-2.5 py-3 text-center text-[11px] text-[var(--text-muted)]">
                                {t(
                                  "پاسخ آماده‌ای با این عبارت پیدا نشد. از دکمه بالا پاسخ جدید بسازید.",
                                  "No matching macro found. Click the button above to create one.",
                                )}
                              </p>
                            ) : (
                              filteredMacros.map((macro) => (
                                <button
                                  key={macro.id}
                                  type="button"
                                  onClick={() => {
                                    setComposerText(isFa ? macro.bodyFa : macro.bodyEn);
                                    setMacros((prev) =>
                                      prev.map((m) =>
                                        m.id === macro.id
                                          ? { ...m, usageCount: m.usageCount + 1 }
                                          : m,
                                      ),
                                    );
                                  }}
                                  className="flex w-full cursor-pointer flex-col rounded-xl px-2.5 py-2 text-start hover:bg-[var(--bg-subtle)]"
                                >
                                  <span className="text-xs font-bold">
                                    <span className="font-mono text-[var(--primary-soft-fg)]">
                                      {macro.shortcut}
                                    </span>{" "}
                                    {isFa ? macro.titleFa : macro.titleEn}
                                  </span>
                                  <span className="line-clamp-1 text-[11px] text-[var(--text-muted)]">
                                    {isFa ? macro.bodyFa : macro.bodyEn}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      ) : null}

                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5">
                          <button
                            type="button"
                            onClick={() => setIsInternalNote(false)}
                            className={[
                              "cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold",
                              !isInternalNote
                                ? "bg-[var(--primary-bg)] text-white"
                                : "text-[var(--text-muted)]",
                            ].join(" ")}
                          >
                            {t("پاسخ به مشتری", "Customer Reply")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsInternalNote(true)}
                            className={[
                              "inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold",
                              isInternalNote
                                ? "bg-amber-500 text-slate-950"
                                : "text-[var(--text-muted)]",
                            ].join(" ")}
                          >
                            <Lock className="h-3 w-3" />
                            {t("یادداشت داخلی", "Internal Note")}
                          </button>
                        </div>

                        <button
                          ref={slashTriggerRef}
                          type="button"
                          onClick={() => {
                            if (slashOpen) {
                              setSlashDismissed(true);
                              if (composerText.trim() === "/") setComposerText("");
                            } else {
                              setSlashDismissed(false);
                              setComposerText(composerText.startsWith("/") ? composerText : "/");
                            }
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--primary-border)]"
                        >
                          <Sparkles className="h-3 w-3 text-[var(--primary-soft-fg)]" />
                          {t("/ پاسخ آماده", "/ Macros")}
                        </button>
                      </div>

                      <div className="flex items-stretch gap-2">
                        <textarea
                          ref={composerInputRef}
                          rows={2}
                          value={composerText}
                          onChange={(e) => {
                            setComposerText(e.target.value);
                            setSlashDismissed(false);
                          }}
                          onKeyDown={(e) => {
                            if (sendOnEnter && e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSendInboxMessage(e);
                            } else if (
                              !sendOnEnter &&
                              e.key === "Enter" &&
                              (e.ctrlKey || e.metaKey)
                            ) {
                              e.preventDefault();
                              handleSendInboxMessage(e);
                            }
                          }}
                          placeholder={
                            isInternalNote
                              ? t(
                                  "یادداشت خصوصی برای همکاران بنویسید...",
                                  "Write a private internal note...",
                                )
                              : t(
                                  "پاسخ به مشتری یا تایپ / برای پاسخ آماده...",
                                  "Reply to customer or type / for macros...",
                                )
                          }
                          className="min-h-[48px] flex-1 resize-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs focus:border-[var(--primary-border)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label={
                            isInternalNote
                              ? t("ثبت یادداشت داخلی", "Add Internal Note")
                              : t("ارسال پیام", "Send Message")
                          }
                          title={
                            isInternalNote
                              ? t("ثبت یادداشت داخلی", "Add Internal Note")
                              : t("ارسال پیام", "Send Message")
                          }
                          className={[
                            "flex w-12 shrink-0 cursor-pointer items-center justify-center self-stretch rounded-xl shadow-sm transition-transform hover:scale-[1.03] active:scale-95",
                            isInternalNote
                              ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                              : "bg-[var(--primary-bg)] text-white hover:bg-[var(--primary-hover)]",
                          ].join(" ")}
                        >
                          <Send className="h-4 w-4 rtl:-scale-x-100" />
                        </button>
                      </div>
                    </form>
                  </>
                ) : null}
              </Card>

              {/* Column 3: Visitor Context & Atomic Controls */}
              <Card elevated className="space-y-4 p-4 lg:col-span-3">
                {activeConv ? (
                  <>
                    <div>
                      <h3 className="text-xs font-bold text-[var(--text-muted)]">
                        {t("کنترل وضعیت و ارجاع", "Status & Assignment")}
                      </h3>
                      <div className="mt-3 space-y-3">
                        <CustomSelect
                          label={t("وضعیت گفتگو", "Status")}
                          value={activeConv.status}
                          onChange={(v) =>
                            updateConversationField(activeConv.id, {
                              status: v as ConversationStatus,
                            })
                          }
                          options={[
                            { value: "OPEN", label: getStatusLabel("OPEN", isFa) },
                            { value: "PENDING", label: getStatusLabel("PENDING", isFa) },
                            { value: "RESOLVED", label: getStatusLabel("RESOLVED", isFa) },
                            { value: "ARCHIVED", label: getStatusLabel("ARCHIVED", isFa) },
                          ]}
                        />
                        <CustomSelect
                          label={t("اولویت", "Priority")}
                          value={activeConv.priority}
                          onChange={(v) =>
                            updateConversationField(activeConv.id, {
                              priority: v as ConversationPriority,
                            })
                          }
                          options={[
                            { value: "LOW", label: getPriorityLabel("LOW", isFa) },
                            { value: "NORMAL", label: getPriorityLabel("NORMAL", isFa) },
                            { value: "HIGH", label: getPriorityLabel("HIGH", isFa) },
                            { value: "URGENT", label: getPriorityLabel("URGENT", isFa) },
                          ]}
                        />
                        {isAgentView ? (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-[var(--text-secondary)]">
                              {t("پشتیبان مسئول", "Assigned Agent")}
                            </p>
                            <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/70 px-3 py-2 text-xs text-[var(--text-muted)]">
                              <span>{displayedProfileName}</span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--warning-fg)]">
                                <Lock className="h-3 w-3" />
                                {t("قفل در نقش AGENT", "Locked")}
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)]">
                              {t(
                                "تغییر پشتیبان مسئول فقط توسط سرپرست، مدیر یا مالک مجاز است.",
                                "Reassignment is restricted to Supervisor, Admin, or Owner roles.",
                              )}
                            </p>
                          </div>
                        ) : (
                          <CustomSelect
                            label={t("پشتیبان مسئول", "Assigned Agent")}
                            value={activeConv.assignedAgentId}
                            onChange={(v) =>
                              updateConversationField(activeConv.id, { assignedAgentId: v })
                            }
                            options={DEMO_AGENTS.map((a) => ({
                              value: a.id,
                              label: isFa ? a.nameFa : a.nameEn,
                            }))}
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[var(--border-default)] pt-4 text-xs">
                      <h3 className="font-bold text-[var(--text-muted)]">
                        {t("مشخصات بازدیدکننده", "Visitor Context")}
                      </h3>
                      <p className="font-semibold">
                        {isFa ? activeConv.visitorNameFa : activeConv.visitorNameEn}
                      </p>
                      <p
                        dir="ltr"
                        className="truncate font-mono text-[11px] text-[var(--text-muted)]"
                      >
                        {activeConv.visitorEmail}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {activeConv.browser}
                      </p>
                      <p
                        dir="ltr"
                        className="truncate font-mono text-[10px] text-[var(--primary-soft-fg)]"
                      >
                        {activeConv.currentPage}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeConv.tags.map((tag) => (
                          <Badge key={tag} tone="neutral">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
              </Card>
            </div>
          ) : null}

          {/* 2B. CANNED RESPONSES / MACROS MANAGER (Opened from Inbox / Popup) */}
          {activeTab === "macros" ? (
            <DemoMacrosView
              isAgentView={isAgentView}
              currentAgentId={isAgentView ? DEMO_AGENT_ID : "ag-1"}
              macros={macros}
              onBackToInbox={() => setActiveTab("inbox")}
              onCreateMacro={(newMacro) =>
                setMacros((prev) => [
                  { ...newMacro, id: `mac-${Date.now()}`, usageCount: 0 },
                  ...prev,
                ])
              }
              onUpdateMacro={(id, patch) =>
                setMacros((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))
              }
              onDeleteMacro={(id) => setMacros((prev) => prev.filter((m) => m.id !== id))}
              onUseInInbox={(macro) => {
                setComposerText(isFa ? macro.bodyFa : macro.bodyEn);
                setMacros((prev) =>
                  prev.map((m) => (m.id === macro.id ? { ...m, usageCount: m.usageCount + 1 } : m)),
                );
                setActiveTab("inbox");
                pushToast({
                  title: t(
                    `پاسخ آماده ${macro.shortcut} در کادر ارسال گفتگو قرار گرفت`,
                    `Inserted ${macro.shortcut} into Inbox composer`,
                  ),
                  variant: "info",
                });
              }}
            />
          ) : null}

          {/* 3. WIDGET STUDIO */}
          {activeTab === "studio" ? (
            <div className="mx-auto max-w-6xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold">
                    {t("استودیو رنگ، ماژول و نسخه‌بندی ویجت", "Pro Widget Color & Module Studio")}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {t(
                      "هر ۵ مدل دکمه لانچر (حبابی، مربع، کپسولی، کارت و تب)، رنگ‌ها و نسخه‌ها را زنده امتحان کنید.",
                      "Test all 5 launcher styles (bubble, squircle, pill, card, tab), colors, and version rollbacks live.",
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Save className="h-3.5 w-3.5" />}
                    onClick={() =>
                      pushToast({
                        title: t("پیش‌نویس ویجت ذخیره شد", "Widget draft saved"),
                        variant: "info",
                      })
                    }
                  >
                    {t("ذخیره پیش‌نویس", "Save Draft")}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={handlePublishStudio}
                  >
                    {t(
                      `انتشار نسخه ${fmtNum((widgetVersions[0]?.version ?? 0) + 1)}`,
                      `Publish v${(widgetVersions[0]?.version ?? 0) + 1}`,
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid items-start gap-6 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-7">
                  <Card elevated className="space-y-5 p-5">
                    <ColorPickerPro
                      hex={widgetConfig.brandHex}
                      opacity={widgetConfig.opacity}
                      onChangeHex={(brandHex) => setWidgetConfig((prev) => ({ ...prev, brandHex }))}
                      onChangeOpacity={(opacity) =>
                        setWidgetConfig((prev) => ({ ...prev, opacity }))
                      }
                    />

                    <div className="grid gap-4 border-t border-[var(--border-default)] pt-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-secondary)]">
                          {t("تم ویجت", "Widget Theme")}
                        </p>
                        <SegmentedControl
                          value={widgetConfig.widgetTheme}
                          onChange={(v) =>
                            setWidgetConfig((prev) => ({
                              ...prev,
                              widgetTheme: v as "dark" | "light",
                            }))
                          }
                          options={[
                            { value: "dark", label: t("تیره", "Dark") },
                            { value: "light", label: t("روشن", "Light") },
                          ]}
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-secondary)]">
                          {t("مدل دکمه لانچر", "Launcher Style")}
                        </p>
                        <CustomSelect
                          value={widgetConfig.launcherStyle}
                          onChange={(v) =>
                            setWidgetConfig((prev) => ({
                              ...prev,
                              launcherStyle: v as WidgetConfigDto["launcherStyle"],
                            }))
                          }
                          options={[
                            {
                              value: "bubble",
                              label: t("حبابی دایره‌ای (Bubble)", "Bubble Circle"),
                            },
                            { value: "squircle", label: t("مربع گوشه‌گرد (Squircle)", "Squircle") },
                            { value: "pill", label: t("کپسولی متنی (Pill)", "Pill Button") },
                            { value: "card", label: t("کارت دعوت گفتگو (Card)", "Floating Card") },
                            { value: "tab", label: t("تب چسبان پایین (Tab)", "Docked Bottom Tab") },
                          ]}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label={t("عنوان هدر ویجت", "Header Title")}
                        value={displayedHeaderTitle}
                        onChange={(e) => {
                          setWidgetHeaderEdited(true);
                          setWidgetConfig((prev) => ({ ...prev, headerTitle: e.target.value }));
                        }}
                      />
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--text-secondary)]">
                          {t(
                            `گردی گوشه‌ها (${fmtNum(widgetConfig.borderRadius)} پیکسل)`,
                            `Border Radius (${widgetConfig.borderRadius}px)`,
                          )}
                        </label>
                        <input
                          type="range"
                          min={8}
                          max={28}
                          value={widgetConfig.borderRadius}
                          onChange={(e) =>
                            setWidgetConfig((prev) => ({
                              ...prev,
                              borderRadius: Number(e.target.value),
                            }))
                          }
                          className="mt-2 w-full accent-[#6366F1]"
                        />
                      </div>
                    </div>

                    <Textarea
                      label={t("پیام خوش‌آمدگویی", "Welcome Message")}
                      rows={2}
                      value={displayedWelcomeMessage}
                      onChange={(e) => {
                        setWidgetWelcomeEdited(true);
                        setWidgetConfig((prev) => ({ ...prev, welcomeMessage: e.target.value }));
                      }}
                    />

                    <div className="grid gap-3 border-t border-[var(--border-default)] pt-4 sm:grid-cols-2">
                      <Switch
                        checked={widgetConfig.enableDeptRouting}
                        onChange={(v) =>
                          setWidgetConfig((prev) => ({ ...prev, enableDeptRouting: v }))
                        }
                        label={t("انتخاب دپارتمان پیش از چت", "Pre-Chat Department Picker")}
                        description={t(
                          "خاموش = چت مستقیم فوری + ارجاع توسط پشتیبان",
                          "Off = Instant direct chat + agent handoff",
                        )}
                      />
                      <Switch
                        checked={widgetConfig.enableOfflineForm}
                        onChange={(v) =>
                          setWidgetConfig((prev) => ({ ...prev, enableOfflineForm: v }))
                        }
                        label={t("فرم پیام آفلاین", "Offline Form")}
                      />
                      <Switch
                        checked={widgetConfig.showBranding}
                        onChange={(v) => setWidgetConfig((prev) => ({ ...prev, showBranding: v }))}
                        label={t("نمایش برند PingDesk", "Show PingDesk Branding")}
                      />
                    </div>
                  </Card>

                  {/* Version History & Rollback */}
                  <Card elevated className="p-5">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <History className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                      {t("تاریخچه نسخه‌ها و بازگردانی (Rollback)", "Version History & Rollback")}
                    </h2>
                    <div className="space-y-2">
                      {widgetVersions.map((ver, idx) => (
                        <div
                          key={`${ver.version}-${idx}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-4 w-4 rounded-full border border-white/20"
                              style={{ backgroundColor: ver.config.brandHex }}
                            />
                            <span className="font-mono font-bold">v{ver.version}</span>
                            <span className="text-[var(--text-muted)]">
                              {isFa ? ver.publishedAtFa : ver.publishedAtEn}
                            </span>
                          </div>
                          {idx === 0 ? (
                            <Badge tone="success">{t("نسخه فعال", "Live")}</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleRollbackStudio(ver)}
                            >
                              {t("بازگردانی", "Rollback")}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>

                {/* Live Preview Column */}
                <div className="lg:col-span-5">
                  <Card elevated className="sticky top-24 space-y-4 p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        {t("پیش‌نمایش زنده ویجت", "Live Widget Preview")}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setStudioPreviewOpen((p) => !p)}
                      >
                        {studioPreviewOpen
                          ? t("بستن پنجره", "Minimize")
                          : t("باز کردن پنجره", "Open")}
                      </Button>
                    </div>

                    <div
                      className={[
                        "flex min-h-[620px] flex-col items-end justify-end rounded-2xl border border-[var(--border-default)] bg-[#090B10] px-4 pt-4",
                        widgetConfig.launcherStyle === "tab" ? "pb-0" : "pb-4",
                      ].join(" ")}
                    >
                      {studioPreviewOpen ? (
                        <div
                          style={{ borderRadius: `${widgetConfig.borderRadius}px` }}
                          className={[
                            "mb-3 flex h-[545px] w-full flex-col overflow-hidden border shadow-2xl",
                            isWidgetDark
                              ? "border-white/12 bg-[#0D111A] text-[#F3F4F6]"
                              : "border-slate-200 bg-white text-[#0F172A]",
                          ].join(" ")}
                        >
                          <div
                            style={{
                              background: `linear-gradient(135deg, ${studioHeaderBg} 0%, color-mix(in srgb, ${widgetConfig.brandHex} 72%, #06b6d4) 100%)`,
                              color: studioHeaderFg,
                            }}
                            className="relative shrink-0 overflow-hidden px-4 pt-4 pb-3.5"
                          >
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-10 -start-10 h-36 w-36 rounded-full bg-white/20 blur-2xl"
                            />
                            <div className="relative flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/18 text-sm font-black backdrop-blur-sm">
                                  P
                                </div>
                                <div>
                                  <p className="text-sm font-extrabold">{displayedHeaderTitle}</p>
                                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-90">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(52,211,153,0.3)]" />
                                    <span>{t("آنلاین • آماده پاسخ‌گویی", "Online • Ready")}</span>
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setStudioPreviewOpen(false)}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/15 text-xs hover:bg-black/30"
                              >
                                ✕
                              </button>
                            </div>
                            <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/18 px-3 py-1.5 text-[11px] backdrop-blur-md">
                              <span className="truncate font-semibold">
                                {widgetConfig.enableDeptRouting
                                  ? t("📋 انتخاب دپارتمان پیش از چت", "📋 Pre-chat department menu")
                                  : t(
                                      "💳 امور مالی و فاکتور • پاسخ‌گویی زنده",
                                      "💳 Billing & Invoices • Live",
                                    )}
                              </span>
                              <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                                {t("⚡ ۳۵ ثانیه", "⚡ 35s")}
                              </span>
                            </div>
                          </div>

                          <div
                            className={[
                              "flex flex-1 flex-col gap-3 overflow-y-auto p-4",
                              isWidgetDark
                                ? "bg-[radial-gradient(280px_180px_at_50%_0%,rgba(99,102,241,0.08),transparent_70%),#0B0E16]"
                                : "bg-gradient-to-b from-slate-50 to-white",
                            ].join(" ")}
                          >
                            {widgetConfig.enableDeptRouting ? (
                              <div className="space-y-2.5">
                                <p
                                  className={[
                                    "rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed",
                                    isWidgetDark
                                      ? "border-white/10 bg-white/[0.03] text-slate-300"
                                      : "border-slate-200 bg-white text-slate-700",
                                  ].join(" ")}
                                >
                                  {displayedWelcomeMessage}
                                </p>
                                {departments
                                  .filter((d) => d.enabled)
                                  .slice(0, 3)
                                  .map((d) => (
                                    <div
                                      key={d.id}
                                      className={[
                                        "flex items-center justify-between gap-2.5 rounded-2xl border p-3 text-xs",
                                        isWidgetDark
                                          ? "border-white/10 bg-white/[0.035]"
                                          : "border-slate-200 bg-white shadow-xs",
                                      ].join(" ")}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <span
                                          style={{ backgroundColor: `${d.color}22` }}
                                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                                        >
                                          {d.emoji}
                                        </span>
                                        <div>
                                          <p className="font-bold">{isFa ? d.nameFa : d.nameEn}</p>
                                          <p className="mt-0.5 text-[10.5px] opacity-65">
                                            {isFa ? d.descFa : d.descEn}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="text-xs opacity-50">{isFa ? "←" : "→"}</span>
                                    </div>
                                  ))}
                              </div>
                            ) : (
                              <>
                                <div className="flex max-w-[88%] flex-col items-start gap-1">
                                  <span className="px-1 text-[10px] opacity-60">
                                    {t("تیم پشتیبانی PingDesk", "PingDesk Support")}
                                  </span>
                                  <div
                                    className={[
                                      "rounded-2xl rounded-es-sm border px-3.5 py-2.5 text-xs leading-relaxed",
                                      isWidgetDark
                                        ? "border-white/8 bg-[#161C2C] text-slate-100"
                                        : "border-slate-200 bg-white text-slate-800 shadow-xs",
                                    ].join(" ")}
                                  >
                                    {displayedWelcomeMessage}
                                    <p className="mt-1 text-end text-[9.5px] opacity-55">
                                      {t("۱۴:۰۵", "14:05")}
                                    </p>
                                  </div>
                                </div>

                                <div className="ms-auto flex max-w-[86%] flex-col items-end gap-1">
                                  <span className="px-1 text-[10px] opacity-60">
                                    {t("شما", "You")}
                                  </span>
                                  <div
                                    style={{
                                      backgroundColor: widgetConfig.brandHex,
                                      color: studioHeaderFg,
                                    }}
                                    className="rounded-2xl rounded-ee-sm px-3.5 py-2.5 text-xs leading-relaxed shadow-md"
                                  >
                                    {t(
                                      "سلام وقت بخیر، برای سفارش #4821 نیاز به فاکتور رسمی شرکتی دارم.",
                                      "Hi! Could I get an official company invoice for order #4821?",
                                    )}
                                    <p className="mt-1 text-end text-[9.5px] opacity-80">
                                      {t("۱۴:۰۶ ✓✓", "14:06 ✓✓")}
                                    </p>
                                  </div>
                                </div>

                                <div className="mx-auto rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-center text-[10.5px] font-bold text-emerald-400">
                                  {t(
                                    "⇄ گفتگو به بخش «💳 امور مالی و فاکتور» ارجاع شد",
                                    "⇄ Connected to 💳 Billing & Invoices",
                                  )}
                                </div>

                                <div className="flex max-w-[88%] flex-col items-start gap-1">
                                  <span className="px-1 text-[10px] opacity-60">
                                    {t("سعید نادری • امور مالی", "Saeed • Billing")}
                                  </span>
                                  <div
                                    className={[
                                      "rounded-2xl rounded-es-sm border px-3.5 py-2.5 text-xs leading-relaxed",
                                      isWidgetDark
                                        ? "border-white/8 bg-[#161C2C] text-slate-100"
                                        : "border-slate-200 bg-white text-slate-800 shadow-xs",
                                    ].join(" ")}
                                  >
                                    {t(
                                      "سلام! فاکتور رسمی سفارش #4821 همین الان صادر و به ایمیل شما ارسال شد.",
                                      "Hi! Your official invoice for order #4821 has been generated and emailed.",
                                    )}
                                    <p className="mt-1 text-end text-[9.5px] opacity-55">
                                      {t("۱۴:۰۷", "14:07")}
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                                  {(isFa
                                    ? ["📦 پیگیری سفارش", "💳 فاکتور رسمی", "🛠️ راهنمای فنی"]
                                    : ["📦 Track order", "💳 Billing", "🛠️ Tech help"]
                                  ).map((chip) => (
                                    <span
                                      key={chip}
                                      style={{
                                        borderColor: `${widgetConfig.brandHex}66`,
                                        backgroundColor: `${widgetConfig.brandHex}18`,
                                      }}
                                      className="rounded-full border px-2.5 py-1 text-[10.5px] font-semibold"
                                    >
                                      {chip}
                                    </span>
                                  ))}
                                </div>
                              </>
                            )}
                          </div>

                          {!widgetConfig.enableDeptRouting ? (
                            <div
                              className={[
                                "shrink-0 border-t px-3 pt-2.5 pb-1.5",
                                isWidgetDark
                                  ? "border-white/10 bg-[#0D111A]"
                                  : "border-slate-200 bg-white",
                              ].join(" ")}
                            >
                              <div
                                className={[
                                  "flex items-center gap-2 rounded-2xl border px-3 py-1.5",
                                  isWidgetDark
                                    ? "border-white/12 bg-[#141926]"
                                    : "border-slate-300 bg-slate-50",
                                ].join(" ")}
                              >
                                <span className="flex-1 text-xs opacity-55">
                                  {t("پیام خود را بنویسید...", "Type your message...")}
                                </span>
                                <span
                                  style={{
                                    backgroundColor: widgetConfig.brandHex,
                                    color: studioHeaderFg,
                                  }}
                                  className="flex h-8 w-8 items-center justify-center rounded-xl shadow-sm"
                                >
                                  <Send className="h-3.5 w-3.5 rtl:-scale-x-100" />
                                </span>
                              </div>
                            </div>
                          ) : null}

                          {widgetConfig.showBranding ? (
                            <div
                              className={[
                                "shrink-0 py-1.5 text-center text-[10px] opacity-55",
                                isWidgetDark ? "bg-[#0D111A]" : "bg-white",
                              ].join(" ")}
                            >
                              {t(
                                "قدرت‌گرفته از PingDesk • ارتباط رمزنگاری‌شده",
                                "Powered by PingDesk • Encrypted",
                              )}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {renderStudioLauncher()}
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          ) : null}

          {/* 4. TEAM & DEPARTMENTS */}
          {activeTab === "team" ? (
            <div className="mx-auto max-w-6xl space-y-6">
              <div>
                <h1 className="text-xl font-extrabold">
                  {t("دپارتمان‌های هوشمند و تیم پشتیبانی (RBAC)", "Smart Departments & RBAC Team")}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t(
                    "دپارتمان‌های پایه با تیک فعال/غیرفعال می‌شوند تا هرگز تصادفی حذف نشوند؛ همچنین می‌توانید دپارتمان اختصاصی بسازید.",
                    "Starter departments toggle safely via checkboxes so they are never accidentally deleted; create custom ones anytime.",
                  )}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {departments.map((d) => (
                  <Card key={d.id} elevated className="flex flex-col justify-between gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          style={{ backgroundColor: `${d.color}22` }}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                        >
                          {d.emoji}
                        </span>
                        <div>
                          <p className="text-sm font-bold">{isFa ? d.nameFa : d.nameEn}</p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {isFa ? d.descFa : d.descEn}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={d.enabled}
                        onChange={() =>
                          setDepartments((prev) =>
                            prev.map((item) =>
                              item.id === d.id ? { ...item, enabled: !item.enabled } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3">
                      <Badge tone={d.isDefault ? "info" : "primary"}>
                        {d.isDefault
                          ? t("پایه (محافظت‌شده)", "Protected Starter")
                          : t("سفارشی", "Custom")}
                      </Badge>
                      {!d.isDefault ? (
                        <Button
                          size="sm"
                          variant="danger"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() =>
                            setDepartments((prev) => prev.filter((item) => item.id !== d.id))
                          }
                        >
                          {t("حذف", "Delete")}
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card elevated className="p-5">
                  <h2 className="mb-3 text-sm font-bold">
                    {t("ساخت دپارتمان سفارشی جدید", "Create Custom Department")}
                  </h2>
                  <form onSubmit={handleAddDepartment} noValidate className="space-y-3">
                    <div
                      key={`dept-shake-${deptShakeKey}`}
                      className={deptError ? "pd-input-shake" : ""}
                    >
                      <Input
                        label={t("نام دپارتمان", "Department Name")}
                        value={newDeptName}
                        onChange={(e) => {
                          setNewDeptName(e.target.value);
                          if (deptError) setDeptError(null);
                        }}
                        placeholder={t("مثلاً: پشتیبانی VIP", "e.g. Enterprise VIP")}
                      />
                    </div>
                    <Input
                      label={t("توضیح کوتاه", "Short Description")}
                      value={newDeptDesc}
                      onChange={(e) => setNewDeptDesc(e.target.value)}
                      placeholder={t("توضیح نمایش‌داده‌شده در ویجت", "Shown inside chat widget")}
                    />
                    {deptError ? (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{deptError}</span>
                      </div>
                    ) : null}
                    <Button type="submit" variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                      {t("افزودن دپارتمان", "Add Department")}
                    </Button>
                  </form>
                </Card>

                <Card elevated className="p-5">
                  <h2 className="mb-3 text-sm font-bold">
                    {t(
                      "دعوت عضو جدید (کنترل سلسله‌مراتب RBAC)",
                      "Invite Team Member (RBAC Hierarchy)",
                    )}
                  </h2>
                  <form onSubmit={handleInviteMember} noValidate className="space-y-3">
                    <div
                      key={`invite-shake-${inviteShakeKey}`}
                      className={inviteError ? "pd-input-shake" : ""}
                    >
                      <Input
                        label={t("ایمیل همکار", "Teammate Email")}
                        type="email"
                        dir="ltr"
                        value={inviteEmail}
                        onChange={(e) => {
                          setInviteEmail(e.target.value);
                          if (inviteError) setInviteError(null);
                        }}
                        placeholder="agent@company.com"
                      />
                    </div>
                    <CustomSelect
                      label={t("نقش دسترسی", "Role")}
                      value={inviteRole}
                      onChange={(v) => setInviteRole(v as Exclude<DemoRole, "OWNER">)}
                      options={[
                        {
                          value: "ADMIN",
                          label: t("مدیر (ADMIN — فقط توسط مالک)", "ADMIN (OWNER-only invite)"),
                        },
                        { value: "SUPERVISOR", label: t("سرپرست (SUPERVISOR)", "SUPERVISOR") },
                        {
                          value: "AGENT",
                          label: t("پشتیبان (AGENT — گفتگوهای محول‌شده)", "AGENT (Assigned-only)"),
                        },
                        {
                          value: "VIEWER",
                          label: t("مشاهده‌گر (VIEWER — فقط خواندنی)", "VIEWER (Read-only)"),
                        },
                      ]}
                    />

                    {inviteError ? (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{inviteError}</span>
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      leftIcon={<UserPlus className="h-4 w-4" />}
                    >
                      {t("ایجاد دعوت‌نامه", "Create Invitation")}
                    </Button>
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {t(
                        "سیستم دعوت‌نامه در PingDesk یک لینک امن یک‌بارمصرف با انقضای ۷۲ ساعته تولید می‌کند تا در اختیار همکار خود قرار دهید (در حالت دمو ایمیل واقعی ارسال نمی‌شود).",
                        "PingDesk generates a secure 72-hour single-use invite link to share with your teammate (demo mode does not send real emails).",
                      )}
                    </p>
                  </form>

                  {pendingInvites.length > 0 ? (
                    <div className="mt-4 space-y-2 border-t border-[var(--border-default)] pt-3">
                      <p className="text-[11px] font-bold text-[var(--text-secondary)]">
                        {t("دعوت‌نامه‌های ایجادشده:", "Generated Invitations:")}
                      </p>
                      {pendingInvites.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p dir="ltr" className="truncate font-mono font-semibold">
                              {inv.email}
                            </p>
                            <p
                              dir="ltr"
                              className="truncate font-mono text-[10px] text-[var(--primary-soft-fg)]"
                            >
                              {inv.inviteLink}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge tone="warning">{getRoleLabel(inv.role, isFa)}</Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                void handleCopyText(
                                  `${window.location.origin}${inv.inviteLink}`,
                                  inv.id,
                                  "لینک دعوت کپی شد",
                                  "Invite link copied",
                                )
                              }
                            >
                              {copiedKey === inv.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Card>
              </div>

              <Card elevated className="p-5">
                <h2 className="mb-3 text-sm font-bold">{t("اعضای فعلی تیم", "Team Members")}</h2>
                <div className="divide-y divide-[var(--border-default)]">
                  {DEMO_AGENTS.map((ag) => (
                    <div
                      key={ag.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={isFa ? ag.nameFa : ag.nameEn}
                          size="sm"
                          status={ag.online ? "online" : "offline"}
                        />
                        <div>
                          <p className="font-bold">{isFa ? ag.nameFa : ag.nameEn}</p>
                          <p dir="ltr" className="font-mono text-[11px] text-[var(--text-muted)]">
                            {ag.email}
                          </p>
                        </div>
                      </div>
                      <Badge tone={ag.role === "OWNER" ? "primary" : "neutral"}>
                        {getRoleLabel(ag.role, isFa)}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* 5. SITES & DOMAINS */}
          {activeTab === "sites" ? (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl font-extrabold">
                    {t(
                      "وب‌سایت‌ها، کلید نصب و دامنه‌های مجاز CSP",
                      "Sites, Embed Keys & Allowed CSP Domains",
                    )}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {t(
                      "هر سایت فقط روی دامنه‌های مجاز ثبت‌شده در سیاست frame-ancestors بارگذاری می‌شود.",
                      "Each site embeds strictly on its whitelisted frame-ancestors domains.",
                    )}
                  </p>
                </div>
                <form
                  onSubmit={handleCreateSite}
                  noValidate
                  className="flex flex-col items-end gap-1.5"
                >
                  <div
                    key={`site-shake-${siteShakeKey}`}
                    className={["flex items-center gap-2", siteError ? "pd-input-shake" : ""].join(
                      " ",
                    )}
                  >
                    <input
                      type="text"
                      value={newSiteName}
                      onChange={(e) => {
                        setNewSiteName(e.target.value);
                        if (siteError) setSiteError(null);
                      }}
                      placeholder={t("نام وب‌سایت جدید...", "New site name...")}
                      className="h-9 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 text-xs focus:border-[var(--primary-border)] focus:outline-none"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="primary"
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      {t("ساخت سایت", "Add Site")}
                    </Button>
                  </div>
                  {siteError ? (
                    <span role="alert" className="text-[11px] text-[var(--danger-fg)]">
                      {siteError}
                    </span>
                  ) : null}
                </form>
              </div>

              <div className="grid gap-5">
                {sites.map((site) => (
                  <Card key={site.id} elevated className="space-y-4 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold">{isFa ? site.nameFa : site.nameEn}</h2>
                          <Badge tone={site.status === "ACTIVE" ? "success" : "warning"}>
                            {site.status === "ACTIVE" ? t("فعال", "ACTIVE") : t("متوقف", "PAUSED")}
                          </Badge>
                        </div>
                        <p
                          dir="ltr"
                          className="mt-1 font-mono text-xs text-[var(--primary-soft-fg)]"
                        >
                          {site.siteKey}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={
                            copiedKey === site.siteKey ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )
                          }
                          onClick={() =>
                            void handleCopyText(
                              `<script src="https://your-pingdesk-domain.com/widget.js" data-site="${site.siteKey}" async></script>`,
                              site.siteKey,
                              "کد نصب کپی شد",
                              "Install snippet copied",
                            )
                          }
                        >
                          {copiedKey === site.siteKey
                            ? t("کپی شد", "Copied")
                            : t("کپی کد نصب", "Copy Snippet")}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={
                            site.status === "ACTIVE" ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )
                          }
                          onClick={() =>
                            setSites((prev) =>
                              prev.map((s) =>
                                s.id === site.id
                                  ? { ...s, status: s.status === "ACTIVE" ? "PAUSED" : "ACTIVE" }
                                  : s,
                              ),
                            )
                          }
                        >
                          {site.status === "ACTIVE"
                            ? t("توقف موقت", "Pause")
                            : t("فعال‌سازی", "Activate")}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[var(--border-default)] pt-3">
                      <p className="text-xs font-semibold text-[var(--text-secondary)]">
                        {t(
                          "دامنه‌های مجاز (CSP frame-ancestors):",
                          "Allowed Domains (CSP frame-ancestors):",
                        )}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {site.domains.map((dom) => (
                          <span
                            key={dom}
                            dir="ltr"
                            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs"
                          >
                            {dom}
                            <button
                              type="button"
                              aria-label={t("حذف دامنه", "Remove domain")}
                              onClick={() =>
                                setSites((prev) =>
                                  prev.map((s) =>
                                    s.id === site.id
                                      ? { ...s, domains: s.domains.filter((x) => x !== dom) }
                                      : s,
                                  ),
                                )
                              }
                              className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--danger-fg)]"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex max-w-sm items-center gap-2 pt-1">
                        <input
                          type="text"
                          dir="ltr"
                          value={newDomainBySite[site.id] ?? ""}
                          onChange={(e) =>
                            setNewDomainBySite((prev) => ({ ...prev, [site.id]: e.target.value }))
                          }
                          placeholder="store.example.com"
                          className="h-8 flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 font-mono text-xs focus:border-[var(--primary-border)] focus:outline-none"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleAddDomain(site.id)}
                        >
                          {t("افزودن دامنه", "Add Domain")}
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ) : null}

          {/* 6. NOTIFICATIONS */}
          {activeTab === "notifications" ? (
            <div className="mx-auto max-w-4xl space-y-5">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-extrabold">
                  {t("مرکز اعلان‌ها", "Notifications Center")}
                </h1>
                {unreadNotifCount > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                    }
                  >
                    {t("علامت‌گذاری همه به‌عنوان خوانده‌شده", "Mark all as read")}
                  </Button>
                ) : null}
              </div>

              <div className="space-y-3">
                {notifications.map((n) => (
                  <Card
                    key={n.id}
                    elevated
                    className={[
                      "flex flex-wrap items-center justify-between gap-3 p-4",
                      !n.read ? "border-[var(--primary-soft-border)]" : "",
                    ].join(" ")}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {!n.read ? (
                          <span className="h-2 w-2 rounded-full bg-[var(--primary-bg)]" />
                        ) : null}
                        <p className="text-sm font-bold">{isFa ? n.titleFa : n.titleEn}</p>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {isFa ? n.bodyFa : n.bodyEn}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {isFa ? n.timeFa : n.timeEn}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)),
                        );
                        setActiveTab(n.targetTab);
                      }}
                    >
                      {t("مشاهده", "Open")}
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          ) : null}

          {/* 7. SETTINGS (Focused Preferences — Profile & Security live in dedicated Profile Page) */}
          {activeTab === "settings" ? (
            <div className="mx-auto max-w-5xl space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold">
                  {isAgentView
                    ? t("تنظیمات شخصی میز کار", "Personal Desk Preferences")
                    : t("تنظیمات ظاهر، اعلان و گردش‌کار", "Appearance, Alerts & Workflow Settings")}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t(
                    "تنظیمات کاربردی محیط کار شامل تم و زبان، کانال‌های اعلان و رفتار صندوق گفتگو. مدیریت هویت، شیفت کاری و امنیت حساب از صفحه پروفایل در هدر انجام می‌شود.",
                    "Practical workspace preferences for theme, language, notification channels, and inbox behavior. Identity, shift schedule, and account security live in your Profile page.",
                  )}
                </p>
              </div>

              {/* Focused Section Tabs (No duplicate Profile tab) */}
              <div className="flex flex-wrap gap-2 border-b border-[var(--border-default)] pb-3">
                {(
                  [
                    { id: "appearance", label: t("ظاهر و زبان", "Appearance & Language") },
                    { id: "notifications", label: t("اعلان‌ها و هشدارها", "Notifications") },
                    { id: "workflow", label: t("گردش‌کار گفتگو", "Inbox Workflow") },
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSettingsSection(sec.id)}
                    className={[
                      "cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-all",
                      settingsSection === sec.id
                        ? "bg-[var(--primary-bg)] text-white shadow-sm"
                        : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Appearance & Language */}
              {settingsSection === "appearance" ? (
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card elevated className="space-y-4 p-6">
                    <div>
                      <h2 className="text-sm font-bold">
                        {t("انتخاب تم رابط کاربری", "Interface Theme")}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {t(
                          "پالت رنگی Obsidian تیره (پیش‌فرض) یا حالت روشن را انتخاب کنید.",
                          "Choose between Obsidian Dark (default) and Crisp Light mode.",
                        )}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (theme !== "dark") toggleTheme();
                        }}
                        className={[
                          "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                          theme === "dark"
                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                        ].join(" ")}
                      >
                        <div className="mb-3 flex h-16 flex-col justify-between rounded-xl border border-white/10 bg-[#090B10] p-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-[#6366F1]" />
                            <span className="h-1.5 w-10 rounded bg-white/25" />
                          </div>
                          <div className="h-3 w-16 rounded bg-[#6366F1]/70" />
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1.5">
                            <Moon className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                            {t("حالت تیره", "Dark Mode")}
                          </span>
                          {theme === "dark" ? (
                            <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                          ) : null}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (theme !== "light") toggleTheme();
                        }}
                        className={[
                          "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                          theme === "light"
                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                        ].join(" ")}
                      >
                        <div className="mb-3 flex h-16 flex-col justify-between rounded-xl border border-slate-200 bg-white p-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-[#4F46E5]" />
                            <span className="h-1.5 w-10 rounded bg-slate-300" />
                          </div>
                          <div className="h-3 w-16 rounded bg-[#4F46E5]/80" />
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1.5">
                            <Sun className="h-3.5 w-3.5 text-amber-400" />
                            {t("حالت روشن", "Light Mode")}
                          </span>
                          {theme === "light" ? (
                            <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                          ) : null}
                        </div>
                      </button>
                    </div>
                  </Card>

                  <Card elevated className="space-y-4 p-6">
                    <div>
                      <h2 className="text-sm font-bold">
                        {t("زبان و جهت صفحه", "Language & Layout Direction")}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {t(
                          "تمام متون، نمودارها، تاریخ‌ها و جهت کل پنل فوراً هماهنگ می‌شود.",
                          "Synchronizes all labels, charts, numbers, and RTL/LTR layout instantaneously.",
                        )}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isFa) toggleLocale();
                        }}
                        className={[
                          "flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-3.5 text-start transition-all",
                          isFa
                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                        ].join(" ")}
                      >
                        <div className="flex items-center gap-3">
                          <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                          <div>
                            <p className="text-xs font-bold">فارسی (راست‌به‌چپ — RTL)</p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              فونت IRANSansX با اعداد فارسی
                            </p>
                          </div>
                        </div>
                        {isFa ? <Badge tone="primary">{t("فعال", "Active")}</Badge> : null}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isFa) toggleLocale();
                        }}
                        className={[
                          "flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-3.5 text-start transition-all",
                          !isFa
                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                        ].join(" ")}
                      >
                        <div className="flex items-center gap-3">
                          <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                          <div>
                            <p className="text-xs font-bold">English (Left-to-Right — LTR)</p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Full English workspace & metrics
                            </p>
                          </div>
                        </div>
                        {!isFa ? <Badge tone="primary">{t("فعال", "Active")}</Badge> : null}
                      </button>
                    </div>
                  </Card>
                </div>
              ) : null}

              {/* Tab 2: Notifications */}
              {settingsSection === "notifications" ? (
                <Card elevated className="max-w-2xl space-y-4 p-6">
                  <div>
                    <h2 className="text-sm font-bold">
                      {t("کانال‌های دریافت اعلان و هشدارها", "Notification Channels & Alerts")}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {t(
                        "انتخاب کنید کدام رویدادها با صدا، زنگوله هدر یا ایمیل به شما اطلاع داده شوند.",
                        "Choose which support events trigger sound alerts, header bell badges, or offline emails.",
                      )}
                    </p>
                  </div>
                  <Switch
                    checked={inAppPref}
                    onChange={setInAppPref}
                    label={t("اعلان‌های داخل برنامه (In-App)", "In-App Notifications")}
                    description={t(
                      "نمایش پیام‌های جدید و ارجاع گفتگو در زنگوله هدر",
                      "Show new messages and assignments in the header bell",
                    )}
                  />
                  <Switch
                    checked={soundAlertPref}
                    onChange={setSoundAlertPref}
                    label={t("صدای هشدار پیام جدید مشتری", "Incoming Message Sound")}
                    description={t(
                      "پخش صدای کوتاه هنگام ورود پیام جدید در گفتگوهای فعال شما",
                      "Play a subtle chime when a visitor sends a new message",
                    )}
                  />
                  <Switch
                    checked={emailPref}
                    onChange={setEmailPref}
                    label={t("اعلان ایمیلی هنگام آفلاین بودن", "Offline Email Alerts")}
                    description={t(
                      "ارسال ایمیل زمانی که آنلاین نیستید و گفتگویی به شما محول می‌شود",
                      "Send email alerts when offline and assigned a conversation",
                    )}
                  />
                  <Switch
                    checked={slaAlertPref}
                    onChange={setSlaAlertPref}
                    label={t("هشدار نقض زمان پاسخ SLA", "SLA Breach Warnings")}
                    description={t(
                      "هشدار فوری پیش از عبور از سقف ۶۰ ثانیه پاسخ اولیه",
                      "Alert immediately before crossing the 60-second SLA threshold",
                    )}
                  />
                  <Switch
                    checked={mentionPref}
                    onChange={setMentionPref}
                    label={t("منشن در یادداشت داخلی (@mention)", "Internal Note Mentions")}
                    description={t(
                      "اطلاع‌رسانی هنگام نام بردن شما در یادداشت‌های خصوصی تیم",
                      "Notify when teammates mention you inside private notes",
                    )}
                  />
                </Card>
              ) : null}

              {/* Tab 3: Inbox & Chat Workflow */}
              {settingsSection === "workflow" ? (
                <Card elevated className="max-w-2xl space-y-4 p-6">
                  <div>
                    <h2 className="text-sm font-bold">
                      {t("تنظیمات گردش‌کار صندوق گفتگو", "Live Inbox Workflow Preferences")}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {t(
                        "رفتار کادر ارسال پیام، پاسخ‌های آماده و نمایش وضعیت تایپ را مطابق عادت کاری خود تنظیم کنید.",
                        "Customize composer shortcuts, slash canned responses, and live typing behavior.",
                      )}
                    </p>
                  </div>
                  <Switch
                    checked={sendOnEnter}
                    onChange={(next) => {
                      setSendOnEnter(next);
                      pushToast({
                        title: next
                          ? t("ارسال با Enter فعال شد", "Enter-to-send enabled")
                          : t("ارسال با Ctrl+Enter فعال شد", "Ctrl+Enter to send enabled"),
                        variant: "info",
                      });
                    }}
                    label={t("ارسال سریع پیام با کلید Enter", "Send Message on Enter")}
                    description={t(
                      "در حالت غیرفعال، Enter خط جدید ایجاد می‌کند و پیام با Ctrl+Enter ارسال می‌شود.",
                      "When disabled, Enter inserts a newline and Ctrl+Enter sends the message.",
                    )}
                  />
                  <Switch
                    checked={slashMacrosEnabled}
                    onChange={setSlashMacrosEnabled}
                    label={t("فعال‌سازی پاسخ‌های آماده با «/»", "Enable Slash (/) Canned Macros")}
                    description={t(
                      "با تایپ کاراکتر / در ابتدای پیام، لیست پاسخ‌های آماده سریع باز می‌شود.",
                      "Type / at the start of a reply to insert saved quick-response macros.",
                    )}
                  />
                  <Switch
                    checked={typingIndicatorPref}
                    onChange={setTypingIndicatorPref}
                    label={t("نمایش وضعیت «در حال نوشتن» به مشتری", "Show Typing Indicator")}
                    description={t(
                      "به بازدیدکننده نشان می‌دهد که کارشناس در حال پاسخ‌گویی است.",
                      "Let visitors see live typing feedback while you compose a reply.",
                    )}
                  />
                  <Switch
                    checked={autoAdvanceResolvedPref}
                    onChange={setAutoAdvanceResolvedPref}
                    label={t(
                      "باز شدن خودکار گفتگوی بعدی پس از حل‌وفصل",
                      "Auto-Advance After Resolve",
                    )}
                    description={t(
                      "پس از تغییر وضعیت گفتگو به «حل‌شده»، به‌صورت خودکار به گفتگوی باز بعدی بروید.",
                      "Automatically focus the next open conversation after resolving the current one.",
                    )}
                  />
                </Card>
              ) : null}
            </div>
          ) : null}
          {/* 8. DEDICATED PROFILE PAGE (Demo Sandbox) */}
          {activeTab === "profile" ? (
            <DemoProfileView
              isAgentView={isAgentView}
              availability={agentAvailability}
              onChangeAvailability={setAgentAvailability}
              displayName={displayedProfileName}
              onChangeDisplayName={(v) => {
                setDemoProfileNameEdited(true);
                setDemoProfileName(v);
              }}
              avatarDataUrl={demoAvatarDataUrl}
              onChangeAvatarDataUrl={setDemoAvatarDataUrl}
              jobTitle={demoProfileJobTitle}
              onChangeJobTitle={setDemoProfileJobTitle}
              bio={demoProfileBio}
              onChangeBio={setDemoProfileBio}
              onBackToDashboard={() => setActiveTab("overview")}
            />
          ) : null}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label={t("منوی موبایل پنل دمو", "Mobile demo navigation")}
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-default)] bg-[var(--bg-sidebar)]/95 px-2 py-2 backdrop-blur-md lg:hidden"
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={[
                  "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-semibold",
                  active ? "text-[var(--primary-soft-fg)]" : "text-[var(--text-muted)]",
                ].join(" ")}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-[58px] truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
