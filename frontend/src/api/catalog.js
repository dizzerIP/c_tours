import { apiRequest } from './client';

export async function getDetails(type, id) {
  const response = await apiRequest(`/catalog/details/${type}/${id}`);

  return response.data;
}

export async function postReview({ token, type, id, rating, text }) {
  const response = await apiRequest('/catalog/reviews', {
    method: 'POST',
    token,
    body: { type, id, rating, text }
  });

  return response.data;
}

export async function deleteReview({ token, reviewId }) {
  const response = await apiRequest(`/catalog/reviews/${reviewId}`, {
    method: 'DELETE',
    token
  });

  return response.data;
}

export async function requestPackage({
  token,
  packageId,
  startDate,
  travelers,
  contact
}) {
  const response = await apiRequest(
    `/catalog/packages/${packageId}/request`,
    {
      method: 'POST',
      token,
      body: { startDate, travelers, contact }
    }
  );

  return response.data;
}