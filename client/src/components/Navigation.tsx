import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Home,
  Shield,
  BarChart3,
  CreditCard,
  Users,
  LogOut,
  Menu,
  Settings,
  FileText,
  Activity,
  File
} from "lucide-react";

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface NavigationProps {
  userType: "user" | "admin";
  currentSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  userName?: string;
}

export default function Navigation({
  userType,
  currentSection,
  onSectionChange,
  onLogout,
  userName = "User",
}: NavigationProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // base nav items (renamed "users" -> "team")
  const navItems: NavigationItem[] = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "fraud-detection", label: "Fraud Detection", icon: Shield, badge: "AI" },
    { id: "team", label: "Our Team", icon: Users }, // <--- changed id + label
    { id: "settings", label: "Settings", icon: Settings },
  ];

  // Add "My Purchases" for non-admin users (so they can see their own orders)
  if (userType !== "admin") {
    const insertIndex = 1; // after Dashboard
    navItems.splice(insertIndex, 0, { id: "my-purchases", label: "My Purchases", icon: CreditCard });
  }

  // dashboard quick links (admin-only)
  const quickLinks: NavigationItem[] = [
    { id: "flagged-orders", label: "Flagged / Suspicious Orders", icon: FileText },
    { id: "customers", label: "Customers", icon: Users },
    { id: "recent-activity", label: "Recent Activity", icon: Activity },
    { id: "orders", label: "Orders", icon: File },
  ];

  const NavItem = ({ id, label, Icon, badge }: { id: string; label: string; Icon: any; badge?: string }) => {
    const active = currentSection === id;
    return (
      <button
        type="button"
        onClick={() => onSectionChange(id)}
        className={`w-full text-left flex items-center gap-3 px-3 py-2 rounded ${active ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"}`}
      >
        <Icon className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm">{label}</span>
        {badge && <Badge variant="secondary" className="ml-auto text-xs">{badge}</Badge>}
      </button>
    );
  };

  return (
    <>
      <nav className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r">
        <div className="flex items-center gap-3 p-6 border-b">
          <Shield className="h-8 w-8 text-primary" />
          <div>
            <h1 className="font-bold text-lg">Giftnix AI</h1>
            <p className="text-xs text-muted-foreground">{userType === "admin" ? "Admin Portal" : "User Portal"}</p>
          </div>
        </div>

        <div className="p-4 space-y-2 flex-1 overflow-auto">
          {navItems.map((it) => (
            <NavItem key={it.id} id={it.id} label={it.label} Icon={it.icon} badge={it.badge} />
          ))}

          {userType === "admin" && (
            <div className="mt-4">
              <div className="text-xs text-muted-foreground px-3 mb-2">Dashboard Quick Links</div>
              <div className="space-y-1 px-1">
                {quickLinks.map((ql) => (
                  <NavItem key={ql.id} id={ql.id} label={ql.label} Icon={ql.icon} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t">
          <div className="flex items-center gap-3 p-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback>{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-xs text-muted-foreground">{userType === "admin" ? "Administrator" : "Customer"}</p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start gap-3 text-destructive hover:text-destructive" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </nav>

      {/* mobile header */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-white border-b">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-bold">Giftnix AI</h1>
        </div>

        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <div className="mb-6">
                <div className="text-lg font-bold">Giftnix AI</div>
                <div className="text-xs text-muted-foreground">{userType === "admin" ? "Admin Portal" : "User Portal"}</div>
              </div>

              <div className="space-y-2">
                {navItems.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => {
                      onSectionChange(it.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2 rounded hover:bg-slate-50"
                  >
                    <it.icon className="w-4 h-4" /> <span>{it.label}</span>
                  </button>
                ))}

                {userType === "admin" && (
                  <>
                    <div className="text-xs text-muted-foreground px-3 mt-4 mb-1">Dashboard Quick Links</div>
                    {quickLinks.map((ql) => (
                      <button
                        key={ql.id}
                        onClick={() => {
                          onSectionChange(ql.id);
                          setIsMobileMenuOpen(false);
                        }}
                        className="w-full text-left flex items-center gap-3 px-3 py-2 rounded hover:bg-slate-50"
                      >
                        <ql.icon className="w-4 h-4" /> <span>{ql.label}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>

              <div className="border-t pt-4 mt-4">
                <div className="flex items-center gap-3 p-2 mb-4">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{userName}</p>
                    <p className="text-xs text-muted-foreground">{userType === "admin" ? "Administrator" : "Customer"}</p>
                  </div>
                </div>
                <Button variant="ghost" className="w-full justify-start gap-3 text-destructive hover:text-destructive" onClick={() => { onLogout(); setIsMobileMenuOpen(false); }}>
                  <LogOut className="h-4 w-4" /> Logout
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </>
  );
}
