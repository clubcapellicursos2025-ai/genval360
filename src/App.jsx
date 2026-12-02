import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/layout/Layout.jsx'
import { CommandCenter } from './pages/CommandCenter.jsx'
import { GestionCobranzas } from './pages/GestionCobranzas.jsx'
import { AuditoriaClientes } from './pages/AuditoriaClientes.jsx'
import { AnalyticsGeolocalizacion } from './pages/AnalyticsGeolocalizacion.jsx'
import { RankingsRiesgo } from './pages/RankingsRiesgo.jsx'
import { CentroReportes } from './pages/CentroReportes.jsx'
import { Importacion } from './pages/Importacion.jsx'
import { VendedoresAdmin } from './pages/VendedoresAdmin.jsx'
import { ClientesAdmin } from './pages/ClientesAdmin.jsx'
import { InfoVendedor } from './pages/InfoVendedor.jsx'
import { Asociaciones } from './pages/Asociaciones.jsx'
import { AprobacionPedidos } from './pages/AprobacionPedidos.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<CommandCenter />} />
        <Route path="/cobranzas" element={<GestionCobranzas />} />
        <Route path="/clientes" element={<AuditoriaClientes />} />
        <Route path="/analytics" element={<AnalyticsGeolocalizacion />} />
        <Route path="/rankings" element={<RankingsRiesgo />} />
        <Route path="/reportes" element={<CentroReportes />} />
        <Route path="/aprobacion-pedidos" element={<AprobacionPedidos />} />
        <Route path="/info-vendedor" element={<InfoVendedor />} />
        <Route path="/asociaciones" element={<Asociaciones />} />
        <Route path="/importacion" element={<Importacion />} />
        <Route path="/vendedores" element={<VendedoresAdmin />} />
        <Route path="/clientes-admin" element={<ClientesAdmin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
