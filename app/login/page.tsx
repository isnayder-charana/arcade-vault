import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, type AuthTab } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Acceso · Arcade Vault",
};

// `searchParams` is request data: it is read inside <Suspense> so the rest of
// the page can still be prerendered as the static shell (cacheComponents).
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}

function AuthSkeleton() {
  return (
    <div className="av-auth-wrap" aria-busy="true">
      <div className="auth-card"></div>
    </div>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { modo } = await searchParams;
  const initialTab: AuthTab = modo === "registro" ? "up" : "in";
  return <AuthForm initialTab={initialTab} />;
}
