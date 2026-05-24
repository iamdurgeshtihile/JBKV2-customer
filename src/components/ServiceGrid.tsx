import React, { useState, useEffect } from "react";
import { Service } from "../types";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import { collection, query, onSnapshot, addDoc, serverTimestamp } from "firebase/firestore";
import { SEED_SERVICES } from "../initialData";
import { Sparkles, Star, Tag, Compass, Search, ShoppingBag, Plus, RefreshCw, Hammer, Droplet, Sun } from "lucide-react";

interface ServiceGridProps {
  onSelectService: (service: Service) => void;
}

export default function ServiceGrid({ onSelectService }: ServiceGridProps) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Search Filter state
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    setLoading(true);
    setError(null);
    const servicesPath = "services";

    // Subscribe to services
    const q = query(collection(db, servicesPath));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Service[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          list.push({
            id: doc.id,
            name: data.name || "",
            description: data.description || "",
            price: Number(data.price || 0),
            category: data.category || "General",
            providerName: data.providerName || "Local Pro",
            rating: Number(data.rating || 5),
            createdAt: data.createdAt,
          });
        });

        // Sort by name
        list.sort((a, b) => a.name.localeCompare(b.name));
        setServices(list);
        setLoading(false);
      },
      (err) => {
        console.error("Services Subscription Error:", err);
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.GET, servicesPath);
        } catch (wrappedErr: any) {
          try {
            const parsed = JSON.parse(wrappedErr.message);
            setError(`Permission denied. Connect your profile or authorize 'services' reads. Error Details: ${parsed.error}`);
          } catch {
            setError("Could not download services from database. Please sign in or verify connection.");
          }
        }
      }
    );

    return () => unsubscribe();
  }, []);

  const handleSeedServices = async () => {
    setSeeding(true);
    setError(null);

    const user = auth.currentUser;
    if (!user) {
      alert("Please sign in or select a local profile context to seed items.");
      setSeeding(false);
      return;
    }

    try {
      for (const ss of SEED_SERVICES) {
        await addDoc(collection(db, "services"), {
          ...ss,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err: any) {
      console.error(err);
      try {
        const parsed = JSON.parse(err.message);
        setError(`Seeding rejected: ${parsed.error}`);
      } catch {
        setError("Error seeding default services. Ensure you are signed in.");
      }
    } finally {
      setSeeding(false);
    }
  };

  const getIcon = (category: string) => {
    const c = category.toLowerCase();
    if (c.includes("garden") || c.includes("plant") || c.includes("grass")) return <Sun className="w-4 h-4 text-amber-600" />;
    if (c.includes("plumb") || c.includes("leak") || c.includes("pipe")) return <Droplet className="w-4 h-4 text-blue-600" />;
    if (c.includes("clean") || c.includes("wash") || c.includes("deep")) return <Sparkles className="w-4 h-4 text-indigo-600" />;
    if (c.includes("paint") || c.includes("wood") || c.includes("build")) return <Hammer className="w-4 h-4 text-emerald-600" />;
    return <Sparkles className="w-4 h-4 text-stone-600" />;
  };

  const filtered = services.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === "All" || s.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const categories = ["All", "Gardening", "Plumbing", "Carpentry", "Cleaning", "Tutoring", "General Assistance"];

  return (
    <div className="space-y-6">
      {/* Category selector & search bar */}
      <div className="bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3.5" />
            <input
              type="text"
              placeholder="Search pre-set services (e.g. Clean, Install...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg pl-9 pr-3.5 py-3 text-xs text-stone-900 font-medium placeholder:text-stone-400 focus:ring-1 focus:ring-stone-500"
            />
          </div>

          <button
            onClick={handleSeedServices}
            disabled={seeding || services.length > 5}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold rounded-lg disabled:opacity-40 transition-colors shrink-0"
            title="Seed defaults if database is empty"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${seeding ? "animate-spin" : ""}`} />
            Seed Services
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-stone-600">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mr-1">Section:</span>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-tight transition-colors ${
                selectedCategory === cat
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-stone-100 hover:bg-stone-200/90 text-stone-600"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 text-red-700 text-xs border border-red-100 rounded-xl">
          <strong>Database Alert:</strong> {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white border border-stone-200 rounded-xl">
          <RefreshCw className="w-8 h-8 text-stone-300 animate-spin mb-3" />
          <p className="text-xs text-stone-500 font-semibold font-mono">Connecting to live services collection...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center bg-white border border-stone-200 rounded-xl shadow-xs">
          <ShoppingBag className="w-10 h-10 text-stone-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-stone-800">No Services in Database</p>
          <p className="text-stone-400 text-xs mt-1 mb-5">
            Click the 'Seed Services' button above to automatically inject default bookable services into your live collection.
          </p>
          <button
            onClick={handleSeedServices}
            disabled={seeding}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl transition-colors mx-auto shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {seeding ? "Injecting packages..." : "Seed Professional Services"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-10">
          {filtered.map((service) => (
            <div
              key={service.id}
              className="bg-white border border-stone-200 rounded-xl shadow-xs hover:shadow-md hover:border-stone-400 transition-all p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span className="flex items-center gap-1 px-2 py-0.5 bg-stone-50 rounded text-[10px] uppercase font-bold text-stone-600">
                    {getIcon(service.category)}
                    {service.category}
                  </span>
                  <div className="flex items-center gap-0.5 text-amber-500 text-xs font-semibold">
                    <Star className="w-3 h-3 fill-amber-500" />
                    <span>{service.rating}.0</span>
                  </div>
                </div>

                <h4 className="font-sans font-bold text-stone-900 text-[14px] leading-tight mb-2">
                  {service.name}
                </h4>

                <p className="text-stone-500 text-[12px] font-medium leading-relaxed mb-4 line-clamp-3">
                  {service.description}
                </p>
              </div>

              <div className="border-t border-stone-100 pt-3.5 mt-auto flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[9px] text-stone-400 uppercase font-bold tracking-wider mb-0.5">Price Flat</span>
                  <span className="font-mono text-sm font-black text-stone-950">${service.price}</span>
                </div>

                <button
                  onClick={() => onSelectService(service)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold rounded-lg transition-colors shadow-xs hover:shadow"
                >
                  Book Instant Service
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
