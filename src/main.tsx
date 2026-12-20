import React, { Suspense, lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'
// Debug panel only loads when ?debug=1 is in the URL, so it costs nothing for real visitors.
const DebugConsole = lazy(() => import('./components/DebugConsole'))
const debugOn = new URLSearchParams(window.location.search).get('debug') === '1'
import './index.css'
import { reloadOnceForNewDeploy } from './lib/chunkReload'

// Vite fires this when a lazy chunk or its CSS fails to load (usually: new deploy).
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  reloadOnceForNewDeploy()
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
          {debugOn && <Suspense fallback={null}><DebugConsole /></Suspense>}
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
