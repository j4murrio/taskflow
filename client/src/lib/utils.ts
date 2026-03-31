import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const PREVIEWABLE_TYPES = [
  'application/pdf',
  'text/plain',
  'text/html',
  'text/csv',
  'image/',
  'video/',
  'audio/',
];

export function canPreviewInBrowser(mimetype: string): boolean {
  if (!mimetype) return false;
  return PREVIEWABLE_TYPES.some((t) => mimetype.startsWith(t));
}

export function openFilePreview(blob: Blob, filename: string, mimetype?: string): void {
  const type = mimetype || blob.type;
  const url = URL.createObjectURL(new Blob([blob], { type }));

  if (canPreviewInBrowser(type)) {
    window.open(url, '_blank');
  } else {
    // Fallback: trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export function downloadFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatDate(date: string | Date): string {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateTime(date: string | Date): string {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}
