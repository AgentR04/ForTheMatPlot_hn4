import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const AssistantContext = createContext(null)

/** Roles that see the batch assistant (FAB + sidebar). */
export const ASSISTANT_ROLES = ['manager', 'brand']

export function AssistantProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false)

  const openAssistant = useCallback(() => setIsOpen(true), [])
  const closeAssistant = useCallback(() => setIsOpen(false), [])
  const toggleAssistant = useCallback(() => setIsOpen((o) => !o), [])

  const value = useMemo(
    () => ({ isOpen, openAssistant, closeAssistant, toggleAssistant }),
    [isOpen, openAssistant, closeAssistant, toggleAssistant],
  )

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>
}

export function useAssistant() {
  const ctx = useContext(AssistantContext)
  if (!ctx) throw new Error('useAssistant must be used within AssistantProvider')
  return ctx
}
