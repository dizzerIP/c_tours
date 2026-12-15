import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AppRoutes from '../../src/routes/AppRoutes';

const { stub } = vi.hoisted(() => ({
  stub: (label) => async () => {
    const { createElement } = await import('react');

    return { default: () => createElement('div', null, label) };
  }
}));

vi.mock('../../src/pages/HomePage', stub('home-page'));
vi.mock('../../src/pages/DealsPage', stub('deals-page'));
vi.mock('../../src/pages/TourBuilderPage', stub('tour-builder-page'));
vi.mock('../../src/pages/MyTripsPage', stub('my-trips-page'));
vi.mock('../../src/pages/ProfilePage', stub('profile-page'));
vi.mock('../../src/pages/AdminRequestsPage', stub('admin-requests-page'));
vi.mock('../../src/pages/AdminUsersPage', stub('admin-users-page'));
vi.mock('../../src/pages/PackageDetailsPage', stub('package-details-page'));
vi.mock('../../src/pages/NotFoundPage', stub('not-found-page'));

vi.mock('../../src/pages/LoginPage', async () => {
  const { createElement } = await import('react');

  return {
    default: ({ mode }) => createElement('div', null, `login:${mode ?? 'login'}`)
  };
});

vi.mock('../../src/pages/AdminDataPage', async () => {
  const { createElement } = await import('react');

  return {
    default: ({ entity }) => createElement('div', null, `admin-data:${entity}`)
  };
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );
}

describe('AppRoutes', () => {
  it.each([
    ['/', 'home-page'],
    ['/deals', 'deals-page'],
    ['/tours', 'tour-builder-page'],
    ['/my-trips', 'my-trips-page'],
    ['/login', 'login:login'],
    ['/register', 'login:register'],
    ['/profile', 'profile-page'],
    ['/admin/users', 'admin-users-page'],
    ['/admin/requests', 'admin-requests-page'],
    ['/admin/events', 'admin-data:events'],
    ['/admin/hotels', 'admin-data:hotels'],
    ['/admin/carriers', 'admin-data:carriers'],
    ['/admin/packages', 'admin-data:packages'],
    ['/deals/15', 'package-details-page']
  ])('маршрут %s открывает %s', async (path, label) => {
    renderAt(path);

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it.each([
    ['/unknown'],
    ['/admin'],
    ['/admin/cities'],
    ['/deals/15/extra'],
    ['/profile/settings']
  ])('неизвестный маршрут %s открывает страницу 404', async (path) => {
    renderAt(path);

    expect(await screen.findByText('not-found-page')).toBeInTheDocument();
  });

  it('маршрут с завершающим слэшем работает', async () => {
    renderAt('/deals/');

    expect(await screen.findByText('deals-page')).toBeInTheDocument();
  });

  it('регистр в адресе не важен', async () => {
    renderAt('/Login');

    expect(await screen.findByText('login:login')).toBeInTheDocument();
  });

  it('одновременно показывается только одна страница', async () => {
    renderAt('/deals');

    await screen.findByText('deals-page');

    expect(screen.queryByText('home-page')).toBeNull();
    expect(screen.queryByText('not-found-page')).toBeNull();
  });
});