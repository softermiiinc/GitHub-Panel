import { Sidebar } from "@/components/Sidebar";
import { RoleProvider } from "@/components/RoleContext";
import { ToastProvider } from "@/components/Toast";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleProvider>
      <ToastProvider>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-brand-500 focus:text-sapphire-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">
          Skip to content
        </a>
        <div className="flex h-dvh">
          <Sidebar />
          <main id="main-content" className="flex-1 overflow-auto p-4 pt-16 md:p-8 md:pt-8">{children}</main>
        </div>
        <CommandPalette />
        <KeyboardShortcuts />
      </ToastProvider>
    </RoleProvider>
  );
}
