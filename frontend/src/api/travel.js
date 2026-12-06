import { apiRequest } from './client';


export async function getEvents() {
  const response = await apiRequest('/travel/events');

  return response.data;
}


export async function getPackages() {
  const response = await apiRequest('/travel/packages');

  return response.data;
}


export async function getDestinations() {
  const response = await apiRequest('/travel/destinations');

  return response.data;
}


export async function requestQuote(payload) {
  const response = await apiRequest('/travel/quote', {
    method: 'POST',
    body: payload
  });

  return response.data;
}