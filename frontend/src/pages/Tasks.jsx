import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, MapPin, Navigation, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Card from "../components/ui/Card.jsx";
import Badge from "../components/ui/Badge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { fmtKg } from "../utils/formatters.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { fieldWorkerCopy } from "../i18n/fieldWorkerCopy.js";
import { materialColorHex } from "../theme/materialTheme.js";

const INITIAL_TASKS = [
  {
    task_id: "TSK-001",
    bin_id: "BIN-042",
    location: "Andheri East",
    address: "Near Chakala Metro, Bin #42",
    material_expected: "PET",
    weight_range: "50–200 kg",
    gps_lat: 19.1136,
    gps_lng: 72.8697,
    status: "PENDING",
  },
  {
    task_id: "TSK-002",
    bin_id: "BIN-017",
    location: "Jogeshwari",
    address: "SV Road, Near Station West",
    material_expected: "HDPE",
    weight_range: "Under 50 kg",
    gps_lat: 19.1382,
    gps_lng: 72.8492,
    status: "COMPLETED",
  },
  {
    task_id: "TSK-003",
    bin_id: "BIN-091",
    location: "Goregaon",
    address: "Aarey Colony Gate, West",
    material_expected: "MIXED",
    weight_range: "50–200 kg",
    gps_lat: 19.1663,
    gps_lng: 72.8526,
    status: "PENDING",
  },
];

const MATERIALS = ["PET", "HDPE", "MIXED", "EWASTE", "CARDBOARD"];
const WEIGHT_OPTIONS = ["Under 50 kg", "50–200 kg", "Over 200 kg"];

