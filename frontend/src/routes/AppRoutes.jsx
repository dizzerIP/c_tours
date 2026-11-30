import { Routes, Route } from 'react-router-dom';

import HomePage from '../pages/HomePage';
import DealsPage from '../pages/DealsPage';
import TourBuilderPage from '../pages/TourBuilderPage';
import LoginPage from '../pages/LoginPage';
import ProfilePage from '../pages/ProfilePage';
import AdminCitiesPage from '../pages/AdminCitiesPage';
import AdminCountriesPage from '../pages/AdminCountriesPage';
import NotFoundPage from '../pages/NotFoundPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route path="/deals" element={<DealsPage />} />

      <Route path="/tours" element={<TourBuilderPage />} />

      <Route path="/login" element={<LoginPage />} />

      <Route path="/profile" element={<ProfilePage />} />

      <Route path="/admin/cities" element={<AdminCitiesPage />} />

      <Route path="/admin/countries" element={<AdminCountriesPage />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}