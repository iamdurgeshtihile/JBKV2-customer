import React, { useState, useEffect } from "react";
import { auth } from "../firebase";
import { GoogleAuthProvider, signInWithPopup, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { LogIn, LogOut, User, Sparkles, Activity, Key, Users } from "lucide-react";

interface AuthBarProps {
  onAuthChanged: () => void;
}

export default function AuthBar({ onAuthChanged }: AuthBarProps) {
  const [user, setUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      setUser(u);
      onAuthChanged();
    });
    return () => unsub();
  }, [onAuthChanged]);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      // Enforce signInWithPopup for iframe reliability as suggested in security guidelines
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.warn("Google Popups blocked or error:", err);
      setError("Popup dismissed, or OAuth credentials are not fully configured in your Firebase Console. Try a simulation profile below!");
    } finally {
      setLoading(false);
    }
  };

  // Helper to establish standard Firebase auth test email-pass account for quick relational testing
  const handleProfileSignIn = async (role: "client" | "worker") => {
    setLoading(true);
    setError(null);
    const email = `${role}@jobhikarwalo.test`;
    const password = "Password123!";

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      if (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential") {
        // Try creating the test profile account on-the-fly
        try {
          const res = await createUserWithEmailAndPassword(auth, email, password);
          // Set display name so they appear correctly
          const name = role === "client" ? "Amit (Client Persona)" : "Sanjay (Worker Persona)";
          // Set name locally in auth mock
          if (res.user) {
            // Update profile
            const { updateProfile } = await import("firebase/auth");
            await updateProfile(res.user, { displayName: name });
            setUser(auth.currentUser);
          }
        } catch (createErr: any) {
          setError(`Simulation profiles require Email/Password Auth enabled in Firebase. Code: ${createErr.message}`);
        }
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="bg-white border-b border-stone-200/95 sticky top-0 z-30 px-6 py-4 shadow-xs">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Logo Text Details */}
        <div className="flex items-center gap-3">
          <div className="bg-stone-900 text-stone-100 p-2 rounded-xl flex items-center justify-center shadow-md">
            <Sparkles className="w-5 h-5 text-amber-400 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="font-sans font-black text-stone-950 text-lg tracking-tight flex items-center gap-1.5">
              Jobhikarwalo <span className="text-stone-400">Portal</span>
            </h1>
            <p className="text-[10px] text-stone-400 uppercase tracking-widest font-bold">
              Just Get the Job Done • Real Firebase Integration
            </p>
          </div>
        </div>

        {/* Auth details & status */}
        <div className="flex flex-wrap items-center gap-3">
          {error && (
            <span className="text-[11px] text-red-600 bg-red-50 border border-red-100 px-3 py-1 bg rounded-lg leading-snug max-w-xs md:max-w-md">
              {error}
            </span>
          )}

          {user ? (
            <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 px-3.5 py-1.5 rounded-xl">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-white font-bold text-[11px] uppercase">
                  {user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}
                </div>
                <div className="flex flex-col">
                  <span className="text-stone-850 text-xs font-bold leading-none mb-1">
                    {user.displayName || user.email?.split("@")[0]}
                  </span>
                  <span className="text-[9px] text-stone-400 font-medium font-mono">
                    UID: {user.uid.slice(0, 10)}...
                  </span>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1 px-2.5 py-1 text-stone-500 hover:text-stone-900 text-xs font-semibold rounded-lg hover:bg-stone-100/60 transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-sans">
              <button
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex items-center gap-1.5 px-4 py-2 bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all disabled:opacity-40"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google
              </button>
            </div>
          )}

          {/* Quick profile tester */}
          <div className="flex items-center gap-1.5 bg-stone-100/80 border border-stone-200 p-1 rounded-xl">
            <span className="text-[9px] text-stone-400 font-bold uppercase tracking-wider px-2">
              Relational Sim:
            </span>
            <button
              onClick={() => handleProfileSignIn("client")}
              disabled={loading}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                user?.email === "client@jobhikarwalo.test"
                  ? "bg-white text-stone-950 border border-stone-200 shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Client Persona
            </button>
            <button
              onClick={() => handleProfileSignIn("worker")}
              disabled={loading}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                user?.email === "worker@jobhikarwalo.test"
                  ? "bg-white text-stone-950 border border-stone-200 shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Worker Persona
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
