import { useState, useRef, useEffect } from "react";
import {
  Search,
  Filter,
  ArrowUpRight,
  Scale,
  BarChart3,
  ShieldCheck,
  MapPin,
  Plus,
  X,
  ChevronRight,
  Info,
  TrendingUp,
  Building2,
  Package,
  Leaf,
  Layers,
  Sparkles,
  Send,
  Image as ImageIcon,
  IndianRupee,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext.jsx";
import { marketplaceMaterials } from "../data/marketplace.js";

export default function Marketplace() {
  const { role } = useAuth();
  const isAdmin = role === "manager" || role === "partner";

  const [materials, setMaterials] = useState(marketplaceMaterials);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [isListingModalOpen, setIsListingModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('buy');

  const { user } = useAuth();

  const handleAcquireResource = async () => {
    if (!selectedMaterial) return;

    console.log("Razorpay SDK loaded:", !!window.Razorpay);
    console.log("VITE_RAZORPAY_KEY:", import.meta.env.VITE_RAZORPAY_KEY);
    console.log("Selected material:", selectedMaterial);

    if (!window.Razorpay) {
      console.error("Razorpay SDK is not loaded. Check if script loaded.");
      alert("Razorpay SDK is not loaded. Please refresh the page or check your connection.");
      return;
    }

    const options = {
      key: import.meta.env.VITE_RAZORPAY_ID,
      amount: 100, // ₹1 demo amount
      currency: "INR",
      name: "Circulens Marketplace",
      description: `Demo: Acquiring ${selectedMaterial.name}`,
      image: "/favicon.svg",
      handler: function (response) {
        console.log("Payment successful:", response.razorpay_payment_id);
        alert(`Payment successful! Transaction ID: ${response.razorpay_payment_id}`);
        // Transaction logic or state updates can be added here
        setSelectedMaterial(null);
      },
      prefill: {
        name: user?.name || "User",
        email: user?.email || "user@circulens.app",
        contact: "9999999999"
      },
      theme: { color: "#2D6A4F" },
      modal: {
        ondismiss: function() {
          console.log("Acquisition cancelled");
        }
      }
    };

    try {
      console.log("Creating Razorpay instance with options:", options);
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        console.error("Payment failed:", response.error.description);
        alert("Payment failed: " + response.error.description);
      });
      console.log("Opening Razorpay checkout...");
      rzp.open();
    } catch (err) {
      console.error("Razorpay error:", err);
      alert("Error initializing payment. Check console for details.");
    }
  };

  // Prevent background scroll when modal is active
  useEffect(() => {
    if (selectedMaterial || isListingModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [selectedMaterial, isListingModalOpen]);

  // Listing Form State (Mirrors Community.jsx logic)
  const [listingForm, setListingForm] = useState({
    name: "",
    type: "Plastic",
    grade: "A+",
    purity: 99.5,
    yield: 95,
    price: 0,
    unit: "KG",
    quantity: 0,
    description: "",
    image:
      "https://images.unsplash.com/photo-1526613098279-e72bbe4ce022?auto=format&fit=crop&q=80&w=1000",
  });

  // CATEGORY IMAGES
  const CATEGORY_IMAGES = {
    Plastic:
      "https://images.unsplash.com/photo-1526613098279-e72bbe4ce022?auto=format&fit=crop&q=80&w=1000",
    Metal:
      "https://images.unsplash.com/photo-1605557626697-2e87166d88f9?auto=format&fit=crop&q=80&w=1000",
    Glass:
      "https://images.unsplash.com/photo-1516216628859-9bccecad13f4?auto=format&fit=crop&q=80&w=1000",
    Paper:
      "https://images.unsplash.com/photo-1533038590840-1cde6e668a91?auto=format&fit=crop&q=80&w=1000",
  };

  // Update image when category changes
  useEffect(() => {
    if (listingForm.image.startsWith("https://images.unspl")) {
      setListingForm((prev) => ({
        ...prev,
        image: CATEGORY_IMAGES[prev.type] || prev.image,
      }));
    }
  }, [listingForm.type]);

  // Stats
  const stats = [
    {
      label: "Materials Listed",
      value: "2.4k Tons",
      icon: Scale,
      color: "var(--teal-light)",
    },
    {
      label: "Circular Value",
      value: "₹12.4M",
      icon: TrendingUp,
      color: "var(--amber)",
    },
    {
      label: "Carbon Offset",
      value: "450k kg",
      icon: Leaf,
      color: "var(--danger)",
    },
  ];

  const categories = ["All", "Plastic", "Metal", "Glass", "Paper"];

  const filteredMaterials = materials.filter((m) => {
    const matchesCategory =
      selectedCategory === "All" || m.type === selectedCategory;
    const matchesSearch = m.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });


  const handleListMaterial = () => {
    const newMaterial = {
      ...listingForm,
      id: `mat-${Date.now()}`,
      seller: "Aegis Resource Node",
      location: "Mumbai Central, MH",
      traceability: "Blockchain Verified",
      carbonSaved: Math.round(listingForm.quantity * 0.45),
    };
    setMaterials([newMaterial, ...materials]);
    setIsListingModalOpen(false);
    // Reset form
    setListingForm({
      name: "",
      type: "Plastic",
      grade: "A+",
      purity: 99.5,
      yield: 95,
      price: 0,
      unit: "KG",
      quantity: 0,
      description: "",
      image:
        "https://images.unsplash.com/photo-1526613098279-e72bbe4ce022?auto=format&fit=crop&q=80&w=1000",
    });
  };

  return (
    <div
      className="p-6 md:p-10 space-y-10 min-h-screen"
      style={{ background: "var(--background)" }}
    >
      {/* Header & Stats */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1">
            <h1
              className="text-4xl font-black tracking-tight"
              style={{
                color: "var(--text-primary)",
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.02em",
              }}
            >
              Circular{" "}
              <span style={{ color: "var(--teal-light)" }}>Marketplace</span>
            </h1>
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: 14,
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.05em",
              }}
            >
              SECURE RESOURCE EXCHANGE PROTOCOL v4.2
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setIsListingModalOpen(true)}
                className="flex items-center gap-2.5 px-8 py-4 rounded-[20px] transition-all font-bold"
                style={{
                  background: "var(--teal-light)",
                  color: "var(--surface)",
                  fontSize: 14,
                  boxShadow: "0 0 25px rgba(20, 212, 168, 0.3)",
                }}
              >
                <Plus size={20} strokeWidth={2.5} />
                LIST RESOURCES
              </motion.button>
            )}
            <div className="relative group">
              <Search
                className="absolute left-6 top-1/2 -translate-y-1/2"
                size={18}
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="text"
                placeholder="Search resources..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-16 pr-6 py-5 rounded-[24px] text-[15px] outline-none transition-all shadow-md font-medium border w-80"
                style={{
                  background: "var(--surface-container-high)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border)",
                }}
              />
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {stats.map((s, idx) => (
            <div
              key={idx}
              className="glass-panel p-8 flex items-center justify-between group hover:translate-y--1 transition-all duration-300 rounded-[32px] border border-[var(--border)]"
            >
              <div className="space-y-1">
                <p
                  style={{
                    color: "var(--text-muted)",
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {s.label}
                </p>
                <p
                  style={{
                    color: "var(--text-primary)",
                    fontSize: 28,
                    fontWeight: 700,
                  }}
                >
                  {s.value}
                </p>
              </div>
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110"
                style={{
                  background: `${s.color}15`,
                  color: s.color,
                  border: `1px solid ${s.color}20`,
                }}
              >
                <s.icon size={24} strokeWidth={1.5} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories & Feed */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 overflow-x-auto pb-4 scrollbar-none">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className="px-8 py-3 rounded-full text-[13px] font-black tracking-widest transition-all whitespace-nowrap border"
              style={{
                background:
                  selectedCategory === c ? "var(--teal-light)" : (
                    "var(--surface-container-high)"
                  ),
                color:
                  selectedCategory === c ? "var(--bg)" : "var(--text-muted)",
                borderColor:
                  selectedCategory === c ? "transparent" : "var(--border)",
              }}
            >
              {c.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence mode="popLayout">
            {filteredMaterials.map((m) => (
              <motion.div
                layout
                key={m.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={() => setSelectedMaterial(m)}
                className="group rounded-[42px] overflow-hidden flex flex-col h-full transition-all hover:shadow-2xl hover:-translate-y-1 cursor-pointer"
                style={{
                  background: "var(--surface-container-low)",
                  border: "1px solid var(--border)",
                  boxShadow: "0 20px 40px rgba(0,0,0,0.05)",
                }}
              >
                {/* Image & Valuation Header */}
                <div className="relative h-64 overflow-hidden bg-var(--surface-container-high)">
                  <motion.img
                    src={m.image}
                    alt={m.name}
                    loading="lazy"
                    initial={{ scale: 1 }}
                    whileHover={{ scale: 1.15 }}
                    transition={{ duration: 1.8, ease: [0.33, 1, 0.68, 1] }}
                    className="w-full h-full object-cover origin-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />

                  {/* Valuation Plate */}
                  <div
                    className="absolute top-6 right-6 px-5 py-2.5 rounded-[22px] backdrop-blur-md border border-white/10 shadow-2xl"
                    style={{ background: "rgba(20, 212, 168, 0.25)" }}
                  >
                    <div className="flex flex-col items-end">
                      <span
                        className="text-[10px] font-black text-teal-400 uppercase tracking-widest mb-0.5"
                        style={{ color: "#fff", opacity: 0.8 }}
                      >
                        Valuation
                      </span>
                      <p className="text-xl font-black text-white leading-none">
                        ₹{m.price}
                        <span className="text-xs opacity-60 ml-1">
                          /{m.unit}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="absolute bottom-6 left-6 flex items-center gap-3">
                    <div
                      className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse"
                      style={{ boxShadow: "0 0 10px var(--teal)" }}
                    />
                    <span
                      style={{
                        color: "white",
                        fontSize: 11,
                        fontWeight: 900,
                        fontFamily: "var(--font-mono)",
                        letterSpacing: "0.1em",
                      }}
                      className="uppercase"
                    >
                      NODE: {m.location.split(",")[0]}
                    </span>
                  </div>
                </div>

                {/* Content Section */}
                <div className="p-8 flex-1 flex flex-col">
                  <div className="space-y-4 mb-8">
                    <div className="flex items-center justify-between">
                      <div
                        className="px-3 py-1 rounded-full border border-teal-500/20 text-[10px] font-black uppercase tracking-widest"
                        style={{
                          color: "var(--teal-light)",
                          background: "var(--teal-dim)",
                        }}
                      >
                        {m.type} / GRADE-{m.grade}
                      </div>
                      <ArrowUpRight
                        size={18}
                        className="opacity-0 group-hover:opacity-100 transition-all text-teal-400"
                      />
                    </div>

                    <h3
                      className="text-2xl font-bold tracking-tight leading-snug"
                      style={{
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-serif)",
                      }}
                    >
                      {m.name || "Undefined Resource"}
                    </h3>

                    <p
                      className="text-[13px] leading-relaxed opacity-70 line-clamp-2"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {m.description ||
                        "Verified industrial feedstock processed under environmental protocol alpha."}
                    </p>
                  </div>

                  {/* Operational Metrics */}
                  <div className="space-y-5 bg-black/5 p-6 rounded-[28px] border border-black/5">
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center text-[11px] font-black tracking-wider uppercase">
                        <span
                          className="flex items-center gap-2"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <ShieldCheck size={14} className="text-teal-500" />
                          Resource Purity
                        </span>
                        <span style={{ color: "var(--text-primary)" }}>
                          {m.purity}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${m.purity}%` }}
                          className="h-full bg-teal-500 rounded-full shadow-[0_0_12px_rgba(20,212,168,0.5)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-0.5">
                        <p
                          style={{
                            color: "var(--text-muted)",
                            fontSize: 10,
                            fontWeight: 800,
                          }}
                          className="uppercase tracking-widest"
                        >
                          Yield Score
                        </p>
                        <p
                          style={{
                            color: "var(--text-primary)",
                            fontSize: 16,
                            fontWeight: 900,
                          }}
                        >
                          {m.yield}%
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p
                          style={{
                            color: "var(--text-muted)",
                            fontSize: 10,
                            fontWeight: 800,
                          }}
                          className="uppercase tracking-widest"
                        >
                          Inventory
                        </p>
                        <p
                          style={{
                            color: "var(--text-primary)",
                            fontSize: 16,
                            fontWeight: 900,
                          }}
                        >
                          {m.quantity} {m.unit}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-6 pt-6 border-t border-black/5 text-xs text-center text-zinc-500 font-mono">
                    Click card to view details & purchase
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </section>

      {/* Material Detail Modal (Buyer View) */}
      <AnimatePresence>
        {selectedMaterial && (
          <div className="fixed inset-0 z-[100] flex items-end justify-end p-4 md:pt-12 md:pb-4 md:px-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMaterial(null)}
              className="absolute inset-0 bg-black/90 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.98, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.98, opacity: 0, y: 30 }}
              className="relative w-full max-w-5xl max-h-[90vh] overflow-hidden rounded-[32px] border shadow-2xl md:mr-10"
              style={{ background: "var(--bg)", borderColor: "var(--border)" }}
            >
              <button
                onClick={() => setSelectedMaterial(null)}
                className="absolute top-6 right-6 w-10 h-10 rounded-xl flex items-center justify-center bg-black/10 hover:bg-black/20 text-gray-500 hover:text-red-500 transition-all z-[110]"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col lg:flex-row h-full overflow-y-auto">
                {/* Visual Side */}
                <div className="w-full lg:w-[42%] h-[320px] lg:h-auto relative overflow-hidden">
                  <motion.img
                    initial={{ scale: 1.1, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                    src={selectedMaterial.image}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                  <div className="absolute bottom-8 left-8 space-y-4">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-4 py-1.5 rounded-full border border-teal-500/40 backdrop-blur-md font-black text-[10px] uppercase tracking-widest text-teal-400"
                        style={{ background: "rgba(20, 212, 168, 0.1)" }}
                      >
                        Grade {selectedMaterial.grade}
                      </span>
                    </div>
                    <h2
                      className="text-4xl font-black text-white italic tracking-tighter"
                      style={{ fontFamily: "var(--font-serif)" }}
                    >
                      {selectedMaterial.name}
                    </h2>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2 text-teal-400">
                        <ShieldCheck size={18} strokeWidth={2.5} />
                        <span className="text-[12px] font-black uppercase tracking-widest">
                          {selectedMaterial.traceability}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-amber-500">
                        <MapPin size={18} strokeWidth={2.5} />
                        <span className="text-[12px] font-black uppercase tracking-widest">
                          {selectedMaterial.location}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Content Side */}
                <div className="w-full lg:w-[58%] p-10 lg:p-12 space-y-10">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-[1px] bg-teal-500/50" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em] text-teal-600 font-mono">
                        Resource Provenance
                      </span>
                    </div>
                    <p
                      className="text-lg font-medium leading-relaxed opacity-80"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {selectedMaterial.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-8">
                    {[
                      {
                        label: "Verified Purity",
                        value: `${selectedMaterial.purity}%`,
                        sub: "Laboratory Confirmed",
                      },
                      {
                        label: "Batch Volume",
                        value: `${selectedMaterial.quantity} ${selectedMaterial.unit}`,
                        sub: "Ready for Dispatch",
                      },
                      {
                        label: "Ecology Impact",
                        value: `-${selectedMaterial.carbonSaved}kg`,
                        sub: "Carbon Offset Savings",
                        color: "var(--danger)",
                      },
                      {
                        label: "Protocol Price",
                        value: `₹${selectedMaterial.price}`,
                        sub: `per ${selectedMaterial.unit}`,
                        color: "var(--teal-light)",
                      },
                    ].map((item, i) => (
                      <div key={i} className="space-y-1.5">
                        <p
                          style={{
                            color: "var(--text-muted)",
                            fontSize: 11,
                            fontWeight: 900,
                          }}
                          className="uppercase tracking-[0.1em] font-mono"
                        >
                          {item.label}
                        </p>
                        <p
                          style={{
                            color: item.color || "var(--text-primary)",
                            fontSize: 28,
                            fontWeight: 900,
                            letterSpacing: "-0.03em",
                          }}
                        >
                          {item.value}
                        </p>
                        <p
                          style={{
                            color: "var(--text-muted)",
                            fontSize: 12,
                            fontWeight: 500,
                          }}
                        >
                          {item.sub}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center gap-4 p-6 rounded-[28px] bg-black/5 border border-black/5">
                      <Building2 size={28} className="text-teal-500 shrink-0" />
                      <div>
                        <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mb-0.5 font-mono">
                          Supplier Node
                        </p>
                        <p className="text-lg text-zinc-500 font-bold tracking-tight">
                          {selectedMaterial.seller}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <button
                        className="flex-[2] py-5 bg-teal-500 hover:bg-teal-400 transition-all text-black font-black text-base tracking-[0.1em] rounded-3xl flex items-center justify-center gap-3 shadow-[0_15px_30px_rgba(20,212,168,0.25)]"
                        onClick={handleAcquireResource}
                      >
                        INITIATE ACQUISITION
                        <ChevronRight size={22} strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- LIST RESOURCE MODAL (LIVE PREVIEW ARCHITECTURE) --- */}
      <AnimatePresence>
        {isListingModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-end justify-end p-4 md:pt-12 md:pb-4 md:px-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsListingModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 40 }}
              className="relative w-full max-w-5xl h-auto max-h-[90vh] rounded-[32px] overflow-hidden shadow-2xl md:mr-10"
              style={{
                background: "var(--bg)",
                border: "1px solid var(--border)",
              }}
            >
              {/* Close Button */}
              <button
                onClick={() => setIsListingModalOpen(false)}
                className="absolute top-6 right-6 w-10 h-10 rounded-xl flex items-center justify-center bg-black/5 hover:bg-black/10 text-gray-500 hover:text-red-500 transition-all z-[110]"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col lg:flex-row">
                {/* Left Side: Planning Form */}
                <div className="w-full lg:w-[50%] p-6 lg:p-10 overflow-y-auto">
                  <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-[1px] bg-teal-500/50" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em] text-teal-600 font-mono">
                        Resource Registration
                      </span>
                    </div>
                    <h2
                      className="text-3xl font-black mb-2 italic tracking-tight"
                      style={{
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-serif)",
                      }}
                    >
                      List Materials
                    </h2>
                    <p
                      className="text-xs font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Inject verified inventory into the circular ecosystem.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                          Batch Identity
                        </label>
                        <div className="relative">
                          <Layers
                            className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80 font-bold"
                            size={18}
                          />
                          <input
                            type="text"
                            placeholder="e.g. Cleansed Ocean Polymer Pellets"
                            value={listingForm.name}
                            onChange={(e) =>
                              setListingForm({
                                ...listingForm,
                                name: e.target.value,
                              })
                            }
                            className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all font-bold"
                            style={{ color: "var(--text-primary)" }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Category
                          </label>
                          <div className="relative">
                            <Package
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80"
                              size={18}
                            />
                            <select
                              value={listingForm.type}
                              onChange={(e) =>
                                setListingForm({
                                  ...listingForm,
                                  type: e.target.value,
                                })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] font-bold outline-none appearance-none focus:ring-2 focus:ring-teal-500/30 transition-all"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {categories
                                .filter((c) => c !== "All")
                                .map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Protocol Price (₹)
                          </label>
                          <div className="relative">
                            <IndianRupee
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80"
                              size={18}
                            />
                            <input
                              type="number"
                              placeholder="Price / Unit"
                              value={listingForm.price || ""}
                              onChange={(e) =>
                                setListingForm({
                                  ...listingForm,
                                  price: Number(e.target.value),
                                })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] font-bold outline-none focus:ring-2 focus:ring-teal-500/30 transition-all"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Purity (%)
                          </label>
                          <div className="relative">
                            <ShieldCheck
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80"
                              size={18}
                            />
                            <input
                              type="number"
                              placeholder="99.5"
                              value={listingForm.purity}
                              onChange={(e) =>
                                setListingForm({
                                  ...listingForm,
                                  purity: Number(e.target.value),
                                })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] font-bold outline-none focus:ring-2 focus:ring-teal-500/30 transition-all"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Quantity (KG)
                          </label>
                          <div className="relative">
                            <Scale
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80"
                              size={18}
                            />
                            <input
                              type="number"
                              placeholder="Batch Volume"
                              value={listingForm.quantity || ""}
                              onChange={(e) =>
                                setListingForm({
                                  ...listingForm,
                                  quantity: Number(e.target.value),
                                })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] font-bold outline-none focus:ring-2 focus:ring-teal-500/30 transition-all"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                          Resource Context
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Describe the material provenance..."
                          value={listingForm.description}
                          onChange={(e) =>
                            setListingForm({
                              ...listingForm,
                              description: e.target.value,
                            })
                          }
                          className="w-full bg-black/5 border border-black/10 rounded-none px-6 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all resize-none font-medium leading-relaxed h-28"
                          style={{ color: "var(--text-primary)" }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pt-2">
                      <div className="flex-1 relative">
                        <input
                          type="file"
                          accept="image/*"
                          className="absolute inset-0 opacity-0 cursor-pointer z-10"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              const url = URL.createObjectURL(file);
                              setListingForm({ ...listingForm, image: url });
                            }
                          }}
                        />
                        <button
                          className="w-full flex items-center justify-center gap-2 py-4 rounded-[20px] bg-black/5 text-[12px] font-black uppercase tracking-wider border text-var(--text-primary) hover:bg-black/10 transition-all group"
                          style={{ borderColor: "var(--border)" }}
                        >
                          <ImageIcon size={18} className="text-teal-500" />
                          Attach Media
                        </button>
                      </div>
                      <button
                        onClick={handleListMaterial}
                        className="flex-[2] flex items-center justify-center gap-2 py-4 rounded-[20px] bg-teal-500 text-[12px] font-black uppercase tracking-widest text-white hover:bg-teal-600 transition-all shadow-lg"
                      >
                        Deploy Resource
                        <Send size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Side: Virtual Command (Preview) */}
                <div
                  className="hidden lg:flex w-[50%] p-10 flex-col items-center overflow-y-auto scrollbar-none"
                  style={{
                    background: "var(--surface-container-low)",
                    borderLeft: "1px solid var(--border)",
                  }}
                >
                  <div className="w-full max-w-sm space-y-6 my-auto py-8">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center border border-teal-500/20">
                        <Sparkles size={20} className="text-teal-500" />
                      </div>
                      <h4
                        className="text-xs font-black uppercase tracking-widest"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Live Marketplace Preview
                      </h4>
                    </div>

                    <div
                      className="group rounded-[42px] overflow-hidden flex flex-col h-full transition-all shadow-xl w-full"
                      style={{
                        background: "var(--surface-container-low)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      {/* Image & Valuation Header */}
                      <div className="relative h-64 overflow-hidden bg-black/5">
                        {listingForm.image && (
                          <motion.img
                            initial={{ scale: 1 }}
                            animate={{ scale: 1.05 }}
                            src={listingForm.image}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />

                        {/* Valuation Plate */}
                        <div
                          className="absolute top-6 right-6 px-5 py-2.5 rounded-[22px] backdrop-blur-md border border-white/10 shadow-2xl"
                          style={{ background: "rgba(20, 212, 168, 0.25)" }}
                        >
                          <div className="flex flex-col items-end">
                            <span
                              className="text-[10px] font-black text-teal-400 uppercase tracking-widest mb-0.5"
                              style={{ color: "#fff", opacity: 0.8 }}
                            >
                              Valuation
                            </span>
                            <p className="text-xl font-black text-white leading-none">
                              ₹{listingForm.price || 0}
                              <span className="text-xs opacity-60 ml-1">
                                /{listingForm.unit}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Node Indicator */}
                        <div className="absolute bottom-6 left-6 flex items-center gap-3">
                          <div
                            className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse"
                            style={{ boxShadow: "0 0 10px var(--teal)" }}
                          />
                          <span
                            style={{
                              color: "white",
                              fontSize: 11,
                              fontWeight: 900,
                              fontFamily: "var(--font-mono)",
                              letterSpacing: "0.1em",
                            }}
                            className="uppercase"
                          >
                            NODE: PREVIEW
                          </span>
                        </div>
                      </div>

                      {/* Content Section */}
                      <div className="p-8 flex-1 flex flex-col">
                        <div className="space-y-4 mb-8">
                          <div className="flex items-center justify-between">
                            <div
                              className="px-3 py-1 rounded-full border border-teal-500/20 text-[10px] font-black uppercase tracking-widest"
                              style={{
                                color: "var(--teal-light)",
                                background: "var(--teal-dim)",
                              }}
                            >
                              {listingForm.type} / GRADE-{listingForm.grade}
                            </div>
                            <div className="flex items-center gap-1.5 text-teal-500">
                              <ShieldCheck size={14} />
                              <span className="text-[10px] font-black uppercase">
                                Verified
                              </span>
                            </div>
                          </div>

                          <h3
                            className="text-2xl font-bold tracking-tight leading-snug"
                            style={{
                              color: "var(--text-primary)",
                              fontFamily: "var(--font-serif)",
                            }}
                          >
                            {listingForm.name || "Resource Metadata..."}
                          </h3>

                          <p
                            className="text-[13px] leading-relaxed opacity-70 line-clamp-2"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {listingForm.description ||
                              "Verified industrial feedstock processed under environmental protocol alpha."}
                          </p>
                        </div>

                        {/* Operational Metrics (Synced with Actual) */}
                        <div className="space-y-5 bg-black/5 p-6 rounded-[28px] border border-black/5">
                          <div className="space-y-2.5">
                            <div className="flex justify-between items-center text-[11px] font-black tracking-wider uppercase">
                              <span
                                className="flex items-center gap-2"
                                style={{ color: "var(--text-muted)" }}
                              >
                                <ShieldCheck
                                  size={14}
                                  className="text-teal-500"
                                />
                                Resource Purity
                              </span>
                              <span style={{ color: "var(--text-primary)" }}>
                                {listingForm.purity}%
                              </span>
                            </div>
                            <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-teal-500 rounded-full shadow-[0_0_12px_rgba(20,212,168,0.5)]"
                                style={{ width: `${listingForm.purity}%` }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-0.5">
                              <p
                                style={{
                                  color: "var(--text-muted)",
                                  fontSize: 10,
                                  fontWeight: 800,
                                }}
                                className="uppercase tracking-widest text-[9px]"
                              >
                                Yield Score
                              </p>
                              <p
                                style={{
                                  color: "var(--text-primary)",
                                  fontSize: 16,
                                  fontWeight: 900,
                                }}
                              >
                                {listingForm.yield}%
                              </p>
                            </div>
                            <div className="space-y-0.5">
                              <p
                                style={{
                                  color: "var(--text-muted)",
                                  fontSize: 10,
                                  fontWeight: 800,
                                }}
                                className="uppercase tracking-widest text-[9px]"
                              >
                                Inventory
                              </p>
                              <p
                                style={{
                                  color: "var(--text-primary)",
                                  fontSize: 16,
                                  fontWeight: 900,
                                }}
                              >
                                {listingForm.quantity} {listingForm.unit}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div
                          className="mt-8 flex items-center justify-center py-4 rounded-[22px] text-[15px] font-bold tracking-[0.1em] border"
                          style={{
                            background: "var(--teal-dim)",
                            color: "var(--teal-light)",
                            borderColor: "rgba(20, 212, 168, 0.2)",
                          }}
                        >
                          PREVIEW MODE
                        </div>
                      </div>
                    </div>

                    <p className="text-[10px] text-center font-mono text-teal-600 uppercase tracking-[0.3em]">
                      Protocol Synchronized
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
