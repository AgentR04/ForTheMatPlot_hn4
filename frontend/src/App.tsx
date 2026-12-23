import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { queryClient } from './api/client'
import { Guard } from './app/session'
import { Shell } from './app/Shell'
import { Loading, ToastProvider } from './ui/kit'

const page = (load: () => Promise<{ default: React.ComponentType }>) => { const C = lazy(load); return <Suspense fallback={<div className="gutter py-6"><Loading /></div>}><C /></Suspense> }

const router = createBrowserRouter([
  { path: '/login', element: page(() => import('./pages/Login')) },
  { path: '/verify', element: page(() => import('./pages/passport/Lookup')) },
  { path: '/passport/:id', element: page(() => import('./pages/passport/Passport')) },
  { element: <Guard roles={['manager']} />, children: [{ element: <Shell />, children: [
    { path: '/overview', element: page(() => import('./pages/Overview')) },
    { path: '/intake', element: page(() => import('./pages/Intake')) },
    { path: '/batches', element: page(() => import('./pages/Batches')) },
    { path: '/flags', element: page(() => import('./pages/Flags')) },
    { path: '/batches/:id', element: page(() => import('./pages/batch/Batch')) },
  ] }] },
  { element: <Guard roles={['manager']} />, children: [{ element: <Shell />, children: [
    { path: '/network', element: page(() => import('./pages/network/Network')) },
    { path: '/labels', element: page(() => import('./pages/network/Labels')) },
    { path: '/model', element: page(() => import('./pages/Model')) },
  ] }] },
  { element: <Guard roles={['manager', 'brand']} />, children: [{ element: <Shell />, children: [
    { path: '/reports', element: page(() => import('./pages/Reports')) },
  ] }] },
  { element: <Guard roles={['worker']} />, children: [{ element: <Shell />, children: [{ element: page(() => import('./worker/Frame')), children: [
    { path: '/pickups', element: page(() => import('./worker/Pickups')) },
    { path: '/scan', element: page(() => import('./worker/Scan')) },
  ] }] }] },
  { element: <Guard roles={['partner']} />, children: [{ element: <Shell />, children: [
    { path: '/lots', element: page(() => import('./pages/trade/Lots')) },
    { path: '/purchases', element: page(() => import('./pages/trade/Verified')) },
  ] }] },
  { element: <Guard roles={['brand']} />, children: [{ element: <Shell />, children: [
    { path: '/verified', element: page(() => import('./pages/trade/Verified')) },
  ] }] },
  { path: '/', element: page(() => import('./landing/Landing')) },
])

export function App() {
  return <QueryClientProvider client={queryClient}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider>
}
