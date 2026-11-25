import { LogOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/admin/(auth)/actions";
import { requireAdmin } from "@/server/auth/require-admin";

export async function AdminUserMenu() {
  const admin = await requireAdmin();

  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline" title={admin.email}>
        {admin.name}
      </span>
      <form action={signOutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOutIcon data-icon="inline-start" />
          Sair
        </Button>
      </form>
    </div>
  );
}
