import { QueryClientProvider } from '@tanstack/react-query'
import { type ComponentType, lazy, type ReactNode, Suspense, useEffect } from 'react'
import { createBrowserRouter, RouterProvider, useParams } from 'react-router'
import { queryClient } from './api/client'
import { Guard } from './app/session'
import { Shell } from './app/Shell'
import { Broken, NotFound } from './pages/Lost'
import { Loading, ToastProvider } from './ui/kit'

/** Names the browser tab. A batch or passport puts its number first, so many open tabs stay apart. */
function Titled({ title, children }: { title: string; children: ReactNode }) {
  const { id } = useParams()
  useEffect(() => { document.title = `${id ? `${id}, ${title.toLowerCase()}` : title} | CircuLens`; return () => { document.title = 'CircuLens' } }, [id, title])
  return children
}

const page = (load: () => Promise<{ default: ComponentType }>, title?: string) => {
  const C = lazy(load)
  const body = <Suspense fallback={<div className="gutter py-6"><Loading /></div>}><C /></Suspense>
  return title ? <Titled title={title}>{body}</Titled> : body
}

const router = createBrowserRouter([{ errorElement: <Broken />, children: [
  { path: '/login', element: page(() => import('./pages/Login'), 'Sign in') },
  { path: '/verify', element: page(() => import('./pages/passport/Lookup'), 'Check a passport') },
  { path: '/passport/:id', element: page(() => import('./pages/passport/Passport'), 'Passport') },
  { element: <Guard roles={['manager']} />, children: [{ element: <Shell />, children: [
    { path: '/overview', element: page(() => import('./pages/Overview'), 'Flow') },
    { path: '/intake', element: page(() => import('./pages/Intake'), 'Intake') },
    { path: '/batches', element: page(() => import('./pages/Batches'), 'Batches') },
    { path: '/flags', element: page(() => import('./pages/Flags'), 'Flags') },
    { path: '/batches/:id', element: page(() => import('./pages/batch/Batch'), 'Batch') },
  ] }] },
  { element: <Guard roles={['manager']} />, children: [{ element: <Shell />, children: [
    { path: '/network', element: page(() => import('./pages/network/Network'), 'Network') },
    { path: '/labels', element: page(() => import('./pages/network/Labels'), 'Bin labels') },
    { path: '/model', element: page(() => import('./pages/Model'), 'Model') },
  ] }] },
  { element: <Guard roles={['manager', 'brand']} />, children: [{ element: <Shell />, children: [
    { path: '/reports', element: page(() => import('./pages/Reports'), 'Reports') },
  ] }] },
  { element: <Guard roles={['worker']} />, children: [{ element: <Shell />, children: [{ element: page(() => import('./worker/Frame')), children: [
    { path: '/pickups', element: page(() => import('./worker/Pickups'), 'Pickups') },
    { path: '/scan', element: page(() => import('./worker/Scan'), 'Scan') },
  ] }] }] },
  { element: <Guard roles={['partner']} />, children: [{ element: <Shell />, children: [
    { path: '/lots', element: page(() => import('./pages/trade/Lots'), 'Lots for sale') },
    { path: '/purchases', element: page(() => import('./pages/trade/Verified'), 'Your purchases') },
  ] }] },
  { element: <Guard roles={['brand']} />, children: [{ element: <Shell />, children: [
    { path: '/verified', element: page(() => import('./pages/trade/Verified'), 'Verified material') },
  ] }] },
  { path: '/', element: page(() => import('./landing/Landing')) },
  { path: '*', element: <Titled title="Page not found"><NotFound /></Titled> },
] }])

export function App() {
  return <QueryClientProvider client={queryClient}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider>
}
