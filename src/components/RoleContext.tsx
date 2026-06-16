"use client";

import { createContext, useContext, useEffect, useState } from "react";

type PanelRole = "owner" | "admin" | "viewer";

interface RoleContextValue {
  role: PanelRole;
  isOwner: boolean;
  isAdmin: boolean; // admin OR owner
  isViewer: boolean;
  canViewBilling: boolean;
  loading: boolean;
  orgLogin: string;
}

const RoleContext = createContext<RoleContextValue>({
  role: "viewer",
  isOwner: false,
  isAdmin: false,
  isViewer: true,
  canViewBilling: false,
  loading: true,
  orgLogin: "",
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<PanelRole>("viewer");
  const [orgLogin, setOrgLogin] = useState("");
  const [canViewBilling, setCanViewBilling] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRole() {
      try {
        const res = await fetch("/api/me");
        if (res.ok) {
          const data = await res.json();
          setRole(data.role);
          if (data.orgLogin) setOrgLogin(data.orgLogin);
          setCanViewBilling(Boolean(data.canViewBilling));
        }
      } catch {
        // default to viewer on error
      } finally {
        setLoading(false);
      }
    }
    fetchRole();
  }, []);

  return (
    <RoleContext.Provider
      value={{
        role,
        isOwner: role === "owner",
        isAdmin: role === "admin" || role === "owner",
        isViewer: role === "viewer",
        canViewBilling,
        loading,
        orgLogin,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  return useContext(RoleContext);
}
