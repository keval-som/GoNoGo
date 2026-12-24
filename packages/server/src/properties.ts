import { getDb, properties } from '@gonogo/database';

export function listProperties() {
  return getDb().select({
    id: properties.id,
    address: properties.address,
    city: properties.city,
    state: properties.state,
    listPrice: properties.listPrice,
    listingStatus: properties.listingStatus,
  }).from(properties).orderBy(properties.id);
}
