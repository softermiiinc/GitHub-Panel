"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { GitBranch, Users, Shield, ScrollText, Lock, AlertCircle } from "lucide-react";

const ORG_NAME = process.env.NEXT_PUBLIC_GITHUB_ORG || "your organization";

const ERROR_MESSAGES: Record<string, string> = {
  Configuration: "Authentication is misconfigured. Contact your administrator.",
  AccessDenied: "You are not authorized to access this panel. Contact your organization admin.",
  Default: "Sign-in failed. Please try again.",
};

const FEATURES = [
  { icon: Users, label: "Team Management" },
  { icon: Shield, label: "Access Control" },
  { icon: ScrollText, label: "Audit Trail" },
];

function LoginError() {
  const searchParams = useSearchParams();
  const errorType = searchParams.get("error");
  const errorMessage = errorType ? (ERROR_MESSAGES[errorType] || ERROR_MESSAGES.Default) : null;

  if (!errorMessage) return null;

  return (
    <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-danger-200 dark:border-danger-900 bg-danger-50 dark:bg-danger-950 px-4 py-3 text-sm text-danger-700 dark:text-danger-500">
      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
      <span>{errorMessage}</span>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center px-4 bg-sapphire-800 overflow-hidden">

      <div className="relative w-full max-w-sm animate-fade-in-up-fast">
        <div className="rounded-2xl bg-white dark:bg-sapphire-900 p-8 shadow-xl border border-warm-200/10 dark:border-sapphire-700/30">
          {/* Error */}
          <Suspense>
            <LoginError />
          </Suspense>

          {/* Logo */}
          <div className="text-center space-y-3 mb-8">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-brand-500 flex items-center justify-center">
              <GitBranch className="h-7 w-7 text-sapphire-800" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-sapphire-800 dark:text-white">GitPanel</h1>
              <p className="text-sm text-warm-600 dark:text-sapphire-300 mt-1">
                Manage <span className="font-medium">{ORG_NAME}</span>
              </p>
            </div>
          </div>

          {/* Sign In Button */}
          <div>
            <Button
              variant="brand"
              className="w-full h-11 text-sm-tight"
              onClick={() => signIn("github", { callbackUrl: "/dashboard" })}
            >
              Continue with GitHub
            </Button>
          </div>

          {/* Security badge */}
          <div className="mt-3 flex items-center justify-center gap-1.5 text-2xs text-warm-400 dark:text-sapphire-400">
            <Lock className="h-3 w-3" />
            Secured with GitHub OAuth
          </div>

          {/* Feature highlights */}
          <div className="mt-6 pt-5 border-t border-warm-200/60 dark:border-sapphire-700/40">
            <div className="flex justify-center gap-6">
              {FEATURES.map((f) => (
                <div key={f.label} className="flex flex-col items-center gap-1.5">
                  <div className="h-8 w-8 rounded-lg bg-sapphire-50 dark:bg-sapphire-800/50 flex items-center justify-center">
                    <f.icon className="h-4 w-4 text-sapphire-500 dark:text-sapphire-300" />
                  </div>
                  <span className="text-2xs text-warm-500 dark:text-sapphire-300 font-medium">{f.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-2xs text-sapphire-400/60 mt-6">
          Only authorized organization members can access this panel
        </p>
      </div>

    </div>
  );
}
