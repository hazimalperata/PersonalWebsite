import { useTranslations } from "next-intl";

export function SkipLink() {
  const t = useTranslations("nav");
  return (
    <a href="#content" className="tn-skip">
      {t("skip")}
    </a>
  );
}
