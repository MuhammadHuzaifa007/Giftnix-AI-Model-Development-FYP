import React, { useEffect, useState } from "react";
import axios from "axios";
import Navigation from "@/components/Navigation";
import DashboardStats from "@/components/DashboardStats";
import FraudForm from "@/components/FraudForm";
import FraudAnalyticsCharts from "@/components/FraudAnalyticsCharts";
import ProductMarketplace, { ProductItem } from "@/components/ProductMarketplace";
import FeatureShowcase from "@/components/FeatureShowcase";
import TeamSection from "@/components/TeamSection";
import ContactSection from "@/components/ContactSection";
import Footer from "@/components/Footer";
import AdminActivity from "@/components/AdminActivity";
import AdminStats from "@/components/AdminStats";
import FraudList from "@/components/FraudList";
import CustomersTable from "@/components/CustomersTable";
import CheckoutModal from "@/components/CheckoutModal";
import OrdersList from "@/components/OrdersLists"; // <-- OrdersList now supports userId prop

interface DashboardPageProps {
  userType: "user" | "admin";
  userData: any;
  onLogout: () => void;
}

export default function DashboardPage({ userType, userData, onLogout }: DashboardPageProps) {
  const [currentSection, setCurrentSection] = useState<string>("dashboard");
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);

  // version counter to force OrdersList refresh when a new order is created
  const [ordersVersion, setOrdersVersion] = useState<number>(0);

  const handlePurchase = (product: ProductItem) => {
    setSelectedProduct(product);
    console.log(`Purchase started for ${product.name} - $${product.price}`);
  };

  const handleSelectProduct = (product: ProductItem) => {
    setSelectedProduct(product);
  };

  const handleOrderSuccess = (order: any) => {
    console.log("Order success:", order);
    setSelectedProduct(null);
    // bump the version so OrdersList refreshes
    setOrdersVersion((v) => v + 1);
  };

  /* ---------- RENDER FUNCTIONS ---------- */
  const renderDashboard = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-1">{userType === "admin" ? "Admin Dashboard" : "Welcome Back"}</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          {userType === "admin" ? "Monitor fraud detection performance and manage security" : "Manage your account and purchase items securely"}
        </p>
      </div>

      <DashboardStats userType={userType} />

      {userType === "admin" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2 bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Flagged / Suspicious Orders</h3>
            <div className="max-h-[460px] overflow-auto">
              <FraudList />
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Customers</h3>
            <div className="max-h-[460px] overflow-auto">
              <CustomersTable />
            </div>
          </div>
        </div>
      )}

      {userType === "admin" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2 bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Order & Platform Overview</h3>
            <div className="max-h-[300px] overflow-auto">
              <AdminStats />
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Quick fraud check</h3>
            <p className="text-sm text-muted-foreground mb-3">Quick sanity-check a transaction — small, fast inputs for triage.</p>
            <div className="max-h-[300px] overflow-auto">
              <FraudForm />
            </div>
          </div>
        </div>
      )}

      {userType === "admin" && (
        <div className="bg-white rounded-lg p-4 shadow mt-6">
          <h3 className="text-lg font-semibold mb-3">All Orders (detailed)</h3>
          {/* pass refreshKey so OrdersList refetches when ordersVersion changes */}
          <OrdersList perPage={50} refreshKey={ordersVersion} />
        </div>
      )}

      {userType === "admin" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2 bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Recent Activity</h3>
            <div className="max-h-[420px] overflow-auto">
              <AdminActivity />
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 shadow">
            <h3 className="text-lg font-semibold mb-3">Platform Features</h3>
            <div className="max-h-[420px] overflow-auto">
              <FeatureShowcase variant="features" />
            </div>
          </div>
        </div>
      )}

      {userType === "admin" && (
        <div className="bg-white rounded-lg p-4 shadow mt-6">
          <h3 className="text-lg font-semibold mb-3">Orders (full table)</h3>
          <OrdersList perPage={100} refreshKey={ordersVersion} />
        </div>
      )}

      {userType === "user" && (
        <div className="space-y-6">
          <h3 className="text-xl font-semibold">Featured Marketplace</h3>
          <ProductMarketplace userProfile={userData} onPurchase={(p) => handlePurchase(p)} onSelectProduct={(p) => handleSelectProduct(p)} />
        </div>
      )}
    </div>
  );

  const renderContent = () => {
    switch (currentSection) {
      case "dashboard":
        return renderDashboard();

      case "analytics":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Analytics Dashboard</h1>
              <p className="text-muted-foreground">Comprehensive fraud detection analytics and insights</p>
            </div>
            <FraudAnalyticsCharts userType={userType} />
          </div>
        );

      case "fraud-detection":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Fraud Detection</h1>
              <p className="text-muted-foreground">Analyze transactions for potential fraud using our AI model</p>
            </div>
            <div className="max-w-4xl bg-white p-6 rounded-lg shadow">
              <FraudForm />
            </div>
          </div>
        );

      case "marketplace":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Marketplace</h1>
              <p className="text-muted-foreground">Browse and purchase items</p>
            </div>
            <ProductMarketplace userProfile={userData} onPurchase={(p) => handlePurchase(p)} onSelectProduct={(p) => handleSelectProduct(p)} />
          </div>
        );

      case "my-purchases":
        // SHOW user-specific orders when userType is "user"
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">My Purchases</h1>
              <p className="text-muted-foreground">View your transaction history</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow max-w-full">
              <OrdersList perPage={50} refreshKey={ordersVersion} userId={userData?.id} />
            </div>
          </div>
        );

      case "team": // <--- updated from "users"
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Our Team</h1>
              <p className="text-muted-foreground">Meet the FYP team — project owners and contacts.</p>
            </div>
            <TeamSection />
          </div>
        );

      case "flagged-orders":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Flagged / Suspicious Orders</h1>
              <p className="text-muted-foreground">Transactions flagged by the AI model for review.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow max-w-full">
              <FraudList />
            </div>
          </div>
        );
      case "customers":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Customers</h1>
              <p className="text-muted-foreground">Manage and review customer profiles and activity.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow max-w-full">
              <CustomersTable />
            </div>
          </div>
        );
      case "recent-activity":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Recent Activity</h1>
              <p className="text-muted-foreground">Platform events, logins and admin actions.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow max-w-full">
              <AdminActivity />
            </div>
          </div>
        );
      case "orders":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Orders</h1>
              <p className="text-muted-foreground">View full order details including billing/shipping and prediction data.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow max-w-full">
              <OrdersList perPage={100} refreshKey={ordersVersion} />
            </div>
          </div>
        );
      case "security":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Security Center</h1>
              <p className="text-muted-foreground">Your account security status and fraud protection settings</p>
            </div>
            <FeatureShowcase variant="features" />
          </div>
        );
      case "settings":
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Settings</h1>
              <p className="text-muted-foreground">Manage your account preferences and security settings</p>
            </div>
            <FeatureShowcase variant="use-cases" />
          </div>
        );
      default:
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2">Page Not Found</h1>
              <p className="text-muted-foreground">The requested section could not be found.</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation
        userType={userType}
        currentSection={currentSection}
        onSectionChange={setCurrentSection}
        onLogout={onLogout}
        userName={userData?.name || "User"}
      />

      <main className="min-h-screen lg:pl-64">
        <div className="p-4 md:p-6 pb-16">{renderContent()}</div>
        <Footer />
      </main>

      {selectedProduct && (
        <CheckoutModal
          open={Boolean(selectedProduct)}
          onClose={() => setSelectedProduct(null)}
          product={{
            id: selectedProduct.id,
            name: selectedProduct.name,
            price: selectedProduct.price,
            currency: selectedProduct.currency ?? "USD",
            category: selectedProduct.category,
          }}
          userProfile={userData}
          onOrderSuccess={handleOrderSuccess}
        />
      )}
    </div>
  );
}
