import { SUPPORT_PHONE, SUPPORT_WHATSAPP } from "@/lib/support";
import React, { useMemo, useCallback } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { CustomBottomSheet, CustomModal } from "../modals-bottom-sheet";
import { useTranslations } from "next-intl";
import { CrossIcon, PhoneIcon, WhatsappIcon } from "@/components/ui/icons";
import { ChevronRight } from "lucide-react";
import { useModalStore } from "@/store/modal/useModalStore";
import { AnimatePresence } from "framer-motion";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";

interface ContactUsModalProps {
  phoneNumber?: string; // e.g. "+919999999999"
  whatsappNumber?: string; // optional: falls back to phoneNumber if not provided
  defaultWhatsappMessage?: string;
}

export default function ContactUsModal({
  phoneNumber = SUPPORT_PHONE,
  whatsappNumber = SUPPORT_WHATSAPP,
  defaultWhatsappMessage = "Hi, I need help.",
}: ContactUsModalProps) {
  const isMobile = useIsMobile();
  const support = useTranslations("modals.support");
const { isOpen, closeModal, stack } = useModalStore();
  const active = stack[stack.length - 1];
  /* ---------------------------------- container (stable) ---------------------------------- */
  const Container = useMemo(
    () => (isMobile ? BottomSheet : Modal),
    [isMobile]
  );

  /* ---------------------------------- normalized values ---------------------------------- */
  const normalizedPhone = useMemo(
    () => phoneNumber.trim(),
    [phoneNumber]
  );

  const normalizedWhatsApp = useMemo(
    () =>
      (whatsappNumber || phoneNumber || "").replace(/[^\d]/g, ""),
    [whatsappNumber, phoneNumber]
  );

  /* ---------------------------------- handlers ---------------------------------- */
  const handleCallClick = useCallback(() => {
    if (!normalizedPhone || typeof window === "undefined") return;
    window.location.href = `tel:${normalizedPhone}`;
    closeModal("helpsport");
  }, [normalizedPhone, closeModal]);

  const handleWhatsAppClick = useCallback(() => {
    if (!normalizedWhatsApp || typeof window === "undefined") return;
    const encodedMessage = encodeURIComponent(defaultWhatsappMessage);
    const url = `https://wa.me/${normalizedWhatsApp}?text=${encodedMessage}`;
    window.open(url, "_blank");
    closeModal("helpsport");
  }, [normalizedWhatsApp, defaultWhatsappMessage, closeModal]);

  /* ---------------------------------- options (memoized) ---------------------------------- */
  const options = useMemo(
    () => [
      {
        id: "phone",
        Icon: PhoneIcon,
        tint: "var(--color-primary-bg-soft)",
        ink: "var(--color-brand)",
        title: support("callUs.title"),
        subtitle: support("callUs.subtitle"),
        onClick: handleCallClick,
      },
      {
        id: "whatsapp",
        Icon: WhatsappIcon,
        tint: "var(--color-success-bg-soft)",
        ink: "var(--color-success-strong)",
        title: support("chatUs.title"),
        subtitle: support("chatUs.subtitle"),
        onClick: handleWhatsAppClick,
      },
    ],
    [support, handleCallClick, handleWhatsAppClick]
  );

  /* ---------------------------------- render ---------------------------------- */
  return (
    <AnimatePresence>
      {isOpen && active === "helpsport" && (
        <Container
          maxWidth="md:max-w-[360px]"
          isHeader={false}
          title={support("title")}
          isOpen={isOpen}
          onClose={() => closeModal("helpsport")}
        >
          <div className="px-4 py-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h6 className="heading-medium !font-bold">
                {support("title")}
              </h6>
              <button
                type="button"
                className="cursor-pointer"
                onClick={() => closeModal("helpsport")}
                aria-label="Close"
              >
                <CrossIcon />
              </button>
            </div>

            {/* Design A (ChatGPT, picked 2026-12-10): white 8px cards, a soft round icon badge, title + grey line, chevron. */}
            <div className="flex flex-col gap-3">
              {options.map(({ id, Icon, tint, ink, title, subtitle, onClick }) => (
                <button
                  key={id}
                  type="button"
                  onClick={onClick}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-[8px] border border-[var(--surface-border-gray-subtle)] bg-white px-3 py-3 text-left transition hover:border-[var(--color-primary-subtle)] active:bg-[var(--background-gray-subtle)]"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full" style={{ backgroundColor: tint }} aria-hidden="true">
                    <Icon color={ink} size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block body-large !font-bold text-surface-gray-normal">{title}</span>
                    <span className="block body-medium !font-normal text-surface-gray-muted">{subtitle}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </Container>
      )}
    </AnimatePresence>
  );
}
