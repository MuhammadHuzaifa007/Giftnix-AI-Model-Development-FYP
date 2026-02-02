import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Shield, ArrowLeft } from "lucide-react";

/*
  NOTE: image path below uses the uploaded file you provided.
  Path: /mnt/data/f07002ba-1fc5-470a-b192-19ac14e5576c.png
  (Your environment/tooling will transform this local path into a usable URL.)
*/

const HERO_IMAGE = "/mnt/data/f07002ba-1fc5-470a-b192-19ac14e5576c.png";

interface LoginFormProps {
  onLogin: (arg1: any, arg2?: any) => void;
}

type Mode = "landing" | "signin" | "signup" | "admin";

const COUNTRIES = [
  /* (list truncated for brevity in this view — keep same list you had) */
  "Pakistan", "United States", "United Kingdom"
];

const DEVICE_OPTIONS = ["mobile", "desktop", "tablet", "laptop"];
const API = "http://127.0.0.1:8000";

export default function LoginForm({ onLogin }: LoginFormProps) {
  const [mode, setMode] = useState<Mode>("landing");
  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    humanVerified: false,
    customer_age: "" as string | number,
    device_used: "desktop",
    country: "Pakistan",
    city: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("https://ipapi.co/json/");
        const j = await r.json();
        setForm(s => ({ ...s, country: j?.country_name || s.country, city: j?.city || s.city }));
      } catch {/* ignore */ }
    })();
  }, []);

  const setField = (k: keyof typeof form, v: any) => setForm(s => ({ ...s, [k]: v }));

  const validateSignup = () => {
    const e: Record<string, string> = {};
    if (!form.username.trim()) e.username = "Username is required";
    if (!form.name.trim()) e.name = "Full name is required";
    if (!form.password.trim()) e.password = "Password is required";
    const age = parseInt(String(form.customer_age || ""), 10);
    if (Number.isNaN(age)) e.customer_age = "Enter a valid age";
    else if (age < 18) e.customer_age = "You must be at least 18";
    else if (age > 80) e.customer_age = "Age must be 80 or below";
    if (!form.country) e.country = "Country required";
    if (!form.city.trim()) e.city = "City required";
    if (!form.device_used) e.device_used = "Select a device type";
    if (!form.humanVerified) e.humanVerified = "Please verify you are human";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateSignin = () => {
    const e: Record<string, string> = {};
    if (!form.username.trim()) e.username = "Username required";
    if (!form.password.trim()) e.password = "Password required";
    if (!form.humanVerified) e.humanVerified = "Please verify you are human";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  function callParentLogin(type: "user" | "admin", user: any) {
    if (typeof onLogin === "function" && (onLogin as any).length === 2) {
      (onLogin as any)(type, user);
    } else {
      (onLogin as any)({ type, ...user });
    }
  }

  const handleStart = (m: Mode) => {
    setMode(m);
    setErrors({});
    setNotice(null);
  };

  // ---------- Sign in ----------
  const handleSigninSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validateSignin()) return;

    setBusy(true);
    setNotice(null);
    try {
      if (mode === "admin") {
        const res = await fetch(`${API}/auth/admin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: form.username.trim(),
            password: form.password,
          }),
        });

        if (!res.ok) {
          if (res.status === 401) {
            setErrors({ password: "Invalid admin credentials" });
            return;
          }
          throw new Error("Admin login failed");
        }

        const data = await res.json();
        if (data?.token) localStorage.setItem("authToken", data.token);

        callParentLogin("admin", {
          id: "admin",
          name: data?.name || "Administrator",
          username: data?.username || "admin",
          role: "admin",
        });
        return;
      }

      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username.trim(),
          password: form.password,
        }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          setErrors({ password: "Invalid username or password" });
          return;
        }
        throw new Error("Login failed");
      }

      const data = await res.json();
      if (data?.token) localStorage.setItem("authToken", data.token);
      callParentLogin("user", data?.user);
    } catch (err: any) {
      setNotice(err?.message || "Login failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // ---------- Signup ----------
  const handleSignupSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validateSignup()) return;

    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        username: form.username.trim(),
        name: form.name.trim(),
        password: form.password,
        profile: {
          customer_age: Number(form.customer_age),
          payment_method: "credit card",
          device_used: form.device_used,
          country: form.country,
          city: form.city,
        },
      };

      const res = await fetch(`${API}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        if (res.status === 409) {
          setErrors({ username: "Username already exists" });
          return;
        }
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || "Signup failed");
      }

      const loginRes = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username.trim(),
          password: form.password,
        }),
      });

      if (loginRes.ok) {
        const loginData = await loginRes.json();
        if (loginData?.token) localStorage.setItem("authToken", loginData.token);
        callParentLogin("user", loginData.user);
      } else {
        setNotice("Account created. Please sign in.");
        setMode("signin");
      }
    } catch (err: any) {
      setNotice(err?.message || "Signup failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // ---------- UI ----------
  // Layout: single beautiful login page (left card + right hero). Inputs & logic unchanged.
  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* LEFT: centered card column (50%) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
        <div className="w-full max-w-lg">
          <Card className="shadow-2xl">
            <CardHeader className="text-center py-6">
              <div className="flex items-center justify-center gap-3 mb-2">
                <Shield className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold">Giftnix AI</h1>
              </div>
              <CardTitle className="text-lg font-semibold">
                {mode === "signup" ? "Create Account" : mode === "admin" ? "Admin Login" : mode === "signin" ? "Sign In" : "Welcome"}
              </CardTitle>
            </CardHeader>

            <CardContent className="px-6 pb-8">
              {/* Landing controls if mode === landing */}
              {mode === "landing" ? (
                <div className="space-y-4">
                  <Button className="w-full" onClick={() => setMode("signin")}>Sign In</Button>
                  <Button className="w-full" onClick={() => setMode("signup")}>Sign Up</Button>
                  <div className="text-center mt-2">
                    <Button variant="ghost" onClick={() => setMode("admin")}>Admin Login</Button>
                  </div>
                </div>
              ) : mode === "signup" ? (
                <form onSubmit={handleSignupSubmit} className="space-y-4">
                  <div>
                    <Label>Username</Label>
                    <Input value={form.username} onChange={(e) => setField("username", e.target.value)} />
                    {errors.username && <p className="text-sm text-destructive">{errors.username}</p>}
                  </div>

                  <div>
                    <Label>Full name</Label>
                    <Input value={form.name} onChange={(e) => setField("name", e.target.value)} />
                    {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                  </div>

                  <div>
                    <Label>Customer Age</Label>
                    <Input
                      placeholder="e.g. 25"
                      value={String(form.customer_age)}
                      onChange={(e) => setField("customer_age", e.target.value.replace(/[^\d]/g, ""))}
                    />
                    {errors.customer_age && <p className="text-sm text-destructive">{errors.customer_age}</p>}
                  </div>

                  <div>
                    <Label>Device Used</Label>
                    <select
                      value={form.device_used}
                      onChange={(e) => setField("device_used", e.target.value)}
                      className="w-full border rounded px-2 py-2"
                    >
                      {DEVICE_OPTIONS.map((d) => (
                        <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                      ))}
                    </select>
                    {errors.device_used && <p className="text-sm text-destructive">{errors.device_used}</p>}
                  </div>

                  <div>
                    <Label>Country</Label>
                    <select
                      value={form.country}
                      onChange={(e) => setField("country", e.target.value)}
                      className="w-full border rounded px-2 py-2"
                    >
                      {COUNTRIES.map((c) => (<option key={c} value={c}>{c}</option>))}
                    </select>
                    {errors.country && <p className="text-sm text-destructive">{errors.country}</p>}
                  </div>

                  <div>
                    <Label>City</Label>
                    <Input placeholder="e.g. Islamabad" value={form.city} onChange={(e) => setField("city", e.target.value)} />
                    {errors.city && <p className="text-sm text-destructive">{errors.city}</p>}
                  </div>

                  <div>
                    <Label>Password</Label>
                    <Input type="password" value={form.password} onChange={(e) => setField("password", e.target.value)} />
                    {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox checked={form.humanVerified} onCheckedChange={(v) => setField("humanVerified", !!v)} />
                    <Label>Verify you are a human</Label>
                  </div>
                  {errors.humanVerified && <p className="text-sm text-destructive">{errors.humanVerified}</p>}

                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={busy}>{busy ? "Creating..." : "Sign Up"}</Button>
                    <Button variant="ghost" onClick={() => handleStart("landing")}>Cancel</Button>
                  </div>

                  {notice && <p className="text-sm text-destructive">{notice}</p>}
                </form>
              ) : (
                <form onSubmit={handleSigninSubmit} className="space-y-4">
                  <div>
                    <Label>Username</Label>
                    <Input value={form.username} onChange={(e) => setField("username", e.target.value)} />
                    {errors.username && <p className="text-sm text-destructive">{errors.username}</p>}
                  </div>

                  <div>
                    <Label>Password</Label>
                    <Input type="password" value={form.password} onChange={(e) => setField("password", e.target.value)} />
                    {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox checked={form.humanVerified} onCheckedChange={(v) => setField("humanVerified", !!v)} />
                    <Label>Verify you are a human</Label>
                  </div>
                  {errors.humanVerified && <p className="text-sm text-destructive">{errors.humanVerified}</p>}

                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={busy}>
                      {busy ? (mode === "admin" ? "Checking..." : "Signing in...") : (mode === "admin" ? "Admin Login" : "Sign In")}
                    </Button>
                    <Button variant="ghost" onClick={() => handleStart("landing")}>Cancel</Button>
                  </div>

                  <div className="text-center">
                    {mode === "admin" ? (
                      <Button variant="ghost" onClick={() => handleStart("signin")}>Switch to User Access</Button>
                    ) : (
                      <Button variant="ghost" onClick={() => handleStart("admin")}>Switch to Admin Access</Button>
                    )}
                  </div>

                  {notice && <p className="text-sm text-destructive">{notice}</p>}
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* RIGHT: blue hero panel (50%) with background image + overlay */}
      <div
        className="hidden lg:flex lg:w-1/2 items-center justify-center relative overflow-hidden"
        aria-hidden
      >
        {/* background color */}
        <div className="absolute inset-0 bg-[#12a0f0]" />

        {/* subtle background image (cover, center) */}
        <img
          src={HERO_IMAGE}
          alt="hero"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />

        {/* centered hero content */}
        <div className="relative text-center px-8">
          <div className="mx-auto w-full max-w-md text-white">
            <Shield className="h-20 w-20 mx-auto mb-6 stroke-current text-white" />
            <h2 className="text-3xl font-bold mb-2">Secure Fraud Detection</h2>
            <p className="text-base opacity-90 mb-4">AI-powered protection for your transactions</p>
            <div className="flex items-center justify-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/20">Real-time</span>
              <span className="px-3 py-1 rounded-full bg-white/20">Accurate</span>
              <span className="px-3 py-1 rounded-full bg-white/20">Secure</span>
            </div>
          </div>
        </div>

        {/* decorative corner white stripe for polish */}
        <div className="absolute left-0 top-0 h-full w-6 bg-white/5 -translate-x-2" />
      </div>
    </div>
  );
}
