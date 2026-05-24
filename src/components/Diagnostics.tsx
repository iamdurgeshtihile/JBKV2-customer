import React, { useState } from "react";
import { db, auth, testConnection, handleFirestoreError, OperationType } from "../firebase";
import { doc, setDoc, deleteDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { CheckCircle, AlertTriangle, Play, RefreshCw, Database, Key } from "lucide-react";
import firebaseConfig from "../firebase-config.json";

export default function Diagnostics() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    configOk: boolean;
    authOk: boolean;
    firestoreWriteOk: boolean | null;
    firestoreReadOk: boolean | null;
    errorMsg: string | null;
  }>({
    configOk: true,
    authOk: false,
    firestoreWriteOk: null,
    firestoreReadOk: null,
    errorMsg: null,
  });

  const runAllTests = async () => {
    setLoading(true);
    setResults(prev => ({
      ...prev,
      firestoreWriteOk: null,
      firestoreReadOk: null,
      errorMsg: null,
    }));

    // Local checks
    const hasConfig = !!firebaseConfig.apiKey;
    const user = auth.currentUser;

    let writeOk = false;
    let readOk = false;
    let customError: string | null = null;

    try {
      // 1. Run basic read check from Firestore (or try to create a connection doc)
      if (!user) {
        throw new Error("Credentials must be tested with an authenticated user context (Sign in or use mock session below).");
      }

      // Try creating a test document using our security guidelines error handler path
      const testDocRef = doc(db, "jobs", "test-connection-doc");
      
      try {
        await setDoc(testDocRef, {
          title: "Test Connection",
          description: "This is a brief check to verify write permissions.",
          budget: 100,
          category: "Diagnostics",
          location: "Cloud",
          postedBy: user.uid,
          postedByName: user.displayName || "Tester",
          status: "open",
          createdAt: serverTimestamp(),
        });
        writeOk = true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, "jobs/test-connection-doc");
      }

      try {
        const snap = await getDoc(testDocRef);
        if (snap.exists()) {
          readOk = true;
        }
        // Cleanup
        await deleteDoc(testDocRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, "jobs/test-connection-doc");
      }

    } catch (err: any) {
      console.warn("Diagnostics test threw expected check error:", err);
      try {
        // Parse JSON error if it came from our handleFirestoreError
        const parsed = JSON.parse(err.message);
        customError = `${parsed.operationType.toUpperCase()} on '${parsed.path}' rejected: ${parsed.error}`;
      } catch {
        customError = err.message || String(err);
      }
    }

    setResults({
      configOk: hasConfig,
      authOk: !!user,
      firestoreWriteOk: writeOk,
      firestoreReadOk: readOk,
      errorMsg: customError,
    });
    setLoading(false);
  };

  return (
    <div className="bg-stone-50 border border-stone-200 rounded-xl p-5 shadow-sm max-w-xl w-full">
      <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-stone-700" />
          <h3 className="font-sans font-semibold text-stone-800 text-sm tracking-tight">
            Firebase Connection Diagnostics
          </h3>
        </div>
        <button
          onClick={runAllTests}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg disabled:opacity-40 transition-colors"
        >
          {loading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          Run Live API Checks
        </button>
      </div>

      <div className="space-y-3 font-mono text-[11px] text-stone-600">
        {/* API Key configuration */}
        <div className="flex items-center justify-between bg-white px-3 py-2 rounded border border-stone-200">
          <div className="flex items-center gap-2">
            <Key className="w-3.5 h-3.5 text-stone-400" />
            <span>PROJECT: <span className="text-stone-900 font-bold">{firebaseConfig.projectId}</span></span>
          </div>
          <span className="text-green-600 flex items-center gap-1 font-semibold">
            <CheckCircle className="w-3.5 h-3.5" /> READY
          </span>
        </div>

        {/* User context confirmation */}
        <div className="flex items-center justify-between bg-white px-3 py-2 rounded border border-stone-200">
          <span className="flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-stone-400" />
            <span>SESSION: {auth.currentUser ? <span className="text-stone-900 font-semibold">{auth.currentUser.uid.slice(0, 8)}...</span> : "No active session"}</span>
          </span>
          {auth.currentUser ? (
            <span className="text-green-600 flex items-center gap-1 font-semibold">
              <CheckCircle className="w-3.5 h-3.5" /> AUTHENTICATED
            </span>
          ) : (
            <span className="text-amber-600 flex items-center gap-1 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> SIGN-IN REQUIRED
            </span>
          )}
        </div>

        {/* Firestore status */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white p-2.5 rounded border border-stone-200 text-center">
            <div className="text-stone-400 mb-1">FIRESTORE WRITE</div>
            {results.firestoreWriteOk === true ? (
              <span className="text-green-600 font-bold">SUCCESS</span>
            ) : results.firestoreWriteOk === false ? (
              <span className="text-red-500 font-bold">REJECTED</span>
            ) : (
              <span className="text-stone-400 italic">Not tested</span>
            )}
          </div>
          <div className="bg-white p-2.5 rounded border border-stone-200 text-center">
            <div className="text-stone-400 mb-1">FIRESTORE READ</div>
            {results.firestoreReadOk === true ? (
              <span className="text-green-600 font-bold">SUCCESS</span>
            ) : results.firestoreReadOk === false ? (
              <span className="text-red-500 font-bold">REJECTED</span>
            ) : (
              <span className="text-stone-400 italic">Not tested</span>
            )}
          </div>
        </div>

        {results.errorMsg && (
          <div className="bg-red-50 border border-red-100 text-red-700 p-3 rounded text-[11px] leading-relaxed break-words">
            <div className="font-bold mb-1 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Diagnostics Check Output:
            </div>
            {results.errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
