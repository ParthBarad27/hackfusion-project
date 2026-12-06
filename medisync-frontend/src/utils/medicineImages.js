import { UPLOADS_BASE } from '../lib/constants';

const categoryFallbacks = {
  Antibiotic: '/images/pexels-byb-byb-412101727-19471013.jpg',
  'Pain relief': '/images/pexels-karola-g-4047000.jpg',
  Supplements: '/images/three-different-colored-supplement-bottles-row.jpg',
  'Vitamins & Supplements': '/images/three-different-colored-supplement-bottles-row.jpg',
  Dermacare: '/images/medicines-palm-hand.jpg',
  'Skin Care': '/images/medicines-palm-hand.jpg',
  'Cardiac care': '/images/pexels-byb-byb-412101727-19471013.jpg',
  Wellness: '/images/three-different-colored-supplement-bottles-row.jpg',
  'Eye Care': '/images/pexels-karola-g-4047000.jpg',
  'Personal Care': '/images/medicines-palm-hand.jpg',
};

const defaultFallback = '/images/pexels-karola-g-4047000.jpg';

const isAbsoluteUrl = (value = '') => /^https?:\/\//i.test(value) || value.startsWith('data:');

const uploadsOrigin = UPLOADS_BASE.replace(/\/uploads\/?$/i, '');

export const normalizeMedicineImageUrl = (value) => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  if (isAbsoluteUrl(trimmed)) return trimmed;

  if (trimmed.startsWith('/uploads/')) {
    return `${uploadsOrigin}${trimmed}`;
  }

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  return `${UPLOADS_BASE}/${encodeURIComponent(trimmed)}`;
};

export const getMedicineFallbackImage = (category) =>
  categoryFallbacks[category] || defaultFallback;

export const resolveMedicineImage = (medicine) => {
  const candidate =
    medicine?.imageUrl ||
    medicine?.image ||
    medicine?.thumbnail ||
    medicine?.photo ||
    medicine?.picture;

  const normalized = normalizeMedicineImageUrl(candidate);
  if (normalized) return normalized;

  return getMedicineFallbackImage(medicine?.category);
};
