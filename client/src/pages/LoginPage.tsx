import { useState } from "react";
import LoginForm from "@/components/LoginForm";

interface LoginPageProps {
  onLogin: (userType: "user" | "admin", userData: any) => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  // The LoginForm returns a payload with `.type` and full data.
  const handleLoginWrapper = (payload: any) => {
    const type: "user" | "admin" = payload?.type === "admin" ? "admin" : "user";
    onLogin(type, payload);
  };

  return (
    <LoginForm
      onLogin={handleLoginWrapper}
    />
  );
}
