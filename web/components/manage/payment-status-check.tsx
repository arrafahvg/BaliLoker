"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n/context";

/**
 * "Check Payment Status" button for /manage/job/[token] (spec §6, §77).
 *
 * Asks the gateway to re-check the payment and, if it actually settled, settles
 * it locally (job → PENDING_REVIEW) — then refreshes the server-rendered page so
 * the status card and payment panel show the newest state. This is the manual
 * fallback for a webhook that arrived late or was lost.
 */
export default function PaymentStatusCheck({ token }: { token: string }) {
  const { t } = useLang();
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);

  const check = async () => {
    if (working) return;
    setWorking(true);
    setError(false);
    try {
      const res = await fetch(`/api/manage/${token}/payment/status`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("CHECK_FAILED");
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={check}
        disabled={working}
        className="gap-1.5 rounded-full"
      >
        {working ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" />
        )}
        {working ? t("manage_check_payment_working") : t("manage_check_payment")}
      </Button>
      {error ? (
        <p className="text-xs text-destructive">{t("manage_check_payment_error")}</p>
      ) : null}
    </div>
  );
}