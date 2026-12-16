export const SLUG_RE=/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
export function validAgencySlug(s){return typeof s==='string'&&SLUG_RE.test(s)}
export function publicEnquiryPath(slug){return `/enquire/${encodeURIComponent(slug)}`}
export function publicEnquiryUrl(origin,slug){return `${String(origin).replace(/\/$/,'')}${publicEnquiryPath(slug)}`}
export function qrImageUrl(url,size=220){return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(url)}`}
