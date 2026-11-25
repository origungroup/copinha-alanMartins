import { PageHeader } from "@/components/features/common/page-header";
import { EmptyState } from "@/components/features/common/empty-state";

interface ComingSoonProps {
  title: string;
  description: string;
  phase: number;
}

/** Placeholder das telas que serão implementadas nas próximas fases. */
export function ComingSoon({ title, description, phase }: ComingSoonProps) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState title="Em construção" description={`Esta tela será disponibilizada em breve (fase ${phase}).`} />
    </>
  );
}
