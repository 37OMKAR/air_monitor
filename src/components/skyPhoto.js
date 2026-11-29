import { hazeScore } from '../logic/haze.js';

const ANALYSIS_WIDTH = 128; // the haze maths runs on a small copy of the photo
const UPLOAD_MAX_SIDE = 768; // the copy sent to Gemini is downscaled too
const JPEG_QUALITY = 0.7;

function drawScaled(bitmap, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/** Scores the photo's haze on-device and prepares a small JPEG (base64) for the description request. */
export async function analyseSkyPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const height = Math.max(1, Math.round((bitmap.height / bitmap.width) * ANALYSIS_WIDTH));
  const small = drawScaled(bitmap, ANALYSIS_WIDTH, height);
  const haze = hazeScore(small.getContext('2d').getImageData(0, 0, ANALYSIS_WIDTH, height));

  const scale = UPLOAD_MAX_SIDE / Math.max(bitmap.width, bitmap.height, UPLOAD_MAX_SIDE);
  const upload = drawScaled(bitmap, bitmap.width * scale, bitmap.height * scale);
  const imageBase64 = upload.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1];
  return { haze, imageBase64 };
}
