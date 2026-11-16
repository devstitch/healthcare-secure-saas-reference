import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>SecureFlow client portal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {params.expired === "1" ? (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm" role="status">
              Your session expired
            </p>
          ) : null}
          <LoginForm />
          <p className="text-sm text-muted-foreground">
            No account?{" "}
            <Link className="underline" href="/register">
              Register
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
