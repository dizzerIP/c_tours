import { Routes, Route } from 'react-router-dom';

import HomePage from '../pages/HomePage';
import DealsPage from '../pages/DealsPage';
import TourBuilderPage from '../pages/TourBuilderPage';
import MyTripsPage from '../pages/MyTripsPage';
import LoginPage from '../pages/LoginPage';
import ProfilePage from '../pages/ProfilePage';
import AdminDataPage from '../pages/AdminDataPage';
import AdminRequestsPage from '../pages/AdminRequestsPage';
import NotFoundPage from '../pages/NotFoundPage';
import AdminUsersPage from '../pages/AdminUsersPage';
import PackageDetailsPage from '../pages/PackageDetailsPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route path="/deals" element={<DealsPage />} />

      <Route path="/tours" element={<TourBuilderPage />} />

      <Route path="/my-trips" element={<MyTripsPage />} />

      <Route path="/login" element={<LoginPage />} />

      <Route path="/register" element={<LoginPage mode="register" />} />

      <Route path="/profile" element={<ProfilePage />} />

      <Route path="/admin/users" element={<AdminUsersPage />} />

      <Route path="/deals/:packageId" element={<PackageDetailsPage />} />

      <Route
        path="/admin/events"
        element={<AdminDataPage key="events" entity="events" />}
      />

      <Route
        path="/admin/hotels"
        element={<AdminDataPage key="hotels" entity="hotels" />}
      />

      <Route
        path="/admin/carriers"
        element={<AdminDataPage key="carriers" entity="carriers" />}
      />

      <Route
        path="/admin/packages"
        element={<AdminDataPage key="packages" entity="packages" />}
      />

      <Route path="/admin/requests" element={<AdminRequestsPage />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}