import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { queryClient } from './api/client'
import { Guard } from './app/session'
import { Shell } from './app/Shell'
import { Loading, ToastProvider } from './ui/kit'

const page = (load: () => Promise<{ default: React.ComponentType }>) => { const C = lazy(load); return <Suspense fallback={<div className="gutter py-6"><Loading /></div>}><C /></Suspense> }

const router = createBrowserRouter([
  { path: '/login', element: page(() => import('./pages/Login')) },
  { element: <Guard roles={['manager']} />, children: [{ element: <Shell />, children: [
    { path: '/overview', element: page(() => import('./pages/Overview')) },
    { path: '/intake', element: page(() => import('./pages/Intake')) },
    { path: '/batches', element: page(() => import('./pages/Batches')) },
    { path: '/flags', element: page(() => import('./pages/Flags')) },
    { path: '/batches/:id', element: page(() => import('./pages/batch/Batch')) },
  ] }] },
  { path: '/', element: <Navigate to="/login" /> },
])

export function App() {
  return <QueryClientProvider client={queryClient}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider>
}