export default function Tasks() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const c = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en;
  const navigate = useNavigate();
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [sheetTask, setSheetTask] = useState(null);
  const [toast, setToast] = useState(null);

  // Prevent background scroll when sheet is open
  useEffect(() => {
    if (sheetTask) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [sheetTask]);

  // Demo requirement: show worker identity/location in selected language when possible.
  const displayName =
    user?.email === "worker@circulens.app" ?
      (c.demoWorkerName ?? user?.name)
    : user?.name;

  const displayLocation = (binId, fallback) => {
    if (binId === "BIN-042") return c.locationAndheriEast ?? fallback;
    if (binId === "BIN-017") return c.locationJogeshwari ?? fallback;
    if (binId === "BIN-091") return c.locationGoregaon ?? fallback;
    return fallback;
  };

  const displayAddress = (binId, fallback) => {
    if (binId === "BIN-042") return c.addressBIN042 ?? fallback;
    if (binId === "BIN-017") return c.addressBIN017 ?? fallback;
    if (binId === "BIN-091") return c.addressBIN091 ?? fallback;
    return fallback;
  };

  const pending = tasks.filter((t) => t.status === "PENDING");
  const completed = tasks.filter((t) => t.status === "COMPLETED");
  const allDone = pending.length === 0;

  // Stored values remain English; we localize display labels only.
  const weightDisplay = (v) => {
    switch (v) {
      case "Under 50 kg":
        return c.weightUnder50Label;
      case "50–200 kg":
        return c.weight50To200Label;
      case "Over 200 kg":
        return c.weightOver200Label;
      default:
        return v;
    }
  };

  const openSheet = (task) => setSheetTask(task);
  const closeSheet = () => setSheetTask(null);

  const completeTask = useCallback(
    (taskId) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.task_id === taskId ? { ...t, status: "COMPLETED" } : t,
        ),
      );
      closeSheet();
      const batchId = `B-20260325-${String(Math.floor(Math.random() * 9000) + 1000)}`;
      setToast(c.pickupLoggedToast(batchId));
      setTimeout(() => setToast(null), 3000);
    },
    [c],
  );

  const totalEstKg = completed.length * 227;
  const totalCO2 = Math.round(totalEstKg * 1.8);

  return (
    <div
      style={{
        background: "var(--bg)",
        minHeight: "100vh",
        maxWidth: 480,
        margin: "0 auto",
        padding: "0 16px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            className="fixed top-4 left-1/2 z-50 px-4 py-3 rounded-xl"
            style={{
              transform: "translateX(-50%)",
              background: "var(--success)",
              color: "#fff",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-mono)",
              boxShadow: "0 4px 20px rgba(34,197,94,0.3)",
              maxWidth: 400,
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Greeting header */}
      <div className="py-6">
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: 28,
            fontWeight: 900,
            color: "var(--text-primary)",
            margin: "0 0 4px",
            letterSpacing: "-0.5px",
          }}
        >
          {c.goodMorning((displayName ?? "Worker").split(" ")[0] ?? "Worker")}
        </h1>
        <p
          style={{
            color: "var(--text-muted)",
            fontSize: 13,
            fontFamily: "var(--font-mono)",
            marginBottom: 4,
          }}
        >
          {c.dateLine}
        </p>
        <Badge variant="default">{c.workerZoneBadge}</Badge>
        <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 10 }}>
          {c.tasksSectionOneLiner ?? c.tasksScreenHelp}
        </p>
      </div>

      {/* All done congratulations */}
      <AnimatePresence>
        {allDone && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-12 mb-6 rounded-2xl"
            style={{
              background:
                "linear-gradient(135deg, rgba(34,197,94,0.1), var(--card))",
              border: "1px solid rgba(34,197,94,0.3)",
            }}
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
              className="inline-flex p-5 rounded-full mb-5"
              style={{ background: "var(--success-dim)" }}
            >
              <CheckCircle size={48} style={{ color: "var(--success)" }} />
            </motion.div>
            <h2
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: 22,
                fontWeight: 900,
                color: "var(--text-primary)",
                marginBottom: 8,
              }}
            >
              {c.allDoneTitle}
            </h2>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: 14,
                marginBottom: 16,
              }}
            >
              {c.allDoneSub}
            </p>
            <div
              className="flex items-center justify-center gap-6 text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              <span>{c.pickupsCount(completed.length)}</span>
              <span>
                ~{fmtKg(totalEstKg)} {c.estimatedLabel}
              </span>
              <span style={{ color: "var(--success)" }}>
                {fmtKg(totalCO2)} CO₂
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Today's tasks */}
      <p
        style={{
          color: "var(--text-muted)",
          fontSize: 10,
          fontFamily: "var(--font-mono)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          marginBottom: 12,
        }}
      >
        {c.todayTasks(pending.length)}
      </p>

      <div className="flex flex-col gap-3 mb-6">
        <AnimatePresence>
          {/* Pending tasks first, then completed */}
          {[...pending, ...completed].map((task, i) => {
            const isDone = task.status === "COMPLETED";
            const matColor = materialColorHex(task.material_expected);

            return (
              <motion.div
                key={task.task_id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card
                  className="overflow-hidden"
                  style={{
                    opacity: isDone ? 0.5 : 1,
                    minHeight: isDone ? "auto" : 160,
                  }}
                >
                  {isDone ?
                    /* Collapsed completed card */
                    <div className="flex items-center gap-3 px-4 py-3">
                      <CheckCircle
                        size={20}
                        style={{ color: "var(--success)" }}
                      />
                      <div className="flex-1">
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 12,
                            color: "var(--text-secondary)",
                          }}
                        >
                          {task.bin_id}
                        </span>
                        <span
                          style={{
                            color: "var(--text-muted)",
                            fontSize: 12,
                            marginLeft: 8,
                          }}
                        >
                          {task.location}
                        </span>
                      </div>
                      <Badge variant="success">{c.doneLabel}</Badge>
                    </div>
                  : /* Expanded pending card — large tap target */
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 18,
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              margin: 0,
                            }}
                          >
                            {task.bin_id}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <MapPin
                              size={12}
                              style={{ color: "var(--text-muted)" }}
                            />
                            <span
                              style={{
                                color: "var(--text-secondary)",
                                fontSize: 13,
                              }}
                            >
                              {displayLocation(task.bin_id, task.location)}
                            </span>
                          </div>
                          <p
                            style={{
                              color: "var(--text-muted)",
                              fontSize: 11,
                              marginTop: 2,
                            }}
                          >
                            {displayAddress(task.bin_id, task.address)}
                          </p>
                        </div>
                        <Badge variant="warning">{c.pendingLabel}</Badge>
                      </div>

                      <div className="flex items-center gap-3 mb-4">
                        <span
                          className="px-2.5 py-1 rounded-md text-xs font-medium"
                          style={{
                            background: `${matColor}22`,
                            color: matColor,
                            fontFamily: "var(--font-mono)",
                            fontSize: 13,
                          }}
                        >
                          {task.material_expected}
                        </span>
                        <span
                          style={{ color: "var(--text-muted)", fontSize: 12 }}
                        >
                          {c.estPrefix} {weightDisplay(task.weight_range)}
                        </span>
                      </div>

                      {/* Action buttons */}
                      <div className="flex gap-3">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${task.gps_lat},${task.gps_lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-medium transition-all"
                          style={{
                            background: "var(--amber-dim)",
                            border: "1px solid var(--amber)",
                            color: "var(--amber)",
                            textDecoration: "none",
                          }}
                        >
                          <Navigation size={16} />
                          📍 {c.navigateCta}
                        </a>
                        <button
                          onClick={() => openSheet(task)}
                          className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-medium"
                          style={{
                            background: "var(--teal)",
                            border: "none",
                            color: "#fff",
                            cursor: "pointer",
                            fontSize: 14,
                          }}
                        >
                          <CheckCircle size={16} />✓ {c.logPickupCta}
                        </button>
                      </div>
                    </div>
                  }
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Bottom sheet */}
      <AnimatePresence>
        {sheetTask && (
          <BottomSheet
            task={sheetTask}
            onClose={closeSheet}
            onSubmit={completeTask}
            copy={c}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/** Bottom sheet log pickup flow */
function BottomSheet({ task, onClose, onSubmit, copy }) {
  const [material, setMaterial] = useState(task.material_expected);
  const [weightRange, setWeightRange] = useState(task.weight_range);
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Stored weight option values stay in English; only the UI label is localized.
  const weightDisplay = (v) => {
    switch (v) {
      case "Under 50 kg":
        return copy.weightUnder50Label ?? v;
      case "50–200 kg":
        return copy.weight50To200Label ?? v;
      case "Over 200 kg":
        return copy.weightOver200Label ?? v;
      default:
        return v;
    }
  };

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGps({
            lat: pos.coords.latitude.toFixed(4),
            lng: pos.coords.longitude.toFixed(4),
          });
          setGpsLoading(false);
        },
        () => {
          setGps({
            lat: task.gps_lat.toFixed(4),
            lng: task.gps_lng.toFixed(4),
          });
          setGpsLoading(false);
        },
        { timeout: 5000 },
      );
    } else {
      setGps({ lat: task.gps_lat.toFixed(4), lng: task.gps_lng.toFixed(4) });
      setGpsLoading(false);
    }
  }, [task]);

  const handleSubmit = () => {
    setSubmitting(true);
    setTimeout(() => {
      onSubmit(task.task_id);
    }, 1000);
  };

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-40"
        style={{ background: "var(--glass)" }}
      />
      {/* Sheet */}
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: -60 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="fixed bottom-0 left-0 right-0 z-50 rounded-2xl"
        style={{
          background: "var(--card)",
          maxHeight: "80vh",
          overflowY: "auto",
          maxWidth: 456, // Adjusted to fit with margins if needed, or keep 480
          margin: "0 auto 12px auto",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.4)",
        }}
      >
        {/* Drag handle */}
        <div className="flex justify-center py-3">
          <div
            className="w-10 h-1 rounded-full"
            style={{ background: "var(--border)" }}
          />
        </div>

        <div className="px-5 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2
              style={{
                color: "var(--text-primary)",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              {copy.logPickupSheetTitle(task.bin_id)}
            </h2>
            <button
              onClick={onClose}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Step 1: GPS */}
          <div className="mb-5">
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              {copy.stepGps}
            </p>
            <div
              className="flex items-center gap-3 p-3 rounded-lg"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <motion.div
                animate={gpsLoading ? { scale: [1, 1.2, 1] } : {}}
                transition={gpsLoading ? { repeat: Infinity, duration: 1 } : {}}
              >
                <MapPin
                  size={18}
                  style={{
                    color: gpsLoading ? "var(--amber)" : "var(--success)",
                  }}
                />
              </motion.div>
              {gpsLoading ?
                <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                  {copy.gpsFetching}
                </span>
              : <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 13,
                    color: "var(--text-primary)",
                  }}
                >
                  📍 {gps?.lat}° N, {gps?.lng}° E
                </span>
              }
            </div>
          </div>

          {/* Step 2: Material */}
          <div className="mb-5">
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              {copy.stepMaterial}
            </p>
            <div className="flex flex-wrap gap-2">
              {MATERIALS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMaterial(m)}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium transition-all"
                  style={{
                    background:
                      material === m ? "var(--teal-dim)" : "var(--surface)",
                    border: `2px solid ${material === m ? "var(--teal)" : "var(--border)"}`,
                    color:
                      material === m ? "var(--teal-light)" : (
                        "var(--text-secondary)"
                      ),
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer",
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Weight estimate */}
          <div className="mb-5">
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              {copy.stepWeight}
            </p>
            <div className="flex flex-col gap-2">
              {WEIGHT_OPTIONS.map((w) => (
                <button
                  key={w}
                  onClick={() => setWeightRange(w)}
                  className="w-full py-3.5 rounded-lg text-sm font-medium text-left px-4 transition-all"
                  style={{
                    background:
                      weightRange === w ? "var(--teal-dim)" : "var(--surface)",
                    border: `2px solid ${weightRange === w ? "var(--teal)" : "var(--border)"}`,
                    color:
                      weightRange === w ? "var(--teal-light)" : (
                        "var(--text-secondary)"
                      ),
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer",
                  }}
                >
                  {weightDisplay(w)}
                </button>
              ))}
            </div>
          </div>

          {/* Submit button */}
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full rounded-xl text-base font-bold flex items-center justify-center gap-2"
            style={{
              background: submitting ? "var(--success)" : "var(--teal)",
              border: "none",
              color: "#fff",
              cursor: submitting ? "default" : "pointer",
              height: 60,
              fontSize: 16,
              fontFamily: "var(--font-sans)",
            }}
          >
            {submitting ?
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  border: "2px solid #fff",
                  borderTopColor: "transparent",
                }}
              />
            : <>{copy.logPickupSubmit}</>}
          </motion.button>
        </div>
      </motion.div>
    </>
  );
}
