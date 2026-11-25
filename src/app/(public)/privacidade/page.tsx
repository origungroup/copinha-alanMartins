import type { Metadata } from "next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LegalDocument } from "@/components/features/common/legal-document";
import { PRIVACY_VERSION } from "@/config/legal";

export const metadata: Metadata = { title: "Política de privacidade" };

// TEXTO PROVISÓRIO — substituir pelo texto definitivo revisado pela organização/jurídico.
// Ao alterar o conteúdo, atualize PRIVACY_VERSION em src/config/legal.ts.
export default function PrivacidadePage() {
  return (
    <LegalDocument title="Política de privacidade" version={PRIVACY_VERSION}>
      <Alert>
        <AlertDescription>Texto provisório, sujeito a revisão pela organização.</AlertDescription>
      </Alert>
      <h2>1. Dados coletados</h2>
      <p>
        CPF, nome, e-mail, telefone, cidade, estado, data de nascimento, sexo, academia, faixa e peso do atleta e, para
        menores de idade, nome e CPF do responsável legal.
      </p>
      <h2>2. Finalidade</h2>
      <ul>
        <li>Identificar o atleta e evitar cadastros duplicados.</li>
        <li>Enquadrar o atleta na categoria de idade, faixa e peso corretos.</li>
        <li>Processar inscrições e pagamentos e comunicar informações do evento.</li>
      </ul>
      <h2>3. Compartilhamento e exibição</h2>
      <p>
        Nome, academia, faixa, categoria, peso e status da inscrição aparecem na checagem pública. Os demais dados são
        de acesso restrito à organização.
      </p>
      <h2>4. Direitos do titular</h2>
      <p>
        Você pode solicitar acesso, correção ou exclusão dos seus dados entrando em contato com a organização, nos termos
        da Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
      </p>
    </LegalDocument>
  );
}
