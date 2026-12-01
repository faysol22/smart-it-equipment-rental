
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from '@/layouts/AppShell';
import ProtectedRoute from '@/routes/ProtectedRoute';
import LoginPage from '@/pages/auth/LoginPage';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminEquipment from '@/pages/admin/AdminEquipment';
import AddEquipment from '@/pages/admin/AddEquipment';
import EditEquipment from '@/pages/admin/EditEquipment';
import AdminCategories from '@/pages/admin/AdminCategories';
import EquipmentDetails from '@/pages/shared/EquipmentDetails';
import ITManagerDashboard from '@/pages/it-manager/ITManagerDashboard';


import ITManagerAnalytics from '@/pages/it-manager/ITManagerAnalytics';

import TechnicianDashboard from '@/pages/technician/TechnicianDashboard';
import EmployeeDashboard from '@/pages/employee/EmployeeDashboard';
import ClientDashboard from '@/pages/client/ClientDashboard';
import EquipmentCatalog from '@/pages/shared/EquipmentCatalog';
import ReturnsValidation from '@/pages/it-manager/ReturnsValidation';
import RetoursList from '@/pages/it-manager/RetoursList';
import RetourDetailPage from '@/pages/it-manager/RetourDetail';
import RapportList from '@/pages/technician/RapportList';
import DiagnosticPage from '@/pages/technician/DiagnosticPage';
import TechnicianMaintenancePage from '@/pages/technician/TechnicianMaintenancePage';

// import ValiderRetour from '@/pages/it-manager/retourvalidation'; // Removed redundant file
import LocationsPending from '@/pages/it-manager/LocationsPending';




import ITRentalsInventory from '@/pages/it-manager/ITRentalsInventory';
import PendingRequests from '@/pages/it-manager/PendingRequests';
import ITHistory from '@/pages/it-manager/ITHistory';
import NewRentalRequest from '@/pages/employee/NewRentalRequest';
import MyRentals from '@/pages/employee/Myrentals';
import RentalDetail from '@/pages/employee/RentalDetail';
import MyScore from '@/pages/employee/Myscore';


import path from 'path';


import ProfilePage from '@/pages/shared/ProfilePage';
import AdminUsersPage from '@/pages/admin/Adminuserspage ';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import VerifyOtpPage from '@/pages/auth/VerifyOtpPage';
import AdminCreateEmployerPage from '@/pages/admin/Admincreateemployerpage';
import RecommendationsPage from '@/pages/shared/RecommendationsPage';

import ClientRentalsPage from '@/pages/client/ClientRentalsPage';
import ClientNewRentalPage from '@/pages/client/ClientNewRentalPage';
import ClientRentalDetailPage from '@/pages/client/ClientRentalDetailPage';
import AdminLocationExternePage from '@/pages/admin/AdminLocationExternePage';
import SignerContrat from '@/pages/client/SignerContrat';
import ClientPaymentPage from '@/pages/client/ClientPaymentPage';
import ClientInvoicesPage from '@/pages/client/ClientInvoicesPage';
import ClientContestationPage from '@/pages/client/ClientContestationPage';
import ClientContractsPage from '@/pages/client/ClientContractsPage';
import FactureRecu from '@/components/Facturerecu';
import ClientNonDeliveryClaimPage from '@/pages/client/Clientnondeliveryclaimpage';
import ClientContestDegradationPage from '@/pages/client/Clientcontestdegradationpage';
import ClientPenaltiesPage from '@/pages/client/ClientPenaltiesPage';
import ClientPenaltyPaymentPage from '@/pages/client/ClientPenaltyPaymentPage';
import AdminPenaltiesPage from '@/pages/admin/AdminPenaltiesPage';
import AdminEmployeesPage from '@/pages/admin/AdminEmployeesPage';
import AdminInvoicesPage from '@/pages/admin/AdminInvoicesPage';
import AdminContractsPage from '@/pages/admin/AdminContractsPage';
import InternalLocationsPage from '@/pages/it-manager/InternalLocationsPage';
import ExternalLocationsPage from '@/pages/it-manager/ExternalLocationsPage';
import ActiveEquipmentsPage from '@/pages/it-manager/ActiveEquipmentsPage';
import ExternalRentalsTracking from '@/pages/it-manager/ExternalRentalsTracking';
import InternalPendingRequests from '@/pages/it-manager/InternalPendingRequests';
import ExternalPendingRequests from '@/pages/it-manager/ExternalPendingRequests';
import ITManagerPenaltiesPage from '@/pages/it-manager/ITManagerPenaltiesPage';
import ITManagerProlongationsPage from '@/pages/it-manager/ITManagerProlongationsPage';
import ClientScorePage from '@/pages/client/ClientScorePage';
import EquipmentLifecycle from '@/pages/it-manager/cycle_de_vie';
import ITManagerMaintenancePage from '@/pages/it-manager/ITManagerMaintenancePage';



