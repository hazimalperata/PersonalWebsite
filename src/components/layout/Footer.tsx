import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";

export function Footer() {
  const t = useTranslations("footer");
  return (
    <footer className="relative z-10 border-t border-hair py-10">
      <Container className="tn-mono text-fg-2">
        <p>{t("rights", { year: new Date().getFullYear() })}</p>
      </Container>
    </footer>
  );
}
