export interface NavItem {
  href: string;
  label: string;
}

export const PUBLIC_NAV: readonly NavItem[] = [
  { href: "/inscricao", label: "Inscrição" },
  { href: "/checagem", label: "Checagem" },
  { href: "/pagamento", label: "Pagamento" },
  { href: "/meus-dados", label: "Meus dados" },
  { href: "/cadastro", label: "Cadastro" },
];

export const ADMIN_NAV: readonly NavItem[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/eventos", label: "Eventos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/inscricoes", label: "Inscrições" },
  { href: "/admin/atletas", label: "Atletas" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/auditoria", label: "Auditoria" },
];
