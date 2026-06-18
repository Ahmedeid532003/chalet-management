"use client";

import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { useApp } from "@/contexts/app-context";
import { cn } from "@/lib/utils";
import { FloatingCalculator } from "@/components/shared/floating-calculator";

export function MainLayout({ children }: { children: React.ReactNode }) {
  const { sidebarOpen } = useApp();

  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className={cn("transition-all duration-300", sidebarOpen ? "lg:mr-64" : "lg:mr-20")}>
        <Header />
        <main className="p-3 sm:p-6 animate-fade-in">{children}</main>
      </div>
      <FloatingCalculator />
    </div>
  );
}
