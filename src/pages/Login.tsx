import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { User, Lock, Eye, EyeOff, ShieldCheck, Crown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'sonner';
import { SPRING_TACTILE } from '../components/SpringMotion';
import { getDefaultRouteForUser, normalizeRole } from '../lib/rbac';
import ErpLogo from '../components/ErpLogo';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const checkSetup = async () => {
      try {
        const res = await fetch('/api/auth/setup-status', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (active) {
            setNeedsSetup(Boolean(data.needsSetup));
          }
        }
      } catch {
        // Ignore transient network errors and default to standard login
      } finally {
        if (active) {
          setCheckingSetup(false);
        }
      }
    };
    checkSetup();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error("Please enter both ID and Password");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password })
      });

      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else if (!res.ok) {
        await res.text();
        throw new Error(`Server Error (${res.status})`);
      }

      if (res.ok) {
        if (data.token) {
          localStorage.setItem("erp_token", data.token);
        }
        toast.success("Login successful");
        await refreshUser();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.scrollTo(0, 0);
        const role = normalizeRole(data.user?.role, data.user?.username);
        const targetRoute = getDefaultRouteForUser(role, data.user?.allowed_units);
        navigate(targetRoute, { replace: true });
      } else {
        throw new Error(data.error || "Login failed");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSetupSuperUser = async (e: FormEvent) => {
    e.preventDefault();
    const cleanId = username.trim().toLowerCase();
    if (!cleanId || !/^[a-z0-9._-]{3,32}$/.test(cleanId)) {
      toast.error("Super User ID must be 3-32 characters (letters, numbers, ., _, -)");
      return;
    }
    if (!password || password.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup-super-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: cleanId, password })
      });

      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else if (!res.ok) {
        await res.text();
        throw new Error(`Server Error (${res.status})`);
      }

      if (res.ok) {
        if (data.token) {
          localStorage.setItem("erp_token", data.token);
        }
        toast.success("Super User registered and locked in database!");
        await refreshUser();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.scrollTo(0, 0);
        navigate("/erp-suite", { replace: true });
      } else {
        if (res.status === 403) {
          setNeedsSetup(false);
        }
        throw new Error(data.error || "Super User setup failed");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 h-full bg-[#0B1120] text-slate-100 font-sans overflow-y-auto flex flex-col items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] selection:bg-blue-500 selection:text-white">
      {/* Subtle ERP-Themed Abstract Background Shapes (Slate Navy + Electric Blue Tokens) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Bottom-left concentric rings */}
        <svg
          className="absolute -bottom-32 -left-32 w-[520px] h-[520px] text-slate-900"
          viewBox="0 0 500 500"
          fill="none"
        >
          <circle cx="190" cy="310" r="240" fill="currentColor" opacity="0.85" />
          <circle cx="190" cy="310" r="180" fill="#0B1120" opacity="0.7" />
          <circle cx="190" cy="310" r="125" fill="#1E3A8A" opacity="0.16" />
        </svg>

        {/* Top-right sweeping organic wave */}
        <svg
          className="absolute -top-12 -right-12 w-[68vw] max-w-[920px] h-full text-slate-900"
          viewBox="0 0 900 900"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M180 0C220 155 370 190 520 185C670 180 760 270 720 430C680 590 595 660 645 810C665 865 715 900 760 900H900V0H180Z"
            fill="currentColor"
            opacity="0.75"
          />
          <path
            d="M320 0C360 140 490 175 610 170C730 165 800 250 765 400C730 550 670 640 715 785C735 845 775 900 820 900H900V0H320Z"
            fill="#2563EB"
            opacity="0.06"
          />
        </svg>
      </div>

      {/* Centered Minimal Single-Screen Login / Setup Container */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_TACTILE}
        className="relative z-10 w-full max-w-[350px] flex flex-col items-center my-auto py-2"
      >
        {/* Minimal Crystal Glass 3D Brand Badge */}
        <div className="flex flex-col items-center mb-5">
          <ErpLogo size="lg" className="mb-2.5" />
          <h1 className="text-white text-lg font-extrabold tracking-[0.2em] uppercase leading-none">
            ERP <span className="text-sky-400">SYSTEM</span>
          </h1>
          <span className="text-slate-400 text-[9.5px] font-semibold tracking-[0.22em] uppercase mt-1.5">
            {needsSetup ? "FIRST-TIME SUPER USER SETUP" : "ALL-IN-ONE INDUSTRIAL SUITE"}
          </span>
        </div>

        {checkingSetup ? (
          <div className="w-full py-6 flex flex-col items-center justify-center gap-2.5">
            <div className="w-5 h-5 border-2 border-slate-700 border-t-[#4da2ff] rounded-full animate-spin" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Checking system security state...
            </span>
          </div>
        ) : needsSetup ? (
          <form onSubmit={handleSetupSuperUser} className="w-full space-y-3">
            <div className="border border-amber-500/35 bg-amber-500/10 rounded-xl px-3.5 py-2.5 text-left flex items-start gap-2.5">
              <Crown size={15} className="text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-slate-200 leading-relaxed">
                Database has <strong className="text-white">0 users</strong>. Create the master <strong className="text-amber-300">Super User</strong> account to lock initial setup.
              </p>
            </div>

            {/* Super User ID */}
            <div className="relative group">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#4da2ff] transition-colors" size={17} strokeWidth={1.8} />
              <input
                required
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value.toLowerCase())}
                placeholder="SUPER USER ID"
                className="w-full bg-slate-900/75 border border-slate-700/80 hover:border-slate-600 focus:border-[#38bdf8] focus:bg-slate-900 text-white placeholder:text-slate-400 placeholder:tracking-wider rounded-xl pl-11 pr-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition-all"
              />
            </div>

            {/* Master Password */}
            <div className="relative group">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#4da2ff] transition-colors" size={17} strokeWidth={1.8} />
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="MASTER PASSWORD (MIN 6)"
                className="w-full bg-slate-900/75 border border-slate-700/80 hover:border-slate-600 focus:border-[#38bdf8] focus:bg-slate-900 text-white placeholder:text-slate-400 placeholder:tracking-wider rounded-xl pl-11 pr-11 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 transition-colors cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {/* Confirm Password */}
            <div className="relative group">
              <ShieldCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#4da2ff] transition-colors" size={17} strokeWidth={1.8} />
              <input
                required
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="CONFIRM PASSWORD"
                className="w-full bg-slate-900/75 border border-slate-700/80 hover:border-slate-600 focus:border-[#38bdf8] focus:bg-slate-900 text-white placeholder:text-slate-400 placeholder:tracking-wider rounded-xl pl-11 pr-11 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 transition-colors cursor-pointer"
                title={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-neon-glass btn-neon-glass--emerald w-full mt-2 font-bold py-3.5 px-4 rounded-xl text-xs uppercase tracking-[0.14em] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer gap-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <span>CREATE SUPER USER &amp; ENTER ERP</span>
              )}
            </button>
          </form>
        ) : (
          /* Standard Minimal Login Form */
          <form onSubmit={handleLogin} className="w-full space-y-3">
            {/* User ID */}
            <div className="relative group">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#4da2ff] transition-colors" size={16} strokeWidth={1.8} />
              <input
                required
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="USER ID"
                className="w-full bg-slate-900/75 border border-slate-700/80 hover:border-slate-600 focus:border-[#38bdf8] focus:bg-slate-900 text-white placeholder:text-slate-400 placeholder:tracking-wider rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition-all"
              />
            </div>

            {/* Password */}
            <div className="relative group">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#4da2ff] transition-colors" size={16} strokeWidth={1.8} />
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="PASSWORD"
                className="w-full bg-slate-900/75 border border-slate-700/80 hover:border-slate-600 focus:border-[#38bdf8] focus:bg-slate-900 text-white placeholder:text-slate-400 placeholder:tracking-wider rounded-xl pl-10 pr-10 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 transition-colors cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {/* ERP Neon Glassmorphism Login Button (uses index.css .btn-neon-glass) */}
            <button
              type="submit"
              disabled={loading}
              className="btn-neon-glass btn-neon-glass--blue w-full mt-1.5 font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-[0.14em] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer gap-2"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <span>LOGIN / প্রবেশ করুন</span>
              )}
            </button>

            {/* Right-aligned Forgot password link */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => toast.info("Please contact your Super Admin or call Support: 01710-110490 to reset your password.")}
                className="text-slate-400 hover:text-[#4da2ff] text-[11px] font-medium hover:underline transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          </form>
        )}
      </motion.div>

      {/* Clean Compact Footer matching ERP Theme */}
      <footer className="relative z-10 w-full max-w-2xl text-center space-y-1 pt-2 pb-0.5 text-[10.5px] text-slate-400 leading-snug shrink-0">
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <span>
            Developer &amp; Owner:{" "}
            <a
              href="https://iamtanzir.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-100 font-semibold hover:text-[#4da2ff] underline-offset-2 hover:underline transition-colors duration-200 cursor-pointer"
            >
              Tanzir Ahmed
            </a>
          </span>
          <span className="text-slate-700">|</span>
          <span>
            Support:{" "}
            <a
              href="tel:01710110490"
              className="text-amber-400 font-mono font-semibold hover:text-amber-300 hover:underline transition-colors cursor-pointer"
            >
              01710-110490
            </a>
          </span>
          <span className="text-slate-700">|</span>
          <a
            href="https://www.supportkori.com/pay/tanzirahmed"
            target="_blank"
            rel="noopener noreferrer"
            className="text-rose-300/90 font-semibold hover:text-rose-200 hover:underline transition-colors cursor-pointer"
          >
            Support Developer
          </a>
        </div>

        <p className="text-[10px] text-slate-500">
          আইনগত সতর্কবার্তা: অনুমতি ছাড়া ক্লোন বা নকল করা সম্পূর্ণ বেআইনি — Unauthorized cloning or replication will face direct legal action under Cyber Security &amp; Copyright Laws of BD.
        </p>
      </footer>
    </div>
  );
}
