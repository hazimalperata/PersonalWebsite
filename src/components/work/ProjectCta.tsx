import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { profile } from "@/data/profile";

/**
 * One quiet line at the end of a station page, above the next stop: a visitor who has just seen the work and
 * thinks "I need something like this" gets a way to say so. A mailto whose subject names the project. The line
 * colour comes from the page (`--lc`); the text itself stays in ink so it is readable on every line.
 */
export async function ProjectCta({ title }: { title: string }) {
  const t = await getTranslations("project.cta");
  const subject = t("subject", { project: title });
  const href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}`;
  return (
    <div className="st-cta">
      <Container>
        <p className="st-cta-p">
          <span>{t("ask")}</span>
          <a className="st-cta-link" href={href}>
            {t("link")}
            <span className="st-cta-go" aria-hidden="true">
              →
            </span>
          </a>
        </p>
      </Container>
    </div>
  );
}
