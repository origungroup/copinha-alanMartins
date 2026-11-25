import type { Metadata } from "next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LegalDocument } from "@/components/features/common/legal-document";
import { TERMS_VERSION } from "@/config/legal";

export const metadata: Metadata = { title: "Termos de uso" };

// TEXTO PROVISÓRIO — substituir pelo texto definitivo revisado pela organização/jurídico.
// Ao alterar o conteúdo, atualize TERMS_VERSION em src/config/legal.ts.
export default function TermosPage() {
  return (
    <LegalDocument title="Termos de uso" version={TERMS_VERSION}>
      <Alert>
        <AlertDescription>Texto provisório, sujeito a revisão pela organização.</AlertDescription>
      </Alert>
      <h2>1. Objeto</h2>
      <p>
        Este sistema permite o cadastro de atletas, a inscrição em competições de Jiu-Jitsu, a consulta pública da
        checagem de atletas e o pagamento das inscrições.
      </p>
      <h2>2. Responsabilidades do atleta</h2>
      <ul>
        <li>Informar dados verdadeiros e mantê-los atualizados.</li>
        <li>Respeitar o edital e o regulamento de cada competição.</li>
        <li>Quando menor de idade, ter a participação autorizada pelo responsável legal.</li>
      </ul>
      <h2>3. Inscrições e pagamentos</h2>
      <p>
        A inscrição só é confirmada após a compensação do pagamento. Prazos, valores e regras de cancelamento seguem o
        edital de cada evento.
      </p>
      <h2>4. Exibição pública</h2>
      <p>
        Na checagem de atletas são exibidos publicamente nome, academia, faixa, categoria, peso e status da inscrição.
        CPF, e-mail, telefone e data de nascimento nunca são exibidos publicamente.
      </p>
    </LegalDocument>
  );
}
