import React, { useState, useEffect } from "react";
import { db, auth, testConnection, handleFirestoreError, OperationType } from "./firebase";
import { collection, query, where, onSnapshot, addDoc, serverTimestamp } from "firebase/firestore";
import { Job, Service, Order } from "./types";
import { SEED_JOBS } from "./initialData";
import AuthBar from "./components/AuthBar";
import Diagnostics from "./components/Diagnostics";
import JobCard from "./components/JobCard";
import NewJobModal from "./components/NewJobModal";
import JobDetails from "./components/JobDetails";
import ServiceGrid from "./components/ServiceGrid";
import CheckoutModal from "./components/CheckoutModal";
import { 
  PlusCircle, 
  Search, 
  Sparkles, 
  SlidersHorizontal, 
  Database, 
  Check, 
  RefreshCw, 
  Layers, 
  ShoppingBag, 
  ClipboardList, 
  BookOpen, 
  User, 
  Activity, 
  Clock, 
  Smartphone, 
  ChevronRight, 
  CheckCircle, 
  CheckCircle2 
} from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"services" | "orders" | "gigs">("services");
  
  // Gigs Board state
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gigs Board Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Interaction Modals
  const [isNewJobOpen, setIsNewJobOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Services / Checkout state
  const [selectedCheckoutService, setSelectedCheckoutService] = useState<Service | null>(null);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);

  // My Orders state (real-time tracked)
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Trigger testConnection on Initial Mount as requested
  useEffect(() => {
    testConnection();
  }, []);

  // Real-time listener for job listings
  useEffect(() => {
    setLoading(true);
    setError(null);

    const jobsCollectionPath = "jobs";
    const q = query(collection(db, jobsCollectionPath));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Job[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          if (doc.id === "test-connection-doc") return;

          list.push({
            id: doc.id,
            title: data.title || "",
            description: data.description || "",
            budget: Number(data.budget || 0),
            category: data.category || "General",
            location: data.location || "Unknown",
            postedBy: data.postedBy || "",
            postedByName: data.postedByName || "Client",
            status: data.status || "open",
            createdAt: data.createdAt,
          });
        });

        list.sort((a, b) => {
          const t1 = a.createdAt?.seconds || 0;
          const t2 = b.createdAt?.seconds || 0;
          return t2 - t1;
        });

        setJobs(list);
        setLoading(false);
      },
      (err) => {
        console.error("Jobs Snapshot Error:", err);
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.GET, jobsCollectionPath);
        } catch (wrappedErr: any) {
          try {
            const parsed = JSON.parse(wrappedErr.message);
            setError(`Permission denied. Connect your profile or authorize 'jobs' collection reads. Error Details: ${parsed.error}`);
          } catch {
            setError("Could not subscribe to job feed. Check security rules and sign in.");
          }
        }
      }
    );

    return () => unsubscribe();
  }, []);

  // Real-time listener for current user's orders
  useEffect(() => {
    const userSnapshot = auth.currentUser;
    if (!userSnapshot) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    setOrdersError(null);
    const ordersCollectionPath = "orders";

    // Query specifically for customerId to comply with secure list query rules (Pillar 8)
    const q = query(
      collection(db, ordersCollectionPath),
      where("customerId", "==", userSnapshot.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Order[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          list.push({
            id: doc.id,
            serviceId: data.serviceId || "",
            serviceName: data.serviceName || "",
            price: Number(data.price || 0),
            customerId: data.customerId || "",
            customerName: data.customerName || "",
            status: data.status || "pending",
            notes: data.notes || "",
            createdAt: data.createdAt,
          });
        });

        // Sort by date created descending
        list.sort((a, b) => {
          const t1 = a.createdAt?.seconds || 0;
          const t2 = b.createdAt?.seconds || 0;
          return t2 - t1;
        });

        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        console.error("Orders Snapshot error:", err);
        setOrdersLoading(false);
        try {
          handleFirestoreError(err, OperationType.GET, ordersCollectionPath);
        } catch (wrappedErr: any) {
          try {
            const parsed = JSON.parse(wrappedErr.message);
            setOrdersError(`Secure reads restricted. Sign in to view database bookings order logs. Detail: ${parsed.error}`);
          } catch {
            setOrdersError("Forbidden to access orders history. Check firestore security boundaries.");
          }
        }
      }
    );

    return () => unsubscribe();
  }, [auth.currentUser?.uid]); // trigger when persona changes

  // Sync / Seeding helper
  const handleSeedJobs = async () => {
    const user = auth.currentUser;
    if (!user) {
      alert("Please sign in or select a local profile to seed items.");
      return;
    }

    setSeeding(true);
    setError(null);

    try {
      for (const sj of SEED_JOBS) {
        await addDoc(collection(db, "jobs"), {
          ...sj,
          postedBy: user.uid,
          postedByName: user.displayName || "Simulation Account",
          createdAt: serverTimestamp(),
        });
      }
    } catch (err: any) {
      console.error(err);
      try {
        const parsed = JSON.parse(err.message);
        setError(`Database rejected seeding: ${parsed.error}`);
      } catch {
        setError("Error seeding default documents. Ensure you sign in first.");
      }
    } finally {
      setSeeding(false);
    }
  };

  // Filter Logic
  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "All" || job.category === selectedCategory;
    const matchesStatus = selectedStatus === "all" || job.status === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const categoriesSet = ["All", "Gardening", "Plumbing", "Carpentry", "Cleaning", "Tutoring", "General Assistance"];

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans flex flex-col selection:bg-stone-300">
      {/* Top Navigation & Firebase Auth bar */}
      <AuthBar onAuthChanged={() => {
        setError(null);
        setOrdersError(null);
        setSuccessOrderId(null);
      }} />

      {/* Primary Tab Navigation */}
      <div className="bg-white border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex gap-6 overflow-x-auto pb-0.5 pt-3">
            <button
              onClick={() => {
                setActiveTab("services");
                setSuccessOrderId(null);
              }}
              className={`flex items-center gap-2 pb-3.5 text-xs font-bold uppercase tracking-wider transition-all placeholder:text-stone-400 border-b-2 shrink-0 ${
                activeTab === "services"
                  ? "border-amber-500 text-stone-950"
                  : "border-transparent text-stone-500 hover:text-stone-850"
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              Direct Service Store
            </button>

            <button
              onClick={() => {
                setActiveTab("orders");
                setSuccessOrderId(null);
              }}
              className={`flex items-center gap-2 pb-3.5 text-xs font-bold uppercase tracking-wider transition-all border-b-2 shrink-0 relative ${
                activeTab === "orders"
                  ? "border-amber-500 text-stone-950"
                  : "border-transparent text-stone-500 hover:text-stone-850"
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              My Live Bookings
              {orders.length > 0 && (
                <span className="absolute -top-1 -right-3 text-[9px] bg-amber-500 text-white w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold">
                  {orders.length}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setActiveTab("gigs");
                setSuccessOrderId(null);
              }}
              className={`flex items-center gap-2 pb-3.5 text-xs font-bold uppercase tracking-wider transition-all border-b-2 shrink-0 ${
                activeTab === "gigs"
                  ? "border-amber-500 text-stone-950"
                  : "border-transparent text-stone-500 hover:text-stone-850"
              }`}
            >
              <Activity className="w-4 h-4" />
              Community Gigs Feed
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 bg-stone-100 px-3 py-1.5 rounded-full text-[10px] font-bold text-stone-600 font-mono">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
            PORTAL: LIVE SYNC ACTIVE
          </div>
        </div>
      </div>

      {/* Main Grid Workspace */}
      <main className="max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
        
        {/* Left Side: Dynamic Workspace Grid based on Active Tab (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">

          {/* Success Booking Notice Banner */}
          {successOrderId && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <h4 className="font-bold text-sm">Service Booked Successfully!</h4>
              </div>
              <p className="text-emerald-700 text-xs font-semibold leading-relaxed">
                Your order was processed and committed safely into the Firestore database <span className="font-mono bg-emerald-100 rounded px-1">{successOrderId}</span>.
                The service status is configured as <strong className="uppercase">pending</strong>. 
                Switch over to 'My Live Bookings' to track updates.
              </p>
              <button
                onClick={() => {
                  setActiveTab("orders");
                  setSuccessOrderId(null);
                }}
                className="text-[11px] font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 px-3.5 py-1.5 rounded-lg transition-colors"
              >
                Go to My Bookings
              </button>
            </div>
          )}

          {/* TAB 1: SERVICE STORE (HOME SCREEN) */}
          {activeTab === "services" && (
            <div className="space-y-6">
              <div className="bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm">
                <h2 className="font-sans font-bold text-stone-900 text-lg tracking-tight">
                  Instant Professional Services
                </h2>
                <p className="text-stone-400 text-xs mt-0.5 font-medium leading-relaxed">
                  Book checked, vetted local service providers instantly with direct checkout (no bidding required)
                </p>
              </div>

              <ServiceGrid onSelectService={(service) => setSelectedCheckoutService(service)} />
            </div>
          )}

          {/* TAB 2: MY ORDERS / HISTORY */}
          {activeTab === "orders" && (
            <div className="space-y-6">
              <div className="bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm">
                <h2 className="font-sans font-bold text-stone-900 text-lg tracking-tight">
                  Your Order Bookings
                </h2>
                <p className="text-stone-400 text-xs mt-0.5 font-medium leading-relaxed">
                  Real-time status tracking of all services you've directly booked and paid for
                </p>
              </div>

              {ordersError && (
                <div className="p-3.5 bg-red-50 text-red-700 text-xs border border-red-150 rounded-xl font-medium">
                  <strong>Access Denied:</strong> {ordersError}
                </div>
              )}

              {ordersLoading ? (
                <div className="flex flex-col items-center justify-center p-16 bg-white border border-stone-200 rounded-xl">
                  <RefreshCw className="w-7 h-7 text-stone-400 animate-spin mb-2" />
                  <p className="text-xs text-stone-500 font-medium">Loading orders for active user...</p>
                </div>
              ) : orders.length === 0 ? (
                <div className="p-10 text-center bg-white border border-stone-200/90 rounded-xl shadow-xs">
                  <ClipboardList className="w-10 h-10 text-stone-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-stone-850">No Booked Services Yet</p>
                  <p className="text-stone-400 text-xs mt-1 mb-5">
                    You have not placed any direct service orders. Visit the Direct Service Store to hire expert contractors instantly.
                  </p>
                  <button
                    onClick={() => setActiveTab("services")}
                    className="px-4 py-2 bg-stone-900 hover:bg-stone-850 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                  >
                    Explore Service Store
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-stone-350 transition-colors"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[9px] bg-stone-100 text-stone-500 rounded px-1.5 py-0.5">
                            ID: {order.id.slice(0, 10)}...
                          </span>
                          <span className="text-[10px] text-stone-400 font-semibold">
                            Booked on {order.createdAt ? new Date(order.createdAt.seconds * 1000).toLocaleDateString() : "Just now"}
                          </span>
                        </div>

                        <h4 className="font-bold text-stone-900 text-sm leading-tight">
                          {order.serviceName}
                        </h4>

                        <div className="text-xs text-stone-500 line-clamp-2 italic">
                          " {order.notes} "
                        </div>

                        <div className="flex items-center gap-4 text-[10px] text-stone-400 font-medium pt-1">
                          <span>Purchaser: <strong className="text-stone-600">{order.customerName}</strong></span>
                        </div>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-t-0 border-stone-100 pt-3 md:pt-0 shrink-0 gap-2">
                        <div className="font-mono font-black text-stone-950 text-base">
                          ${order.price}
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wide ${
                            order.status === "pending"
                              ? "bg-amber-100 text-amber-700 border border-amber-200"
                              : order.status === "confirmed"
                              ? "bg-blue-100 text-blue-700 border border-blue-200"
                              : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: COMMUNITY GIGS MARKET (LEGACY) */}
          {activeTab === "gigs" && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm">
                <div>
                  <h2 className="font-sans font-bold text-stone-900 text-lg tracking-tight">
                    Current Gigs & Projects
                  </h2>
                  <p className="text-stone-400 text-xs mt-0.5 font-medium leading-relaxed">
                    Connect and apply directly or hire local worker services securely
                  </p>
                </div>

                <button
                  onClick={() => setIsNewJobOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors self-start"
                >
                  <PlusCircle className="w-4 h-4 text-amber-300" />
                  Post a New Job
                </button>
              </div>

              {/* Filtering Bars */}
              <div className="bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row gap-3">
                  {/* Search */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      placeholder="Search project requirements, title..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg pl-9 pr-3.5 py-2.5 text-xs text-stone-900 font-medium placeholder:text-stone-400 focus:ring-1 focus:ring-stone-500"
                    />
                  </div>

                  {/* Status Selector */}
                  <div className="flex items-center gap-2 shrink-0">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400" />
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      className="bg-stone-50 outline-none border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 font-bold"
                    >
                      <option value="all">ALL STATUSES</option>
                      <option value="open">OPEN GIGS</option>
                      <option value="assigned">ASSIGNED</option>
                      <option value="completed">COMPLETED</option>
                    </select>
                  </div>
                </div>

                {/* Quick Categories Bar */}
                <div className="flex items-center gap-2 flex-wrap text-stone-600">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mr-1">Category:</span>
                  {categoriesSet.map((cat) => (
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

              {/* Listings Feed */}
              {error && (
                <div className="p-4 bg-red-50 text-red-700 text-xs border border-red-150 rounded-xl leading-relaxed">
                  <strong>Feed Alert:</strong> {error}
                </div>
              )}

              {loading ? (
                <div className="flex flex-col items-center justify-center p-16 bg-white border border-stone-200 rounded-xl">
                  <RefreshCw className="w-7 h-7 text-stone-400 animate-spin mb-2" />
                  <p className="text-xs text-stone-500 font-medium">Listening to live Firestore db...</p>
                </div>
              ) : filteredJobs.length === 0 ? (
                <div className="p-10 text-center bg-white border border-stone-200/90 rounded-xl shadow-sm">
                  <Database className="w-10 h-10 text-stone-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-stone-800">No Projects Found</p>
                  <p className="text-stone-400 text-xs mt-1 mb-5">
                    No job postings fit your current search query or criteria.
                  </p>

                  {jobs.length === 0 && (
                    <div className="max-w-md mx-auto bg-stone-50 border border-stone-200 p-4 rounded-xl flex flex-col items-center gap-2">
                      <span className="text-xs text-stone-600 font-medium">
                        Your live database is empty! Click below to seed 3 mock gigs right into your connected Firestore database.
                      </span>
                      <button
                        onClick={handleSeedJobs}
                        disabled={seeding}
                        className="mt-1 flex items-center justify-center gap-1 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-lg disabled:opacity-40 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        {seeding ? "Injecting default jobs..." : "Seed 3 Gigs Now"}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-12">
                  {filteredJobs.map((job) => (
                    <JobCard key={job.id} job={job} onClick={() => setSelectedJob(job)} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Connections Diagnostic Panel (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Diagnostic Panel */}
          <Diagnostics />

          {/* Quick Info Block */}
          <div className="bg-white border border-stone-200/90 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-stone-900 font-sans font-bold text-sm">
              <Layers className="w-5 h-5 text-stone-600" />
              <h4>Instant Booking Engine</h4>
            </div>

            <ol className="list-decimal list-inside text-xs text-stone-600 space-y-2.5 font-medium leading-relaxed">
              <li>
                <strong>Direct Bookable Grid:</strong> Services are pulled from the <span className="font-mono text-stone-900 font-bold">services</span> collection real-time.
              </li>
              <li>
                <strong>Escrow Checkout:</strong> Booking submits a structural record directly to the <span className="font-mono text-stone-900 font-bold">orders</span> collection with a <span className="font-mono text-stone-900 font-bold">pending</span> state initial parameter.
              </li>
              <li>
                <strong>Secure Isolation:</strong> Orders rule blocks prevent competitors from scraping your booking schedule. Try switching simulated personas above to check authentication security gates.
              </li>
            </ol>
          </div>
        </div>
      </main>

      {/* Checkout Modal Frame */}
      {selectedCheckoutService && (
        <CheckoutModal
          service={selectedCheckoutService}
          onClose={() => setSelectedCheckoutService(null)}
          onSuccess={(newOrderId) => {
            setSelectedCheckoutService(null);
            setSuccessOrderId(newOrderId);
            // Auto switch to orders tab to view order state directly
            setActiveTab("orders");
          }}
        />
      )}

      {/* Post Modal popup */}
      {isNewJobOpen && (
        <NewJobModal
          onClose={() => setIsNewJobOpen(false)}
          onSuccess={() => {
            setIsNewJobOpen(false);
          }}
        />
      )}

      {/* Details & Apply Modal */}
      {selectedJob && (
        <JobDetails
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onStatusUpdate={() => {
            setSelectedJob((prev) => (prev ? { ...prev, status: "assigned" } : null));
          }}
        />
      )}
    </div>
  );
}

