export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];
export const ATTACHMENT_ACCEPT = '.png,.jpg,.jpeg,.webp,.pdf,.txt';

export function attachmentError(file) {
  if (!file) return '';
  if (!ATTACHMENT_TYPES.includes(file.type)) return 'Choose a PNG, JPG, WebP, PDF, or text file.';
  if (!file.size) return 'This file is empty. Choose another file.';
  if (file.size > MAX_ATTACHMENT_BYTES) return 'Choose a file smaller than 5 MB.';
  return '';
}

export function attachmentsError(files) {
  if (files.length > 5) return 'Choose up to 5 files.';
  for (const file of files) {
    const error = attachmentError(file);
    if (error) return `${file.name}: ${error}`;
  }
  if (files.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) {
    return 'Keep the total attachment size at or below 20 MB.';
  }
  return '';
}

export async function uploadFeedbackAttachment(endpoint, file, details, link, requestId) {
  const invalid = attachmentError(file);
  if (invalid) throw new Error(invalid);
  if (!endpoint) throw new Error('File uploads are not available yet. Remove the attachment to send feedback.');
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('The file could not be read. Please select it again.'));
    reader.readAsDataURL(file);
  });
  const response = await fetch(endpoint, {
    method: 'POST',
    // A simple cross-origin request; Apps Script redirects its JSON response.
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    credentials: 'omit',
    body: JSON.stringify({ requestId, name: file.name, type: file.type, base64, details, link }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error('The attachment could not be uploaded. Please try again.');
  const result = await response.json();
  if (!result.ok || !/^https:\/\/drive\.google\.com\//.test(result.url)) {
    throw new Error('The attachment could not be uploaded. Please try again.');
  }
  return result.url;
}
