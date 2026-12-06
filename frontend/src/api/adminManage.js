import { apiRequest } from './client';

export async function listUsers(token) {
  const response = await apiRequest('/admin/users', { token });

  return response.data;
}

export async function changeUserRole({ token, userId, role }) {
  const response = await apiRequest(`/admin/users/${userId}/role`, {
    method: 'PATCH',
    token,
    body: { role }
  });

  return response.data;
}

export async function changeUserStatus({ token, userId, status }) {
  const response = await apiRequest(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    token,
    body: { status }
  });

  return response.data;
}

export async function removeUser({ token, userId }) {
  const response = await apiRequest(`/admin/users/${userId}`, {
    method: 'DELETE',
    token
  });

  return response.data;
}

export async function removeRequest({ token, requestId }) {
  const response = await apiRequest(`/trips/admin/${requestId}`, {
    method: 'DELETE',
    token
  });

  return response.data;
}