import ClientNotifications from '@/pages/client/ClientNotifications';
import RetardDashboard from '@/pages/it-manager/RetardDashboard';
import TechnicienNotifications from '@/pages/technician/TechnicienNotifications';
import NotificationHistorique from '@/pages/admin/NotificationHistorique';
import QRScanPage from '@/pages/shared/QRScanPage';
import ResponsableAbus from '@/pages/it-manager/ResponsableAbus';





// Placeholder for pages not yet implemented
const ComingSoon: React.FC<{ title?: string }> = ({ title = 'Page' }) => (
  <div className="flex flex-col items-center justify-center min-h-96 gap-4 text-center">
    <div className="w-20 h-20 rounded-2xl bg-indigo-50 flex items-center justify-center text-4xl">🚧</div>
    <div>
      <h2 className="text-xl font-bold text-slate-800">{title}</h2>
      <p className="text-slate-400 text-sm mt-2">Cette page est en cours de développement.</p>
    </div>
  </div>
);

const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
         {/* ── Public routes (no auth required) ─────────── */}
        <Route path="/"               element={<Navigate to="/login" replace />} />
        <Route path="/login"          element={<LoginPage />} />
        <Route path="/verify-otp"     element={<VerifyOtpPage />} />
        <Route path="/register"       element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* ── QR Code Scan ─ public, no shell ───────── */}
        <Route path="/equipement/:qr_uuid" element={<QRScanPage />} />


        {/* Protected shell */}
        <Route element={<AppShell />}>

          {/* === ADMIN === */}
             <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
             {/* <Route path="/equipement/:qr_uuid" element={<QrCodeDetails />} />*/}
              <Route path="/admin/employers/new" element={<AdminCreateEmployerPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/profile"            element={<ProfilePage />} />
            <Route path="/admin/users"              element={<AdminUsersPage  />} />
            <Route path="/admin/employees"          element={<AdminEmployeesPage />} />
            <Route path="/admin/equipments" element={<AdminEquipment />} />
            <Route path="/admin/equipments/new" element={<AddEquipment />} />
            <Route path="/admin/equipments/:id" element={<EquipmentDetails />} />
            <Route path="/admin/equipments/:id/edit" element={<EditEquipment />} />
            <Route path="/admin/categories" element={<AdminCategories />} />

            <Route path="/admin/rentals" element={<AdminLocationExternePage />} />

            <Route path="/admin/maintenance" element={<ComingSoon title="Maintenance" />} />
            <Route path="/admin/incidents" element={<ComingSoon title="Incidents" />} />
            <Route path="/admin/contracts" element={<AdminContractsPage />} />
            <Route path="/admin/invoices" element={<AdminInvoicesPage />} />

            <Route path="/admin/settings" element={<ComingSoon title="Paramètres" />} />
            <Route path="/admin/audit" element={<ComingSoon title="Logs d'audit" />} />
            <Route path="/admin/analytics" element={<ITManagerAnalytics />} />

            <Route path="/admin/notifications" element={<NotificationHistorique />} />

          </Route>

          {/* === IT MANAGER === */}
          <Route element={<ProtectedRoute allowedRoles={['IT_MANAGER']} />}>

             <Route path="/it-manager/abus" element={<ResponsableAbus />} />

            <Route path="/it-manager/dashboard" element={<ITManagerDashboard />} />
            <Route path="/it-manager/equipments/" element={<EquipmentCatalog />} />
            <Route path="/it-manager/equipments/active" element={<ActiveEquipmentsPage />} />
            <Route path="/it-manager/equipments/:id" element={<EquipmentDetails />} />
            <Route path="/it-manager/profile"      element={<ProfilePage />} />
             <Route path="/it-manager/returns/pending" element={<LocationsPending /> }/>
            <Route path="/it-manager/returns/validate" element={<ReturnsValidation />} />
            <Route path="/it-manager/availability" element={<ComingSoon title="Calendrier de disponibilité" />} />
             <Route path="/it-manager/rentals" element={<PendingRequests />} /> 

            <Route path="/it-manager/rentals/tracking" element={<ExternalRentalsTracking />} />
            <Route path="/it-manager/rentals/:id" element={<ComingSoon title="Détail demande" />} />
            <Route path="/it-manager/rental/inventory" element={<ITRentalsInventory />} />
            <Route path="/it-manager/history" element={<ITHistory />} />

            {/* Returns – 3 routes */}
            <Route path="/it-manager/returns/list" element={<RetoursList />} />
            <Route path="/it-manager/returns/list/:id" element={<RetourDetailPage />} />
            <Route path="/it-manager/returns" element={<ReturnsValidation />} />
            {/*<Route path="/it-manager/returns/validate" element={<ReturnsValidation />} />*/}
            <Route path="/it-manager/returns/scan" element={<ReturnsValidation />} />


            {/* Gestion des Locations - Séparées */}
            <Route path="/it-manager/locations/internal" element={<InternalLocationsPage />} />
            <Route path="/it-manager/locations/external" element={<ExternalLocationsPage />} />
            <Route path="/it-manager/rentals/internal"   element={<InternalPendingRequests />} />
            <Route path="/it-manager/rentals/external"   element={<ExternalPendingRequests />} />
            
            <Route path="/it-manager/penalties" element={<ITManagerPenaltiesPage />} />
            <Route path="/it-manager/prolongations" element={<ITManagerProlongationsPage />} />
            <Route path="/it-manager/lifecycle" element={<EquipmentLifecycle />} />

            <Route path="/it-manager/retards" element={<RetardDashboard />} />
            <Route path="/it-manager/analytics" element={<ITManagerAnalytics />} />
            <Route path="/it-manager/maintenance" element={<ITManagerMaintenancePage />} />
            <Route path="/it-manager/incidents" element={<ComingSoon title="Incidents IT" />} />
            <Route path="/it-manager/notifications" element={<ClientNotifications />} />
            

          </Route>

          {/* === TECHNICIAN === */}
          <Route element={<ProtectedRoute allowedRoles={['TECHNICIAN']} />}>
            <Route path="/technician/dashboard" element={<TechnicianDashboard />} />
             <Route path="/technician/profile"        element={<ProfilePage />} />
            <Route path="/technician/maintenance" element={<TechnicianMaintenancePage />} />
            <Route path="/technician/maintenance/:id" element={<ComingSoon title="Rapport de maintenance" />} />
            <Route path="/technician/incidents" element={<ComingSoon title="Mes incidents" />} />
            <Route path="/technician/returns" element={<RapportList />} />
            <Route path="/technician/diagnostic/:rapportId" element={<DiagnosticPage />} />
            <Route path="/technician/equipments" element={<EquipmentCatalog />} />
            <Route path="/technician/equipments/:id" element={<EquipmentDetails />} />

            <Route path="/technician/notifications" element={<TechnicienNotifications />} />

          </Route>

          {/* === EMPLOYEE === */}
          <Route element={<ProtectedRoute allowedRoles={['EMPLOYEE']} />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
              <Route path="/employee/profile"       element={<ProfilePage />} />
            <Route path="/employee/catalog" element={<EquipmentCatalog />} />
            <Route path="/employee/catalog/:id" element={<EquipmentDetails />} />
             <Route path="/employee/new-request" element={<NewRentalRequest />} />
            <Route path="/employee/rentals" element={<MyRentals />} />                 {/* SCRUM-18/21/22 ✅ */}
             <Route path="/employee/rentals/:id" element={<RentalDetail />} />
              <Route path="/employee/score" element={<MyScore />} /> 
            <Route path="/employee/recommendations" element={<RecommendationsPage />} />


            <Route path="/employee/notifications" element={<ClientNotifications />} />

          </Route>

          {/* === CLIENT === */}
          <Route element={<ProtectedRoute allowedRoles={['CLIENT']} />}>

          <Route path="/client/rentals/:id/facture" element={<FactureRecu />} />
            <Route path="/client/dashboard" element={<ClientDashboard />} />
             <Route path="/client/profile"       element={<ProfilePage />} />
            <Route path="/client/rentals/:id/non-delivery-claim" element={<ClientNonDeliveryClaimPage />} />
            <Route path="/client/rentals/:id/contester/degradation" element={<ClientContestDegradationPage />} />

            <Route path="/client/catalog" element={<EquipmentCatalog />} />
            <Route path="/client/catalog/:id" element={<EquipmentDetails />} />
            <Route path="/client/rentals/new"  element={<ClientNewRentalPage />} />
            <Route path="/client/rentals/:id"   element={<ClientRentalDetailPage />} />
            <Route path="/client/rentals"       element={<ClientRentalsPage />} />
            <Route path="/client/quotes" element={<ComingSoon title="Mes devis" />} />
           <Route path="/client/rentals/:id/payer" element={<ClientPaymentPage />} />
              <Route path="/client/contrat/:id/signer" element={<SignerContrat />} />
            <Route path="/client/invoices" element={<ClientInvoicesPage />} />
            <Route path="/client/contestations" element={<ClientContestationPage />} />
            <Route path="/client/rentals/:id/contester" element={<ClientContestationPage />} />
            <Route path="/client/penalties" element={<ClientPenaltiesPage />} />
            <Route path="/client/penalties/:id/payer" element={<ClientPenaltyPaymentPage />} />
            <Route path="/client/contracts" element={<ClientContractsPage />} />
            <Route path="/client/score" element={<ClientScorePage />} />
            <Route path="/client/recommendations" element={<RecommendationsPage />} />

            <Route path="/client/notifications" element={<ClientNotifications />} />
            <Route path="/notifications" element={<ClientNotifications />} />

          </Route>

          {/* Shared profile routes */}
          <Route path="/profile" element={<ComingSoon title="Mon profil" />} />
          <Route path="/profile/security" element={<ComingSoon title="Sécurité du compte" />} />

        </Route>

        {/* 404 */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default AppRouter;

