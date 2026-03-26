import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';

/**
 * Confirmation buttons for pending actions
 * Shows CONFIRM and CANCEL buttons
 */
export default function ConfirmationPrompt({ onConfirm, onCancel, loading }) {
  return (
    <motion.div
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="shrink-0 border-t p-3"
      style={{ borderColor: 'var(--border-dim)' }}
    >
      <p
        className="mb-3 text-[12px] font-medium uppercase tracking-wide"
        style={{ color: 'var(--text-muted)' }}
      >
        Confirm Action
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm transition-opacity disabled:opacity-50"
          style={{
            background: 'var(--teal)',
            color: '#fff',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          <Check size={16} />
          Confirm
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm transition-opacity disabled:opacity-50"
          style={{
            background: 'var(--surface)',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border)',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          <X size={16} />
          Cancel
        </button>
      </div>
    </motion.div>
  );
}
