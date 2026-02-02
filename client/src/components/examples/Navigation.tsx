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
  Gift,
  Users,
  Mail,
  LogOut,
  Menu,
  HelpCircle,
  Settings,
  FileText,
  Activity,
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

/**
 * Navigation
 * - Reports & Transactions removed as requested.
 * - Dashboard quick links placed directly under Dashboard and visible to admins only.
 * - Layout: header | nav (flex-1) | profile bottom — ensures even, consistent vertical layout.
 */
export default function Navigation({
  userType,
  currentSection,
  onSectionChange,
  onLogout,
  userName = "User",
}: NavigationProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const adminNavItems: NavigationItem[] = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "fraud-detection", label: "Fraud Detection", icon: Shield, badge: "AI" },
    // Transactions and Reports intentionally removed
    { id: "users", label: "User Management", icon: Users },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const userNavItems: NavigationItem[] = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "marketplace", label: "Gift Cards", icon: Gift },
    { id: "my-purchases", label: "My Purchases", icon: CreditCard },
    { id: "security", label: "Security", icon: Shield },
    { id: "support", label: "Support", icon: HelpCircle },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const navItems = userType === "admin" ? adminNavItems : userNavItems;

  // quick links that show under the Dashboard button (admin only)
  const dashboardQuickLinks: NavigationItem[] = [
    { id: "flagged-orders", label: "Flagged / Suspicious Orders", icon: FileText },
    { id: "customers", label: "Customers", icon: Users },
    { id: "recent-activity", label: "Recent Activity", icon: Activity },
  ];

  const NavItem = ({ item, mobile = false }: { item: NavigationItem; mobile?: boolean }) => {
    const Icon = item.icon;
    const isActive = currentSection === item.id;

    return (
      <Button
        variant={isActive ? "default" : "ghost"}
        className={`w-full justify-start gap-3 ${mobile ? "py-3" : "py-2"}`}
        onClick={() => {
          onSectionChange(item.id);
          if (mobile) setIsMobileMenuOpen(false);
        }}
        data-testid={`nav-${item.id}`}
      >
        <Icon className="h-4 w-4" />
        <span className="truncate">{item.label}</span>
        {item.badge && (
          <Badge variant="secondary" className="ml-auto text-xs">
            {item.badge}
          </Badge>
        )}
      </Button>
    );
  };

  return (
    <>
      {/* Desktop navigation */}
      <nav className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-card border-r border-border">
        {/* Header */}
        <div className="flex items-center gap-3 p-6 border-b border-border">
          <Shield className="h-8 w-8 text-primary" />
          <div>
            <h1 className="font-bold text-lg">Giftnix AI</h1>
            <p className="text-xs text-muted-foreground">
              {userType === "admin" ? "Admin Portal" : "User Portal"}
            </p>
          </div>
        </div>

        {/* Nav list area (flex-1 ensures profile stays pinned to bottom) */}
        <div className="flex-1 p-4 overflow-y-auto">
          {/* Dashboard item + admin quick links */}
          <div className="mb-3">
            {navItems
              .filter((n) => n.id === "dashboard")
              .map((n) => (
                <div key={n.id}>
                  <NavItem item={n} />
                  {userType === "admin" && (
                    <div className="mt-1 ml-4 space-y-1">
                      {dashboardQuickLinks.map((ql) => (
                        <Button
                          key={ql.id}
                          variant={currentSection === ql.id ? "default" : "ghost"}
                          className="w-full justify-start gap-2 text-sm py-2"
                          onClick={() => onSectionChange(ql.id)}
                          data-testid={`quick-${ql.id}`}
                        >
                          <ql.icon className="h-3 w-3" />
                          <span className="truncate">{ql.label}</span>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>

          {/* Remaining nav items */}
          <div className="space-y-1">
            {navItems
              .filter((n) => n.id !== "dashboard")
              .map((item) => (
                <NavItem key={item.id} item={item} />
              ))}
          </div>
        </div>

        {/* Profile / logout (bottom) */}
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-3 p-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate" data-testid="user-name">
                {userName}
              </p>
              <p className="text-xs text-muted-foreground">
                {userType === "admin" ? "Administrator" : "Customer"}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-destructive hover:text-destructive mt-2"
            onClick={onLogout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </nav>

      {/* Mobile navigation */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-bold">Giftnix AI</h1>
        </div>

        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs">{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>

          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="button-mobile-menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <div className="flex items-center gap-3 mb-6">
                <Shield className="h-6 w-6 text-primary" />
                <div>
                  <h2 className="font-bold">Giftnix AI</h2>
                  <p className="text-xs text-muted-foreground">{userType === "admin" ? "Admin Portal" : "User Portal"}</p>
                </div>
              </div>

              {/* Mobile: admin quick links */}
              {userType === "admin" && (
                <div className="space-y-2 mb-4">
                  <div className="text-xs text-muted-foreground px-1 mb-1">Quick Links</div>
                  {dashboardQuickLinks.map((item) => (
                    <Button
                      key={`mobile-quick-${item.id}`}
                      variant={currentSection === item.id ? "default" : "ghost"}
                      className="w-full justify-start gap-2 py-2"
                      onClick={() => {
                        onSectionChange(item.id);
                        setIsMobileMenuOpen(false);
                      }}
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="truncate">{item.label}</span>
                    </Button>
                  ))}
                </div>
              )}

              <div className="space-y-2 mb-6">
                {navItems.map((item) => (
                  <Button
                    key={`mobile-${item.id}`}
                    variant={currentSection === item.id ? "default" : "ghost"}
                    className="w-full justify-start gap-2 py-2"
                    onClick={() => {
                      onSectionChange(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    <item.icon className="h-4 w-4" />
                    <span className="truncate">{item.label}</span>
                  </Button>
                ))}
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center gap-3 p-2 mb-4">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{userName}</p>
                    <p className="text-xs text-muted-foreground">{userType === "admin" ? "Administrator" : "Customer"}</p>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 text-destructive hover:text-destructive"
                  onClick={() => {
                    onLogout();
                    setIsMobileMenuOpen(false);
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </>
  );
}
