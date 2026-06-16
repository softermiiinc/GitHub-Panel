import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GitBranch, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-warm-50 dark:bg-sapphire-950 px-4">
      <div className="text-center max-w-sm">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-brand-500 flex items-center justify-center mb-6">
          <GitBranch className="h-7 w-7 text-sapphire-800" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-sapphire-800 dark:text-warm-100 mb-2">
          Page not found
        </h1>
        <p className="text-sm text-warm-500 dark:text-sapphire-300 mb-6 text-pretty">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Button asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
