import { ogImageResponse } from './logo-image';

export const alt = 'ViewingDesk by NorthStay Studio';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return ogImageResponse();
}
