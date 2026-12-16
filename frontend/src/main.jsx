import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import AuthProvider from './store/AuthProvider';

import './index.css';
import './styles/theme.css';
import './styles/booking.css';
import './styles/polish.css';
import './styles/auth.css';
import './styles/menu.css';
import './styles/details.css';
import './styles/package.css';
import './styles/controls.css';
import './styles/admin.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);