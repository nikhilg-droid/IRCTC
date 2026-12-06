import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Skeleton } from './components/ui'
import Home from './pages/Home'

const Trains = lazy(() => import('./pages/Trains'))
const Planner = lazy(() => import('./pages/Planner'))
const Ticket = lazy(() => import('./pages/Ticket'))
const Delay = lazy(() => import('./pages/Delay'))
const Fare = lazy(() => import('./pages/Fare'))
const Fraud = lazy(() => import('./pages/Fraud'))
const Tower = lazy(() => import('./pages/Tower'))
const NotFound = lazy(() => import('./pages/NotFound'))

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-5 w-96" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64 md:col-span-2" />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trains" element={<Trains />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/ticket" element={<Ticket />} />
          <Route path="/delay" element={<Delay />} />
          <Route path="/fare" element={<Fare />} />
          <Route path="/fraud" element={<Fraud />} />
          <Route path="/tower" element={<Tower />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
