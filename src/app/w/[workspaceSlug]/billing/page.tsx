import React from "react";
import { CreditCard, Info } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Badge, Breadcrumb, Card, Progress } from "@/components/ui/DataDisplay";

export default async function WorkspaceBillingPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;

  return (
    <DashboardShell workspaceSlug={workspaceSlug}>
      <div className="space-y-6">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: "اشتراک و مصرف" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">اشتراک و مصرف منابع فضای کاری</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            معماری جداول <code className="font-mono">subscription_plans</code>،{" "}
            <code className="font-mono">workspace_subscriptions</code> و{" "}
            <code className="font-mono">usage_records</code> برای اتصال به درگاه پرداخت واقعی آماده
            است.
          </p>
        </div>

        <Card elevated className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold">پلن فعلی: FREE (شروع رایگان)</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  تا ۲ سایت، ۳ پشتیبان هم‌زمان و ۵۰۰ گفتگوی ماهانه
                </p>
              </div>
            </div>
            <Badge tone="success" dot>
              ACTIVE
            </Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Progress label="سایت‌های فعال (۲ از ۲)" value={100} tone="warning" />
            <Progress label="اعضای تیم (۳ از ۳)" value={100} tone="primary" />
            <Progress label="گفتگوهای ماهانه (۱۴۸ از ۵۰۰)" value={30} tone="success" />
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] p-3.5 text-xs text-[var(--info-fg)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              در این نسخه هیچ درگاه پرداخت صوری (Fake Payment) قرار داده نشده است؛ ارتقای پلن به PRO
              / ENTERPRISE پس از اتصال وب‌هوک درگاه پرداخت رسمی فعال می‌شود.
            </span>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
