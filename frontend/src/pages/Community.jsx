import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Heart,
  Share2,
  MapPin,
  Calendar,
  Plus,
  Search,
  Filter,
  User,
  Image as ImageIcon,
  Send,
  X,
  CalendarCheck,
  CheckCircle2,
  Briefcase,
  Layers,
  Sparkles,
  TrendingUp,
  Map,
  Hash,
} from "lucide-react";
import PageWrapper from "../components/layout/PageWrapper.jsx";
import { COMMUNITY_POSTS } from "../data/community.js";

/**
 * Community Page - Awareness for Cleanliness Drives in Mumbai.
 * Theme-aware coordination hub for Verified Partners.
 */
export default function Community() {
  const [posts, setPosts] = useState(COMMUNITY_POSTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Modal Form State
  const [form, setForm] = useState({
    title: "",
    location: "",
    description: "",
    date: new Date().toISOString().split("T")[0],
    tags: "",
    image:
      "https://images.unsplash.com/photo-1544200175-968a9a304e21?auto=format&fit=crop&q=80&w=1000",
  });

  // Prevent background scroll when modal is active
  useEffect(() => {
    if (showCreateModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [showCreateModal]);

  const handleLike = (id) => {
    setPosts(
      posts.map((post) =>
        post.id === id ?
          { ...post, likes: post.likes + 1, liked: !post.liked }
        : post,
      ),
    );
  };

  const handleRSVP = (id) => {
    setPosts(
      posts.map((post) =>
        post.id === id ?
          {
            ...post,
            rsvps: post.rsvps + (post.rsvped ? -1 : 1),
            rsvped: !post.rsvped,
          }
        : post,
      ),
    );
  };

  const filteredPosts = posts.filter(
    (post) =>
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.location.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <PageWrapper>
      {/* --- Optimized Header --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h1
            className="text-4xl font-black tracking-tight mb-2"
            style={{
              color: "var(--text-primary)",
              fontFamily: "var(--font-serif)",
              letterSpacing: "-0.02em",
            }}
          >
            Mumbai Cleanliness Community
          </h1>
          <p
            className="text-base"
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-sans)",
            }}
          >
            Coordinate high-impact sustainability drives with verified city
            partners.
          </p>
        </div>

        <motion.button
          whileHover={{
            scale: 1.05,
            boxShadow: "0 0 25px rgba(20, 212, 168, 0.3)",
          }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowCreateModal(true)}
          className="flex items-center justify-center gap-2.5 px-8 py-4 rounded-[20px] transition-all font-bold"
          style={{
            background:
              "linear-gradient(135deg, var(--teal) 0%, var(--teal-dark, #0a7e6e) 100%)",
            color: "var(--bg)", // White in dark mode, black in light mode (assuming --bg logic)
            fontSize: "15px",
          }}
        >
          <Plus size={22} strokeWidth={2.5} />
          Organize a Drive
        </motion.button>
      </div>

      {/* --- Refined Search & Filters --- */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-10">
        <motion.div
          whileHover={{ scale: 1.01 }}
          className="md:col-span-12 lg:col-span-8 relative group"
        >
          <Search
            className="absolute left-6 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-teal-500"
            size={20}
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            placeholder="Search by area (Bandra, Worli, Juhu...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-16 pr-6 py-5 rounded-[24px] text-[16px] outline-none transition-all shadow-md font-medium border"
            style={{
              background: "var(--surface-container-high)",
              color: "var(--text-primary)",
              borderColor: "var(--border)",
            }}
          />
        </motion.div>
        <div className="md:col-span-12 lg:col-span-4 flex gap-3">
          <motion.button
            whileHover={{
              y: -3,
              background: "var(--surface-container-highest)",
              boxShadow: "0 12px 24px -8px rgba(0,0,0,0.2)",
            }}
            whileTap={{ scale: 0.95 }}
            onClick={() =>
              setPosts([...COMMUNITY_POSTS].sort((a, b) => b.id - a.id))
            }
            className="flex-1 flex items-center justify-center gap-2.5 rounded-[22px] px-4 py-5 text-base font-bold transition-all border border-[var(--border)] shadow-md"
            style={{
              background: "var(--surface-container-high)",
              color: "var(--text-primary)",
            }}
          >
            <Filter size={20} className="text-teal-500" />
            Latest
          </motion.button>
          <motion.button
            whileHover={{
              y: -3,
              background: "var(--surface-container-highest)",
              boxShadow: "0 12px 24px -8px rgba(20, 212, 168, 0.2)",
            }}
            whileTap={{ scale: 0.95 }}
            onClick={() =>
              setPosts([...COMMUNITY_POSTS].sort((a, b) => b.likes - a.likes))
            }
            className="flex-1 flex items-center justify-center gap-2.5 rounded-[22px] px-4 py-5 text-base font-bold transition-all border border-[var(--teal-dim)] shadow-md"
            style={{
              background: "var(--surface-container-high)",
              color: "var(--teal)",
            }}
          >
            <TrendingUp size={20} />
            Trending
          </motion.button>
        </div>
      </div>

      {/* --- High-Fidelity Post Feed --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <AnimatePresence>
          {filteredPosts.map((post, idx) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="group rounded-[36px] overflow-hidden flex flex-col h-full transition-all hover:shadow-2xl hover:-translate-y-1"
              style={{
                background: "var(--surface-container-low)",
                border: "1px solid var(--border)",
                boxShadow: "0 20px 40px rgba(0,0,0,0.05)",
              }}
            >
              {/* Image Header */}
              <div className="relative h-56 overflow-hidden bg-var(--surface-container-high)">
                <motion.img
                  src={post.image}
                  alt={post.title}
                  loading="lazy"
                  initial={{ scale: 1 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ duration: 1.8, ease: [0.33, 1, 0.68, 1] }}
                  className="w-full h-full object-cover origin-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute top-5 left-5 flex gap-2">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md border border-white/10"
                      style={{
                        background: "rgba(20, 212, 168, 0.25)",
                        color: "#fff",
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Content Layer */}
              <div className="p-8 flex-1 flex flex-col">
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden border border-teal-500/20"
                    style={{ background: "var(--teal-dim)" }}
                  >
                    <div className="w-full h-full bg-teal-500/5 flex items-center justify-center font-black text-teal-500 text-xs">
                      {post.organizer.charAt(0)}
                    </div>
                  </div>
                  <div>
                    <p
                      className="text-xs font-bold leading-none mb-1"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {post.organizer}
                    </p>
                    <p className="text-[10px] font-mono text-teal-600 uppercase tracking-wider">
                      {post.role}
                    </p>
                  </div>
                </div>

                <h3
                  className="text-xl font-bold mb-3 tracking-tight leading-snug"
                  style={{
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-serif)",
                  }}
                >
                  {post.title}
                </h3>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-6">
                  <div
                    className="flex items-center gap-2 text-xs font-semibold"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <MapPin size={14} className="text-teal-500" />
                    {post.location}
                  </div>
                  <div
                    className="flex items-center gap-2 text-xs font-semibold"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Calendar size={14} className="text-teal-500" />
                    {post.date}
                  </div>
                </div>

                <p
                  className="text-[14px] leading-relaxed mb-8 opacity-70 line-clamp-3"
                  style={{ color: "var(--text-primary)" }}
                >
                  {post.description}
                </p>

                {/* Professional Interaction Footer */}
                <div
                  className="mt-auto pt-6 border-t flex flex-col gap-5 border-black/5"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex gap-4">
                    <motion.button
                      whileHover={{
                        scale: 1.02,
                        boxShadow: "0 10px 25px -5px rgba(20, 212, 168, 0.2)",
                      }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleRSVP(post.id)}
                      className="flex-1 flex items-center justify-center gap-2.5 py-4 rounded-[22px] text-[15px] font-bold transition-all"
                      style={{
                        background:
                          post.rsvped ? "var(--teal-dim)" : (
                            "var(--text-primary)"
                          ),
                        color: post.rsvped ? "var(--teal)" : "var(--bg)",
                        boxShadow:
                          post.rsvped ? "none" : "0 8px 16px rgba(0,0,0,0.1)",
                      }}
                    >
                      {post.rsvped ?
                        <CheckCircle2 size={20} strokeWidth={3} />
                      : <CalendarCheck size={20} strokeWidth={2.5} />}
                      {post.rsvped ?
                        "Joined Initiative"
                      : "Join Community Drive"}
                    </motion.button>

                    <motion.button
                      whileHover={{
                        scale: 1.05,
                        background: "var(--surface-container-high)",
                        color: "var(--teal)",
                      }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        const shareData = {
                          title: post.title,
                          text: `Join the ${post.title} initiative in ${post.location}.`,
                          url: window.location.href,
                        };
                        if (navigator.share) {
                          navigator.share(shareData).catch(console.error);
                        } else {
                          navigator.clipboard.writeText(window.location.href);
                          alert(
                            "Link copied to clipboard! Protocol established.",
                          );
                        }
                      }}
                      className="w-14 h-14 rounded-[22px] flex items-center justify-center transition-all border text-gray-400"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <Share2 size={22} />
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {filteredPosts.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="col-span-full py-20 text-center"
          >
            <div className="w-20 h-20 bg-var(--surface-container-high) rounded-full flex items-center justify-center mx-auto mb-6 border border-dashed border-var(--border)">
              <Search size={32} className="text-gray-500 opacity-20" />
            </div>
            <h3
              className="text-xl font-bold mb-2"
              style={{ color: "var(--text-primary)" }}
            >
              No Initiatives Found
            </h3>
            <p style={{ color: "var(--text-muted)" }}>
              Adjust your filters or search terms for the city of Mumbai.
            </p>
          </motion.div>
        )}
      </div>

      {/* --- PREVIEW MODAL --- */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-[100] flex items-end justify-end p-4 md:pt-12 md:pb-4 md:px-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 40 }}
              className="relative w-full max-w-6xl h-auto max-h-[90vh] rounded-[42px] overflow-hidden shadow-2xl md:mr-10"
              style={{
                background: "var(--bg)",
                border: "1px solid var(--border)",
              }}
            >
              {/* Close Button */}
              <button
                onClick={() => setShowCreateModal(false)}
                className="absolute top-6 right-6 w-10 h-10 rounded-xl flex items-center justify-center bg-black/5 hover:bg-black/10 text-gray-500 hover:text-red-500 transition-all z-[110]"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col lg:flex-row">
                {/* Left Side: Planning Form */}
                <div className="w-full lg:w-[50%] p-8 lg:p-12 overflow-y-auto">
                  <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-[1px] bg-teal-500/50" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em] text-teal-600 font-mono">
                        Initiative Protocol
                      </span>
                    </div>
                    <h2
                      className="text-4xl font-black mb-2 italic tracking-tight"
                      style={{
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-serif)",
                      }}
                    >
                      Launch a Post
                    </h2>
                    <p
                      className="text-xs font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Define your next community cleanliness drive.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                          Drive Identity
                        </label>
                        <div className="relative">
                          <Layers
                            className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80 font-bold"
                            size={18}
                          />
                          <input
                            type="text"
                            placeholder="e.g. Mahim Foreshore Reclamation"
                            value={form.title}
                            onChange={(e) =>
                              setForm({ ...form, title: e.target.value })
                            }
                            className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all font-bold"
                            style={{ color: "var(--text-primary)" }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Area
                          </label>
                          <div className="relative">
                            <MapPin
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80"
                              size={18}
                            />
                            <input
                              type="text"
                              placeholder="Select location..."
                              value={form.location}
                              onChange={(e) =>
                                setForm({ ...form, location: e.target.value })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all font-bold"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                            Date
                          </label>
                          <div className="relative">
                            <Calendar
                              className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80 pointer-events-none"
                              size={18}
                            />
                            <input
                              type="date"
                              value={form.date}
                              onChange={(e) =>
                                setForm({ ...form, date: e.target.value })
                              }
                              className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all font-bold [color-scheme:dark] accent-teal-500"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                          Contextual Tags
                        </label>
                        <div className="relative">
                          <Hash
                            className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-800/80 font-bold"
                            size={18}
                          />
                          <input
                            type="text"
                            placeholder="e.g. #Cleanup #Mumbaikar #OceanGuardians"
                            value={form.tags}
                            onChange={(e) =>
                              setForm({ ...form, tags: e.target.value })
                            }
                            className="w-full bg-black/5 border border-black/10 rounded-none pl-14 pr-8 py-4 text-[14px] outline-none focus:ring-2 focus:ring-teal-500/30 transition-all font-bold"
                            style={{ color: "var(--text-primary)" }}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em] font-mono ml-1">
                          Description
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Describe the impact goals..."
                          value={form.description}
                          onChange={(e) =>
                            setForm({ ...form, description: e.target.value })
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
                              setForm({ ...form, image: url });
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
                        onClick={() => {
                          setPosts([
                            {
                              ...form,
                              id: Date.now(),
                              organizer: "Aegis Partner",
                              role: "Verified Partner",
                              likes: 0,
                              rsvps: 0,
                              liked: false,
                              rsvped: false,
                            },
                            ...posts,
                          ]);
                          setShowCreateModal(false);
                        }}
                        className="flex-[2] flex items-center justify-center gap-2 py-4 rounded-[20px] bg-teal-500 text-[12px] font-black uppercase tracking-widest text-white hover:bg-teal-600 transition-all shadow-lg"
                      >
                        Publish Protocol
                        <Send size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Side: Virtual Command (Preview) */}
                <div
                  className="hidden lg:flex w-[50%] p-10 flex-col items-center justify-center"
                  style={{
                    background: "var(--surface-container-low)",
                    borderLeft: "1px solid var(--border)",
                  }}
                >
                  <div className="w-full max-w-sm space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center border border-teal-500/20">
                        <Sparkles size={20} className="text-teal-500" />
                      </div>
                      <h4
                        className="text-xs font-black uppercase tracking-widest"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Live Preview
                      </h4>
                    </div>

                    <div
                      className="relative rounded-[32px] overflow-hidden border transition-all shadow-xl max-w-[340px]"
                      style={{
                        background: "var(--surface-container-low)",
                        borderColor: "var(--border)",
                      }}
                    >
                      {/* Image Header */}
                      <div className="h-44 relative overflow-hidden bg-black/5">
                        {form.image && (
                          <img
                            src={form.image}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                      </div>

                      {/* Content Layer (Exact Clone styling) */}
                      <div className="p-6 flex flex-col">
                        {/* Organizer identity */}
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-teal-500/10 border border-teal-500/20 font-black text-teal-500 text-[10px]">
                            P
                          </div>
                          <div>
                            <p
                              className="text-[10px] font-bold leading-none mb-0.5"
                              style={{ color: "var(--text-primary)" }}
                            >
                              Verified Partner
                            </p>
                            <p className="text-[8px] font-mono text-teal-600 uppercase tracking-wider">
                              Impact Hub
                            </p>
                          </div>
                        </div>

                        <h3
                          className="text-lg font-bold mb-2 tracking-tight leading-tight"
                          style={{
                            color: "var(--text-primary)",
                            fontFamily: "var(--font-serif)",
                          }}
                        >
                          {form.title || "Untitled Initiative"}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4">
                          <div
                            className="flex items-center gap-1 text-[10px] font-semibold"
                            style={{ color: "var(--text-muted)" }}
                          >
                            <MapPin size={11} className="text-teal-500" />
                            {form.location || "Mumbai Core"}
                          </div>
                          <div
                            className="flex items-center gap-1 text-[10px] font-semibold"
                            style={{ color: "var(--text-muted)" }}
                          >
                            <Calendar size={11} className="text-teal-500" />
                            {form.date}
                          </div>
                        </div>

                        <p
                          className="text-[11px] leading-relaxed mb-6 opacity-70 line-clamp-3"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {form.description ||
                            "Describe the impact goals and city outcomes..."}
                        </p>

                        {/* Interaction Footer Clone (Exact Mirror) */}
                        <div
                          className="pt-4 border-t flex gap-2 border-black/5"
                          style={{ borderColor: "var(--border)" }}
                        >
                          <div
                            className="flex-1 flex items-center justify-center gap-2.5 py-3 rounded-[22px] text-[11px] font-bold transition-all shadow-sm"
                            style={{
                              background: "var(--text-primary)",
                              color: "var(--bg)",
                            }}
                          >
                            <CalendarCheck size={16} strokeWidth={2.5} />
                            Join Community Drive
                          </div>
                          <div
                            className="h-10 w-10 flex items-center justify-center rounded-[22px] border"
                            style={{ borderColor: "var(--border)" }}
                          >
                            <Share2 size={16} className="text-gray-400" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-[10px] text-center font-mono text-teal-600 uppercase tracking-[0.3em]">
                      System Synchronized
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
