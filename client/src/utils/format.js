import { ApiError } from '../services/apiClient.js';

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const capitalise = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '');

// The message to show a user for any thrown error.
export function errorMessage(err) {
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}
