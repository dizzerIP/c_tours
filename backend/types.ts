export type Role = 'user' | 'manager' | 'admin';
export type UserStatus = 'active' | 'blocked' | 'deleted';
export type Tier = 'budget' | 'standard' | 'premium';
export type ReviewTarget = 'package' | 'hotel' | 'carrier' | 'event';

export interface Country {
  countryId: string;
  nameRu: string;
}

export interface AdminCountry extends Country {
  isActive: number;
}

export interface City {
  cityId: string;
  nameRu: string;
  description: string;
  countryId: string;
  countryName: string;
}

export interface CityDetails extends City {
  latitude: number | null;
  longitude: number | null;
}

export interface AdminCity extends CityDetails {
  isActive: number;
}

export interface CityInput {
  countryId: string;
  nameRu: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
}

export interface User {
  userId: string;
  phoneNumber: string;
  fullName: string | null;
  email: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  userId: string;
  phoneNumber: string;
  fullName: string | null;
  email: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
  requestsCount: number;
}

export interface OtpRow {
  otpId: string;
  phoneNumber: string;
  codeHash: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
  consumedAt: number | null;
}

export interface RefreshTokenRow {
  tokenId: string;
  userId: string;
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
  revokedAt: number | null;
  replacedByTokenId: string | null;
}

export interface Review {
  reviewId: string;
  authorName: string;
  rating: number;
  body: string;
  isDemo: number;
  createdAt: string;
}

export interface ReviewStats {
  count: number;
  average: number;
}

export interface TravelEvent {
  eventId: string;
  title: string;
  description: string | null;
  category: string | null;
  imageUrl: string | null;
  startsAt: string;
  endsAt: string;
  isPermanent: number;
  price: number;
  cityId: string;
  cityName: string;
  countryId: string;
  countryName: string;
}

export interface ActiveCity {
  cityId: string;
  nameRu: string;
  countryId: string;
  countryName: string;
}

export interface Hotel {
  hotelId: string;
  cityId: string;
  name: string;
  stars: number;
  pricePerNight: number;
  imageUrl: string | null;
}

export interface Carrier {
  carrierId: string;
  countryId: string;
  name: string;
  kind: string;
  tier: Tier;
  price: number;
  description: string | null;
}

export interface TravelPackage {
  packageId: string;
  title: string;
  description: string | null;
  days: number;
  price: number;
  discountPercent: number;
  season: string | null;
  includes: string | null;
  transport: string | null;
  imageUrl: string | null;
  countryId: string;
  countryName: string;
}

export interface TripRequest {
  requestId: string;
  userId: string;
  countryId: string;
  tier: Tier;
  travelers: number;
  startDate: string;
  endDate: string;
  total: number;
  perPerson: number;
  snapshot: string;
  contactName: string;
  contactPhone: string;
  comment: string | null;
  status: string;
  createdAt: number;
}

export type NewTripRequest = Omit<TripRequest, 'requestId' | 'status' | 'createdAt'>;