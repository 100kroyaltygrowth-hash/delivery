import { useEffect, useState } from "react";
import { Link, Routes, Route, NavLink, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  UtensilsCrossed,
  MapPin,
  Link2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MenuManagement } from "./MenuManagement";
import { LogisticsManagement } from "./LogisticsManagement";
import { LinkGenerator } from "./LinkGenerator";
import { AdminOverview } from "./AdminOverview";

const ADMIN_PASSWORD = (import.meta.env.VITE_ADMIN_PASSWORD as string) || "admin";
const AUTH_KEY = "delivery_admin_auth";

export default function AdminPortal() {
  const [authed, setAuthed] = useState<boolean>(() => sessionStorage.getItem(AUTH_KEY) === "1");

  if (!authed) {
    return <Login onSuccess={() => setAuthed(true)} />;
  }
  return <AdminShell onLogout={() => {
    sessionStorage.removeItem(AUTH_KEY);
    setAuthed(false);
  }} />;
}

function Login({ onSuccess }: { onSuccess: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw === ADMIN_PASSWORD) {
      sessionStorage.setItem(AUTH_KEY, "1");
      onSuccess();
    } else {
      setErr("Incorrect password.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="h-10 w-10 rounded-md bg-primary/15 text-primary flex items-center justify-center mb-2">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <CardTitle>Admin sign in</CardTitle>
          <CardDescription>
            Enter the admin password to manage menu, logistics, and group links.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label htmlFor="pw">Password</Label>
              <Input
                id="pw"
                type="password"
                autoFocus
                className="mt-1.5"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
            </div>
            {err && <div className="text-xs text-destructive">{err}</div>}
            <Button type="submit" className="w-full">
              Sign in
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Set <code className="font-mono">VITE_ADMIN_PASSWORD</code> to override the default.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminShell({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-border bg-card/40 backdrop-blur sticky top-0 z-30">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between max-w-7xl">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <LayoutDashboard className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-semibold leading-tight">Admin</div>
              <div className="text-xs text-muted-foreground font-mono">/admin</div>
            </div>
          </Link>
          <Button variant="ghost" size="sm" onClick={onLogout} className="gap-2">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-7xl flex-1 flex gap-6">
        <nav className="w-48 shrink-0 hidden md:block">
          <NavItem to="overview" icon={LayoutDashboard} label="Overview" />
          <NavItem to="menu" icon={UtensilsCrossed} label="Menu" />
          <NavItem to="logistics" icon={MapPin} label="Logistics" />
          <NavItem to="links" icon={Link2} label="Group links" />
        </nav>

        <main className="flex-1 min-w-0">
          <Routes>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverview />} />
            <Route path="menu" element={<MenuManagement />} />
            <Route path="logistics" element={<LogisticsManagement />} />
            <Route path="links" element={<LinkGenerator />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function NavItem({
  to,
  icon: Icon,
  label,
}: {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors mb-1",
          isActive
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )
      }
    >
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  );
}
