import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
const isDark = () => document.documentElement.dataset.theme === 'dark'
export function toggleTheme() {
  const next = isDark() ? 'light' : 'dark'
  if (next === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  localStorage.setItem('theme', next)
  listeners.forEach((l) => l())
}
export const useDark = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, isDark)
