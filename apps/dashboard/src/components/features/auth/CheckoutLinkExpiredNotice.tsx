"use client";

import Button from "@clearcut/ui/button";
import { Card } from "@clearcut/ui/card";
import Text from "@clearcut/ui/text";
import { useTranslations } from "next-intl";

/**
 * A checkout link (`?lc=`) that could not be exchanged: calm message + Sign in (phase 147b).
 * Presentational; same card shape as SlowLoadNotice. Sign-in is the normal flow on the
 * marketing host (it has no return-URL parameter, so after login the learner lands on the dashboard).
 */
export default function CheckoutLinkExpiredNotice() {
  const t = useTranslations("payment.checkoutLink");

  return (
    <Card bgcolor="white" border="border-gray-200" padding="16px" borderRadius={12} className="!h-auto !min-h-0 w-full max-w-[480px]">
      <div role="alert" className="flex flex-col gap-2 min-w-0">
        <Text as="p" variant="body-medium" weight="semibold" color="gray-normal">
          {t("title")}
        </Text>
        <Text as="p" variant="body-small" color="gray-muted">
          {t("body")}
        </Text>
        <div>
          <Button variant="solid" color="primary" size="lg" onClick={() => window.location.assign("https://clearcutoff.in")}>
            {t("signIn")}
          </Button>
        </div>
      </div>
    </Card>
  );
}
