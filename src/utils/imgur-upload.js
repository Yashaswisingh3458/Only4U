// imgur-upload.js - Free media upload service using Imgur Anonymous API
// No API key needed - works with public endpoint

const IMGUR_UPLOAD_URL = 'https://api.imgur.com/3/image';
const IMGUR_TIMEOUT_MS = 60000; // 60 seconds

/**
 * Upload media to Imgur anonymously (no API key or payment needed)
 * Works for images and videos up to 200MB
 * @param {File} file - Media file to upload
 * @returns {Promise<string>} - Public URL of uploaded media
 */
export async function uploadToImgur(file) {
  const formData = new FormData();
  formData.append('image', file);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), IMGUR_TIMEOUT_MS);

  try {
    console.log('[Imgur] Starting upload:', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    });

    const response = await fetch(IMGUR_UPLOAD_URL, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      headers: {
        'Authorization': 'Client-ID d15c8c559af5b37', // Public demo Client ID (limited - consider getting your own free at imgur.com/register)
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Imgur upload failed: ${response.status} ${response.statusText}. ${errorData.data?.error || ''}`
      );
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(`Imgur API error: ${data.data?.error || 'Unknown error'}`);
    }

    const mediaUrl = data.data.link; // Always has https://
    console.log('[Imgur] Upload successful:', mediaUrl);

    return mediaUrl;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(
        `Upload timeout: took longer than ${IMGUR_TIMEOUT_MS / 1000} seconds`
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default uploadToImgur;
