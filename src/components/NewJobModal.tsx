import React, { useState } from "react";
import { X, Hammer, DollarSign, MapPin, AlignLeft, HelpCircle } from "lucide-react";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

interface NewJobModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function NewJobModal({ onClose, onSuccess }: NewJobModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("150");
  const [category, setCategory] = useState("Gardening");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = ["Gardening", "Plumbing", "Carpentry", "Cleaning", "Tutoring", "General Assistance"];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const user = auth.currentUser;
    if (!user) {
      setError("Please sign in or select a local profile to post jobs.");
      setLoading(false);
      return;
    }

    const jobBudget = parseInt(budget);

    // Schema Validation Alignment
    if (title.length < 3 || title.length > 100) {
      setError("Title must be between 3 and 100 characters.");
      setLoading(false);
      return;
    }
    if (description.length < 10 || description.length > 2000) {
      setError("Description must be between 10 and 2000 characters.");
      setLoading(false);
      return;
    }
    if (isNaN(jobBudget) || jobBudget < 0 || jobBudget > 500000) {
      setError("Budget must be a number between $0 and $500,000.");
      setLoading(false);
      return;
    }
    if (category.length < 2 || category.length > 50) {
      setError("Invalid category selection.");
      setLoading(false);
      return;
    }
    const loc = location.trim() || "Remote / Digital";
    if (loc.length < 2 || loc.length > 100) {
      setError("Location must be between 2 and 100 characters.");
      setLoading(false);
      return;
    }

    try {
      const parentPath = "jobs";
      await addDoc(collection(db, parentPath), {
        title,
        description,
        budget: jobBudget,
        category,
        location: loc,
        postedBy: user.uid,
        postedByName: user.displayName || user.email?.split("@")[0] || "Client",
        status: "open",
        createdAt: serverTimestamp(),
      });
      onSuccess();
    } catch (err: any) {
      console.error("Firestore post error: ", err);
      try {
        const parsed = JSON.parse(err.message);
        setError(`Database rejection: ${parsed.error}`);
      } catch {
        setError(err.message || String(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-stone-900/65 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col md:max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <Hammer className="w-5 h-5 text-stone-900" />
            <h3 className="font-sans font-bold text-stone-900 text-base tracking-tight">Post a New Gig Project</h3>
          </div>
          <button onClick={onClose} className="p-1 px-1.5 bg-stone-100 hover:bg-stone-200 text-stone-500 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-xs border border-red-100 rounded-lg leading-relaxed">
              <strong>Error Posting: </strong> {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg px-3.5 py-2 text-stone-900 text-xs focus:ring-1 focus:ring-stone-500 font-medium"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">Budget (USD)</label>
              <div className="relative">
                <DollarSign className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="number"
                  required
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg pl-8 pr-3.5 py-2 text-stone-900 text-xs focus:ring-1 focus:ring-stone-500 font-bold"
                  placeholder="150"
                  min="5"
                  max="500000"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">Project Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg px-3.5 py-2 text-stone-900 text-xs focus:ring-1 focus:ring-stone-500 font-medium"
              placeholder="e.g. Kitchen Cabinet Varnishing / Paint Service"
              minLength={3}
              maxLength={100}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">Job Location</label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg pl-8 pr-3.5 py-2 text-stone-900 text-xs focus:ring-1 focus:ring-stone-500 font-medium"
                placeholder="e.g. Austin, TX (or 'Digital Work')"
                maxLength={100}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">Detailed Requirements</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg px-3.5 py-2.5 text-stone-900 text-xs focus:ring-1 focus:ring-stone-500 font-medium leading-relaxed resize-none"
              placeholder="Provide a thorough, detailed explanation of what credentials, materials, or timelines apply to this job."
              minLength={10}
              maxLength={2000}
            />
            <span className="text-[10px] text-stone-400 font-mono flex items-center justify-end mt-1">
              {description.length}/2000 characters
            </span>
          </div>

          <div className="flex gap-3 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="w-1/2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold py-2.5 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-1/2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold py-2.5 rounded-lg disabled:opacity-40 transition-colors"
            >
              {loading ? "Posting..." : "Publish Job"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
