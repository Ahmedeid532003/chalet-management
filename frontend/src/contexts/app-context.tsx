"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { formatCurrency, formatNumber } from "@/lib/utils";

interface AppContextType {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  closeSidebar: () => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  hideMoney: boolean;
  toggleHideMoney: () => void;
  formatMoney: (amount: number | string) => string;
  formatNumber: (value: number | string, options?: Intl.NumberFormatOptions) => string;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [hideMoney, setHideMoney] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const syncSidebar = () => setSidebarOpen(mediaQuery.matches);

    syncSidebar();
    mediaQuery.addEventListener("change", syncSidebar);
    return () => mediaQuery.removeEventListener("change", syncSidebar);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  const toggleHideMoney = useCallback(() => {
    setHideMoney((prev) => !prev);
  }, []);

  const formatMoney = useCallback((amount: number | string) => {
    if (hideMoney) return "••••";
    return formatCurrency(amount);
  }, [hideMoney]);

  return (
    <AppContext.Provider value={{ sidebarOpen, toggleSidebar, closeSidebar, globalSearch, setGlobalSearch, hideMoney, toggleHideMoney, formatMoney, formatNumber }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
}
