import { apiRequest } from './client';


export async function getAdminMeta(token) {
  const response = await apiRequest('/admin/travel/meta', { token });

  return response.data;
}


export async function listEntity({ token, entity }) {
  const response = await apiRequest(`/admin/travel/${entity}`, { token });

  return response.data;
}


export async function createEntity({ token, entity, values }) {
  const response = await apiRequest(`/admin/travel/${entity}`, {
    method: 'POST',
    token,
    body: values
  });

  return response.data;
}


export async function updateEntity({ token, entity, id, values }) {
  const response = await apiRequest(`/admin/travel/${entity}/${id}`, {
    method: 'PATCH',
    token,
    body: values
  });

  return response.data;
}


export async function deleteEntity({ token, entity, id }) {
  await apiRequest(`/admin/travel/${entity}/${id}`, {
    method: 'DELETE',
    token
  });
}