import { apiRequest } from './client';


export async function createTripRequest({ token, payload }) {
  const response = await apiRequest('/trips', {
    method: 'POST',
    token,
    body: payload
  });

  return response.data;
}


export async function getMyTrips(token) {
  const response = await apiRequest('/trips/my', { token });

  return response.data;
}


export async function cancelMyTrip({ token, requestId }) {
  const response = await apiRequest(
    `/trips/my/${requestId}/cancel`,
    { method: 'PATCH', token }
  );

  return response.data;
}


export async function getAdminRequests(token) {
  const response = await apiRequest('/trips/admin', { token });

  return response.data;
}


export async function updateRequestStatus({ token, requestId, status }) {
  const response = await apiRequest(
    `/trips/admin/${requestId}/status`,
    {
      method: 'PATCH',
      token,
      body: { status }
    }
  );

  return response.data;
}