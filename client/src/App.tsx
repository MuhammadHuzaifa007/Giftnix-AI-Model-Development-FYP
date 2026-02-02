import { useState } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userType, setUserType] = useState<"user" | "admin">("user");
  const [userData, setUserData] = useState<any>(null);

  const handleLogin = (type: "user" | "admin", data: any) => {
    setUserType(type);
    setUserData(data);
    setIsLoggedIn(true);
    console.log(`${type} logged in:`, data);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserType("user");
    setUserData(null);
    console.log("User logged out");
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        {!isLoggedIn ? (
          <LoginPage onLogin={handleLogin} />
        ) : (
          <DashboardPage 
            userType={userType}
            userData={userData}
            onLogout={handleLogout}
          />
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
