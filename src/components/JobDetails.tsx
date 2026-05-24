import React, { useState, useEffect } from "react";
import { Job, Application } from "../types";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import { collection, query, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { X, DollarSign, Send, MapPin, User, Tag, Clock, Check, Ban, Award, ThumbsUp } from "lucide-react";

interface JobDetailsProps {
  job: Job;
  onClose: () => void;
  onStatusUpdate: () => void;
}

export default function JobDetails({ job, onClose, onStatusUpdate }: JobDetailsProps) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [proposal, setProposal] = useState("");
  const [rate, setRate] = useState(String(job.budget - 20 > 0 ? job.budget - 20 : job.budget));
  const [submittingBid, setSubmittingBid] = useState(false);
  const [bidsLoading, setBidsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentUser = auth.currentUser;
  const isPoster = currentUser && job.postedBy === currentUser.uid;

  // Real-time listener for bids on this job
  useEffect(() => {
    setBidsLoading(true);
    setError(null);
    const bidsCollectionPath = `jobs/${job.id}/applications`;

    // Subscribe to bids collection
    const q = query(collection(db, "jobs", job.id, "applications"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const out: Application[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          out.push({
            id: doc.id,
            jobId: job.id,
            workerId: data.workerId,
            workerName: data.workerName,
            proposal: data.proposal,
            rate: Number(data.rate),
            status: data.status,
            createdAt: data.createdAt,
          });
        });
        setApplications(out);
        setBidsLoading(false);
      },
      (err) => {
        setBidsLoading(false);
        try {
          handleFirestoreError(err, OperationType.GET, bidsCollectionPath);
        } catch (wrappedErr: any) {
          try {
            const parsed = JSON.parse(wrappedErr.message);
            setError(`Permission Issue: You cannot view bids unless you are the employer or applicant.`);
          } catch {
            setError("Could not subscribe to bid stream.");
          }
        }
      }
    );

    return () => unsubscribe();
  }, [job.id, currentUser]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setError("You must sign in to bid on this gig.");
      return;
    }

    setSubmittingBid(true);
    setError(null);

    // Schema checks matching firestore.rules
    const bidRate = parseInt(rate);
    if (proposal.length < 10 || proposal.length > 1000) {
      setError("Proposal must be between 10 and 1000 characters.");
      setSubmittingBid(false);
      return;
    }
    if (isNaN(bidRate) || bidRate < 0 || bidRate > 50000) {
      setError("Your bid rate must be between $0 and $50,000.");
      setSubmittingBid(false);
      return;
    }

    try {
      const bidsPath = `jobs/${job.id}/applications`;
      // Submit bid with verifiable fields
      await addDoc(collection(db, "jobs", job.id, "applications"), {
        jobId: job.id,
        workerId: currentUser.uid,
        workerName: currentUser.displayName || currentUser.email?.split("@")[0] || "Worker",
        proposal,
        rate: bidRate,
        status: "pending",
        createdAt: serverTimestamp(),
      });

      setProposal("");
      setRate("");
    } catch (err: any) {
      console.error(err);
      try {
        const parsed = JSON.parse(err.message);
        setError(`Bid submission failed: ${parsed.error}`);
      } catch {
        setError(err.message || String(err));
      }
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleUpdateBidStatus = async (appId: string, newStatus: "accepted" | "rejected") => {
    setError(null);
    try {
      const appDocPath = `jobs/${job.id}/applications/${appId}`;
      const appRef = doc(db, "jobs", job.id, "applications", appId);
      
      // Update bid status
      await updateDoc(appRef, {
        status: newStatus,
      });

      // Relational sync - if accepting a bid, we assign the job
      if (newStatus === "accepted") {
        await updateDoc(doc(db, "jobs", job.id), {
          status: "assigned",
        });
        onStatusUpdate();
      }
    } catch (err: any) {
      console.error(err);
      try {
        const parsed = JSON.parse(err.message);
        setError(`Failed to update application status: ${parsed.error}`);
      } catch {
        setError(err.message || String(err));
      }
    }
  };

  const handleCompleteJob = async () => {
    setError(null);
    try {
      await updateDoc(doc(db, "jobs", job.id), {
        status: "completed",
      });
      onStatusUpdate();
    } catch (err: any) {
      try {
        const parsed = JSON.parse(err.message);
        setError(`Failed to complete project: ${parsed.error}`);
      } catch {
        setError(err.message || String(err));
      }
    }
  };

  const hasAlreadyApplied = currentUser && applications.some((app) => app.workerId === currentUser.uid);

  return (
    <div className="fixed inset-0 bg-stone-900/65 backdrop-blur-xs flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl border border-stone-200 shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <div className="flex items-center gap-1.5 text-stone-500 text-xs font-semibold uppercase tracking-wider">
            <Tag className="w-4 h-4 text-stone-400" />
            <span>{job.category} Project</span>
          </div>
          <button onClick={onClose} className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg transition-colors">
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto p-6 space-y-6 flex-1">
          {error && (
            <div className="p-3.5 bg-red-50 text-red-700 text-xs border border-red-100 rounded-lg leading-relaxed">
              <strong>Security/Access Error:</strong> {error}
            </div>
          )}

          {/* Job Details Section */}
          <div className="border-b border-stone-100 pb-5">
            <div className="flex justify-between items-start gap-4 mb-3">
              <h2 className="font-sans font-bold text-stone-900 text-lg leading-snug">{job.title}</h2>
              <span className="font-sans font-bold text-stone-900 text-lg flex items-center shrink-0">
                <DollarSign className="w-5 h-5 text-stone-400" />
                {job.budget}
              </span>
            </div>

            <p className="font-sans text-stone-600 text-xs leading-relaxed whitespace-pre-wrap rounded-lg bg-stone-50 p-4 border border-stone-200/60 mb-4">
              {job.description}
            </p>

            <div className="flex flex-wrap items-center gap-5 text-xs text-stone-500 font-medium">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-stone-400" />
                {job.location}
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-stone-400" />
                Posted by: <strong className="text-stone-700">{isPoster ? "You (Client)" : job.postedByName}</strong>
              </span>
              <span className="flex items-center gap-1.5 uppercase font-mono tracking-wider font-semibold">
                Status: <strong className="text-stone-800">{job.status}</strong>
              </span>
            </div>

            {isPoster && job.status === "assigned" && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={handleCompleteJob}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg shadow-sm transition-colors"
                >
                  <Award className="w-4 h-4" />
                  Mark Entire Project as Completed
                </button>
              </div>
            )}
          </div>

          {/* Core Relational Split: Employers vs Applications/Workers */}
          <div>
            <h3 className="font-sans font-bold text-stone-900 text-[13px] tracking-tight uppercase mb-4">
              {isPoster ? `Bids & Proposals (${applications.length})` : "Make an Application"}
            </h3>

            {isPoster ? (
              // EMPLOYER INTERFACE
              <div className="space-y-3">
                {bidsLoading ? (
                  <div className="text-center font-mono text-stone-400 text-xs py-8">Loading application bids...</div>
                ) : applications.length === 0 ? (
                  <div className="text-center text-stone-400 font-sans text-xs py-8 border border-dashed border-stone-200 rounded-lg">
                    No worker bids submitted yet for this project.
                  </div>
                ) : (
                  applications.map((app) => (
                    <div
                      key={app.id}
                      className={`p-4 rounded-xl border transition-all ${
                        app.status === "accepted"
                          ? "bg-emerald-50 border-emerald-200"
                          : app.status === "rejected"
                          ? "bg-stone-50 border-stone-200 opacity-60"
                          : "bg-white border-stone-200 shadow-sm"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center text-stone-700 font-bold text-xs uppercase">
                            {app.workerName.charAt(0)}
                          </div>
                          <span className="text-stone-800 text-xs font-semibold">{app.workerName}</span>
                          {app.status === "accepted" && (
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full uppercase">
                              Accepted Bid
                            </span>
                          )}
                        </div>
                        <span className="text-stone-950 text-xs font-bold font-mono">
                          Bid: ${app.rate}
                        </span>
                      </div>

                      <p className="text-stone-600 text-xs leading-relaxed font-sans mb-3">{app.proposal}</p>

                      {app.status === "pending" && job.status === "open" && (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleUpdateBidStatus(app.id, "rejected")}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-stone-200 text-stone-600 hover:bg-stone-50 font-semibold text-xs rounded-lg transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" /> Reject
                          </button>
                          <button
                            onClick={() => handleUpdateBidStatus(app.id, "accepted")}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
                          >
                            <Check className="w-3.5 h-3.5" /> Accept & Hire
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : (
              // WORKER VIEW: SUBMIT A BID
              <div>
                {hasAlreadyApplied ? (
                  <div className="p-4 bg-amber-50 text-amber-800 border border-amber-200/60 rounded-xl text-center text-xs">
                    <ThumbsUp className="w-8 h-8 text-amber-500 mx-auto mb-1.5" />
                    <strong>Application active!</strong> You have already submitted a bid for this project. Keep an eye out for updates.
                  </div>
                ) : job.status !== "open" ? (
                  <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl text-center text-xs text-stone-500 italic">
                    This project is currently {job.status} and no longer accepting bids.
                  </div>
                ) : (
                  <form onSubmit={handleApply} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-1">
                        <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                          My Bid (USD)
                        </label>
                        <div className="relative">
                          <DollarSign className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
                          <input
                            type="number"
                            required
                            value={rate}
                            onChange={(e) => setRate(e.target.value)}
                            max={50000}
                            min={1}
                            className="w-full bg-stone-50 border border-stone-200 rounded-lg pl-7 pr-3 py-2 text-stone-900 text-xs font-bold focus:ring-1 focus:ring-stone-500"
                            placeholder="Rate"
                          />
                        </div>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                          My Application Pitch & Credentials
                        </label>
                        <textarea
                          required
                          rows={3}
                          value={proposal}
                          onChange={(e) => setProposal(e.target.value)}
                          minLength={10}
                          maxLength={1000}
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-stone-900 text-xs resize-none focus:ring-1 focus:ring-stone-500 leading-relaxed font-sans"
                          placeholder="Introduce yourself, list any similar tasks you completed, and explain why you are the best fit for this project."
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingBid}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm disabled:opacity-45"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {submittingBid ? "Submitting Bid..." : "Submit My Bid"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
