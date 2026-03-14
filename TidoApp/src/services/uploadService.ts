import api from '@/src/constants/api';

interface PresignedUrlResponse {
  uploadUrl: string;
  uploadedUrl: string;
}

// ✅ FIX: removed unwrap() — interceptor already handles unwrapping

const uploadService = {
  getPresignedUrl: async (
    fileName: string,
    contentType: string,
    folder: string = 'uploads'
  ): Promise<PresignedUrlResponse> => {
    const res = await api.post('/uploads/presigned-url', {
      fileName,
      contentType,
      folder,
    });
    // ✅ FIX: res.data is already { uploadUrl, uploadedUrl } after interceptor unwrap
    const data = res.data as PresignedUrlResponse;
    if (!data?.uploadUrl || !data?.uploadedUrl) {
      throw new Error('Invalid presigned URL response');
    }
    return data;
  },

  /**
   * Upload a single image: get presigned URL → PUT file → return public URL
   * Uses XMLHttpRequest which handles file:// URIs natively on React Native
   */
  uploadImage: async (localUri: string): Promise<string> => {
    const fileName = localUri.split('/').pop() || `img-${Date.now()}.jpg`;

    // Detect content type from extension
    const ext = fileName.split('.').pop()?.toLowerCase();
    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      heic: 'image/heic',
    };
    const contentType = mimeMap[ext || ''] || 'image/jpeg';

    // Get presigned URL from backend
    const { uploadUrl, uploadedUrl } = await uploadService.getPresignedUrl(
      fileName,
      contentType,
      'uploads'
    );

    // Upload to S3 using XMLHttpRequest (reliable on RN for file:// URIs)
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', contentType);
      xhr.setRequestHeader('x-amz-acl', 'public-read');

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Upload network error'));

      // On React Native, XHR can send file:// URIs directly as body
      xhr.send({ uri: localUri, type: contentType, name: fileName } as any);
    });

    return uploadedUrl;
  },

  /**
   * Upload multiple images in parallel
   */
  uploadMultipleImages: async (uris: string[]): Promise<string[]> => {
    const results = await Promise.all(
      uris.map((uri) => uploadService.uploadImage(uri))
    );
    return results;
  },
};

export default uploadService;
