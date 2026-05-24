import React from "react";
import { Job } from "../types";
import { Hammer, Droplet, Sun, Sparkles, BookOpen, Clock, MapPin, DollarSign, ArrowRight } from "lucide-react";

export default function JobCard({ job, onClick }: { job: Job; onClick: () => void; key?: string | number }) {
  // Select icon based on Category
  const getCategoryIcon = (category: string) => {
    const c = category.toLowerCase();
    if (c.includes("garden") || c.includes("plant") || c.includes("yard")) return <Sun className="w-4 h-4 text-amber-600" />;
    if (c.includes("plumb") || c.includes("leak") || c.includes("water")) return <Droplet className="w-4 h-4 text-blue-600" />;
    if (c.includes("carpent") || c.includes("build") || c.includes("furnit") || c.includes("wood")) return <Hammer className="w-4 h-4 text-orange-700" />;
    if (c.includes("clean") || c.includes("wash") || c.includes("dust")) return <Sparkles className="w-4 h-4 text-teal-600" />;
    if (c.includes("lesson") || c.includes("teach") || c.includes("class") || c.includes("tutor")) return <BookOpen className="w-4 h-4 text-indigo-600" />;
    return <Hammer className="w-4 h-4 text-stone-600" />;
  };

  const getStatusBadge = (status: Job["status"]) => {
    switch (status) {
      case "open":
        return <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-100 font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider">OPEN</span>;
      case "assigned":
        return <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-100 font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider">ASSIGNED</span>;
      case "completed":
        return <span className="text-[10px] bg-stone-100 text-stone-600 border border-stone-200 font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider">COMPLETED</span>;
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return "Just now";
    try {
      const d = ts.toDate ? ts.toDate() : new Date(ts);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return "Recently";
    }
  };

  return (
    <div
      onClick={onClick}
      className="group bg-white border border-stone-200/80 rounded-xl hover:border-stone-400 p-5 shadow-sm hover:shadow transition-all cursor-pointer flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between mb-3.5">
          <span className="flex items-center gap-1.5 px-2 py-1 bg-stone-100 rounded-lg text-stone-700 font-sans text-xs font-medium">
            {getCategoryIcon(job.category)}
            {job.category}
          </span>
          {getStatusBadge(job.status)}
        </div>

        <h4 className="font-sans font-semibold text-stone-900 group-hover:text-stone-900 text-[15px] leading-tight mb-2">
          {job.title}
        </h4>

        <p className="font-sans text-stone-500 text-[13px] leading-relaxed line-clamp-3 mb-4">
          {job.description}
        </p>
      </div>

      <div className="border-t border-stone-100 pt-3.5 mt-auto flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider mb-0.5">Budget</span>
          <span className="font-sans font-bold text-stone-900 text-base flex items-center">
            <DollarSign className="w-4 h-4 text-stone-500 stroke-[2.5]" />
            {job.budget}
          </span>
        </div>

        <div className="flex items-center gap-4 text-stone-400 font-sans text-[11px] font-medium text-right">
          <div className="flex flex-col items-end">
            <span className="flex items-center gap-1 text-stone-500">
              <MapPin className="w-3 h-3 text-stone-400" />
              {job.location.split(",")[0]}
            </span>
            <span className="flex items-center gap-1 text-stone-400 mt-1">
              <Clock className="w-3 h-3 text-stone-400" />
              {formatDate(job.createdAt)}
            </span>
          </div>
          <div className="p-1 px-1.5 bg-stone-50 group-hover:bg-stone-900 text-stone-400 group-hover:text-white rounded-lg transition-all duration-300">
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
