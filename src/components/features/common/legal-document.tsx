import type { ReactNode } from "react";
import { PageHeader } from "@/components/features/common/page-header";

export function LegalDocument({ title, version, children }: { title: string; version: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl">
      <PageHeader title={title} description={`Versão ${version}`} />
      <div className="space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}
