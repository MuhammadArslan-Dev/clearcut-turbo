"use client";

import { useState } from "react";
import Button from "@clearcut/ui/button";
import MainInput from "@clearcut/ui/main-input";
import Text from "@clearcut/ui/text";
import { CustomBottomSheet, CustomModal } from "@clearcut/ui/modals-bottom-sheet";
import { useIsMobile } from "@clearcut/hooks/use-is-mobile";
import { getPhoneValidationError, normalizeIndianMobileInput } from "@clearcut/auth/validators";
import type { Locale } from "@/lib/i18n/config";
import { pick } from "@/lib/data/htetPapers";
import { HTET_COPY } from "./htetPaperCopy";

// Download buttons of a paper page plus the "Verify to download" sheet
// (design 3b). Screen only for now (phase 185): the OTP send, the 5-downloads
// counter and the PDF itself arrive with the backend phase, so a valid number
// only shows that downloads are not open yet and sends nothing anywhere.
export default function HtetDownloadActions({ locale, subtitle }: { locale: Locale; subtitle: string }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState<{ text: string; tone: "error" | "info" } | null>(null);
  const isMobile = useIsMobile();
  const Container = isMobile ? CustomBottomSheet : CustomModal;
  const copy = HTET_COPY;

  const close = () => {
    setOpen(false);
    setMessage(null);
  };

  // Both send buttons behave the same until the backend exists.
  const send = () => {
    if (getPhoneValidationError(phone)) {
      setMessage({ text: pick(copy.otp.invalid, locale), tone: "error" });
      return;
    }
    setMessage({ text: pick(copy.otp.soon, locale), tone: "info" });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Button variant="solid" size="lg" rounded="50px" fullWidth onClick={() => setOpen(true)}>
        {pick(copy.paper.downloadPaper, locale)}
      </Button>
      <Button variant="outlined" size="lg" rounded="50px" fullWidth onClick={() => setOpen(true)}>
        {pick(copy.paper.downloadKey, locale)}
      </Button>
      <Text as="p" variant="body-small" color="gray-muted" className="text-center">
        {pick(copy.paper.freeNote, locale)}
      </Text>

      <Container isOpen={open} onClose={close} isHeader title={pick(copy.otp.heading, locale)} subtitle={subtitle} accessible>
        <div className="space-y-3 p-4">
          <MainInput
            appearance="outlined"
            inputType="phone"
            label={pick(copy.otp.mobile, locale)}
            placeholder={pick(copy.otp.placeholder, locale)}
            inputPrefix="+91"
            value={phone}
            normalizeValue={normalizeIndianMobileInput}
            focusOnTap
            onChange={(e) => {
              setPhone(e.target.value);
              setMessage(null);
            }}
          />
          {message && (
            <Text as="p" variant="body-small" color="gray-muted" role={message.tone === "error" ? "alert" : "status"}>
              {message.text}
            </Text>
          )}
          <Button variant="solid" size="lg" rounded="50px" fullWidth onClick={send}>
            {pick(copy.otp.whatsapp, locale)}
          </Button>
          <Button variant="outlined" size="lg" rounded="50px" fullWidth onClick={send}>
            {pick(copy.otp.sms, locale)}
          </Button>
          <Text as="p" variant="body-small" color="gray-muted" className="text-center">
            {pick(copy.otp.left, locale)}
          </Text>
          <Button variant="plain" size="md" fullWidth onClick={close}>
            {pick(copy.otp.notNow, locale)}
          </Button>
        </div>
      </Container>
    </div>
  );
}
