import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";

async function UserMenu() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <div className="flex items-center gap-4 text-sm text-zinc-500">
      <span className="hidden sm:inline">{user.email}</span>
      <form action={signOut}>
        <button className="hover:text-zinc-900">Salir</button>
      </form>
    </div>
  );
}

export default function DashLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <span className="font-semibold text-zinc-900">Koratti</span>
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
