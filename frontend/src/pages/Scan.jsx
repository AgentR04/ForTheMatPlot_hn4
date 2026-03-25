import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle, Package, MapPin, ArrowLeft, Camera,
} from 'lucide-react'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtDateTime } from '../utils/formatters.js'
import { useLanguage } from '../context/LanguageContext.jsx'
import { fieldWorkerCopy } from '../i18n/fieldWorkerCopy.js'

const BIN_DATA = {
  'BIN-042': { location: 'Andheri East', address: 'Near Chakala Metro, Bin #42', material: 'PET', gps_lat: 19.1136, gps_lng: 72.8697 },
  'BIN-017': { location: 'Jogeshwari', address: 'SV Road, Near Station West', material: 'HDPE', gps_lat: 19.1382, gps_lng: 72.8492 },
  'BIN-091': { location: 'Goregaon', address: 'Aarey Colony Gate, West', material: 'MIXED', gps_lat: 19.1663, gps_lng: 72.8526 },
}

const MATERIALS = ['PET', 'HDPE', 'MIXED', 'EWASTE', 'CARDBOARD']
const WEIGHT_OPTIONS = ['Under 50 kg', '50–200 kg', 'Over 200 kg']

export default function Scan() {
  const { bin_id } = useParams()
  const { user } = useAuth()
  const { lang } = useLanguage()
  const c = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en
  const navigate = useNavigate()

  const displayName = user?.email === 'worker@circulens.app'
    ? (c.demoWorkerName ?? user?.name)
    : user?.name

  const displayLocation = (binId, fallback) => {
    if (binId === 'BIN-042') return c.locationAndheriEast ?? fallback
    if (binId === 'BIN-017') return c.locationJogeshwari ?? fallback
    if (binId === 'BIN-091') return c.locationGoregaon ?? fallback
    return fallback
  }

  const displayAddress = (binId, fallback) => {
    if (binId === 'BIN-042') return c.addressBIN042 ?? fallback
    if (binId === 'BIN-017') return c.addressBIN017 ?? fallback
    if (binId === 'BIN-091') return c.addressBIN091 ?? fallback
    return fallback
  }

  const bin = BIN_DATA[bin_id] ?? {
    location: 'Unknown Bin',
    address: bin_id,
    material: 'PET',
    gps_lat: 19.076,
    gps_lng: 72.8777,
  }

  const [material, setMaterial] = useState(bin.material)
  const [weightRange, setWeightRange] = useState('50–200 kg')
  const [photoTaken, setPhotoTaken] = useState(false)
  const [gps, setGps] = useState(null)
  const [gpsLoading, setGpsLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(null)

  // Stored values remain English; we localize the display of weight ranges.
  const weightDisplay = (v) => {
    switch (v) {
      case 'Under 50 kg':
        return c.weightUnder50Label
      case '50–200 kg':
        return c.weight50To200Label
      case 'Over 200 kg':
        return c.weightOver200Label
      default:
        return v
    }
  }

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGps({ lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) })
          setGpsLoading(false)
        },
        () => {
          setGps({ lat: bin.gps_lat.toFixed(4), lng: bin.gps_lng.toFixed(4) })
          setGpsLoading(false)
        },
        { timeout: 5000 }
      )
    } else {
      setGps({ lat: bin.gps_lat.toFixed(4), lng: bin.gps_lng.toFixed(4) })
      setGpsLoading(false)
    }
  }, [bin.gps_lat, bin.gps_lng])

  const handleSubmit = () => {
    setSubmitting(true)
    setTimeout(() => {
      setSubmitted({
        batch_id: `B-20260325-${String(Math.floor(Math.random() * 9000) + 1000)}`,
        worker: displayName ?? c.workerLabel,
        timestamp: new Date().toISOString(),
        material,
        weight_range: weightRange,
        channel: 'QR_SCAN',
      })
      setSubmitting(false)
    }, 1000)
  }

  return (
    <div
      style={{
        background: 'var(--bg)',
        minHeight: '100vh',
        maxWidth: 480,
        margin: '0 auto',
        padding: '0 16px',
      }}
    >
      {/* Header */}
      <div className="py-5 flex items-center gap-3">
        <button
          onClick={() => navigate('/tasks')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: 18,
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
            }}
          >
            {c.logCollectionTitle}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', marginTop: 2 }}>
            {bin_id}
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!submitted ? (
          <motion.div
            key="form"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            {/* Bin info card */}
            <Card className="p-4 mb-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
                  <MapPin size={16} style={{ color: 'var(--teal-light)' }} />
                </div>
                <div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600 }}>
                    {displayLocation(bin_id, bin.location)}
                  </p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{displayAddress(bin_id, bin.address)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default" dot>BIN ACTIVE</Badge>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                  {fmtDateTime(new Date().toISOString())}
                </span>
              </div>
            </Card>

            {/* GPS */}
            <div className="mb-5">
              <p
                style={{
                  color: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 8,
                }}
              >
                {c.gpsLocationLabel}
              </p>
              <div
                className="flex items-center gap-3 p-3 rounded-lg"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <motion.div
                  animate={gpsLoading ? { scale: [1, 1.2, 1] } : {}}
                  transition={gpsLoading ? { repeat: Infinity, duration: 1 } : {}}
                >
                  <MapPin size={18} style={{ color: gpsLoading ? 'var(--amber)' : 'var(--success)' }} />
                </motion.div>
                {gpsLoading ? (
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{c.gpsFetching}</span>
                ) : (
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-primary)' }}>
                    📍 {gps?.lat}° N, {gps?.lng}° E
                  </span>
                )}
              </div>
            </div>

            {/* Material */}
            <div className="mb-5">
              <p
                style={{
                  color: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 8,
                }}
              >
                {c.confirmMaterialLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {MATERIALS.map((m) => (
                  <button
                    key={m}
                    onClick={() => setMaterial(m)}
                    className="px-4 py-2.5 rounded-lg text-sm font-medium transition-all"
                    style={{
                      background: material === m ? 'var(--teal-dim)' : 'var(--surface)',
                      border: `2px solid ${material === m ? 'var(--teal)' : 'var(--border)'}`,
                      color: material === m ? 'var(--teal-light)' : 'var(--text-secondary)',
                      fontFamily: 'var(--font-mono)',
                      cursor: 'pointer',
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Weight */}
            <div className="mb-5">
              <p
                style={{
                  color: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 8,
                }}
              >
                {c.weightEstimateLabel}
              </p>
              <div className="flex flex-col gap-2">
                {WEIGHT_OPTIONS.map((w) => (
                  <button
                    key={w}
                    onClick={() => setWeightRange(w)}
                    className="w-full py-3.5 rounded-lg text-sm font-medium text-left px-4 transition-all"
                    style={{
                      background: weightRange === w ? 'var(--teal-dim)' : 'var(--surface)',
                      border: `2px solid ${weightRange === w ? 'var(--teal)' : 'var(--border)'}`,
                      color: weightRange === w ? 'var(--teal-light)' : 'var(--text-secondary)',
                      fontFamily: 'var(--font-mono)',
                      cursor: 'pointer',
                    }}
                  >
                    {weightDisplay(w)}
                  </button>
                ))}
              </div>
            </div>

            {/* Photo */}
            <div className="mb-6">
              <p
                style={{
                  color: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 8,
                }}
              >
                {c.photoOptionalLabel}
              </p>
              <button
                onClick={() => setPhotoTaken(!photoTaken)}
                className="w-full py-6 rounded-lg flex flex-col items-center justify-center gap-2 transition-all"
                style={{
                  background: photoTaken ? 'var(--teal-dim)' : 'var(--surface)',
                  border: `2px dashed ${photoTaken ? 'var(--teal)' : 'var(--border)'}`,
                  cursor: 'pointer',
                  color: photoTaken ? 'var(--teal-light)' : 'var(--text-muted)',
                }}
              >
                <Camera size={24} />
                <span style={{ fontSize: 12 }}>
                  {photoTaken ? c.photoOptionalCaptured : c.tapToAddPhoto}
                </span>
              </button>
            </div>

            {/* Submit */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full rounded-xl text-base font-bold flex items-center justify-center gap-2 mb-8"
              style={{
                background: submitting ? 'var(--success)' : 'var(--teal)',
                border: 'none',
                color: '#fff',
                cursor: submitting ? 'default' : 'pointer',
                height: 60,
                fontSize: 16,
                fontFamily: 'var(--font-sans)',
              }}
            >
              {submitting ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    border: '2px solid #fff',
                    borderTopColor: 'transparent',
                  }}
                />
              ) : (
                <>{c.logPickupSubmit}</>
              )}
            </motion.button>
          </motion.div>
        ) : (
          /* Success screen */
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
              className="inline-flex p-5 rounded-full mb-5"
              style={{ background: 'var(--success-dim)' }}
            >
              <CheckCircle size={48} style={{ color: 'var(--success)' }} />
            </motion.div>
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 26,
                fontWeight: 900,
                color: 'var(--text-primary)',
                marginBottom: 8,
              }}
            >
              {c.collectionLoggedTitle}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
              {c.recordedFrom(submitted.weight_range, submitted.material, bin_id)}
            </p>
            <Card className="p-4 mb-6 text-left">
              {[
                [c.batchPendingLabel, submitted.batch_id],
                [c.workerLabel, submitted.worker],
                [c.timeLabel, fmtDateTime(submitted.timestamp)],
                [c.channelLabel, submitted.channel],
                [c.materialLabel, submitted.material],
                [c.weightLabel, weightDisplay(submitted.weight_range)],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between py-2"
                  style={{ borderBottom: '1px solid var(--border-dim)' }}
                >
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{k}</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                    {v}
                  </span>
                </div>
              ))}
            </Card>
            <button
              onClick={() => navigate('/tasks')}
              className="w-full py-3 rounded-xl text-sm font-medium"
              style={{
                background: 'var(--teal)',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                fontFamily: 'var(--font-sans)',
              }}
            >
              {c.backToTasks}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
