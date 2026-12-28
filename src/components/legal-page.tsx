// The Privacy Policy and the Terms (lib/legal), as pages.
import { PageHeader, SectionLabel } from "@/components/ui";
import type { Legal } from "@/lib/legal";

export function LegalPage({ doc }: { doc: Legal }) {
  return (
    <main>
      <PageHeader title={doc.title} back="/about" />
      <article className="space-y-7 p-5 text-sm leading-relaxed">
        <p>{doc.intro}</p>
        {doc.sections.map((section) => (
          <section key={section.title} className="space-y-2">
            <SectionLabel>{section.title}</SectionLabel>
            {section.body.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
        <p className="text-xs text-muted">Last changed {doc.updated}.</p>
      </article>
    </main>
  );
}
