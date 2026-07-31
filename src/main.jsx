import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './index.css'
import App from './App.jsx'
import { DataProvider } from './lib/data.jsx'
import { CatalogProvider } from './lib/catalog.jsx'
import { SplashScreen } from './components/ui/SplashScreen.jsx'

function Root() {
  return (
    <React.StrictMode>
      <SplashScreen />
      <BrowserRouter>
        <CatalogProvider>
          <DataProvider>
            <App />
          </DataProvider>
        </CatalogProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
}

createRoot(document.getElementById('root')).render(<Root />)
