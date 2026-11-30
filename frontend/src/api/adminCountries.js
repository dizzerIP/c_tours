import { apiRequest } from './client';


export async function getAdminCountries(token) {
  const response = await apiRequest('/catalog/countries', {
    token
  });


  return response.data;
}


export async function createCountry({
  token,
  nameRu,
  isoCode
}) {
  const response = await apiRequest('/catalog/countries/admin', {
    method: 'POST',
    token,
    body: {
      nameRu,
      isoCode,
      isActive: 1
    }
  });


  return response.data;
}


export async function updateCountry({
  token,
  countryId,
  nameRu,
  isoCode,
  isActive
}) {
  const response = await apiRequest(
    `/catalog/countries/admin/${countryId}`,
    {
      method: 'PATCH',
      token,
      body: {
        nameRu,
        isoCode,
        isActive
      }
    }
  );


  return response.data;
}