export async function prepareCardArtwork(file) {
 if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
  throw Error('Choisissez une image JPEG, PNG ou WebP de 15 Mo maximum.');
 }
 const image = await createImageBitmap(file);
 try {
  const scale = Math.min(1, 600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d', {alpha:false});
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.85, 0.65, 0.45]) {
   const jpeg = canvas.toDataURL('image/jpeg', quality);
   if (jpeg.length < 340000) return jpeg;
  }
  throw Error('L’image est trop volumineuse après redimensionnement.');
 } finally {
  image.close();
 }
}

export function previewCardArtwork(url) {
 if (!/^https:\/\//i.test(url) && !url.startsWith('data:image/jpeg;base64,')) {
  return Promise.reject(Error('Collez un lien direct HTTPS vers une image.'));
 }
 return new Promise((resolve, reject) => {
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.alt = 'Pochette proposée';
  image.width = 120;
  const timer = setTimeout(() => reject(Error('Délai de chargement de l’image dépassé.')), 8000);
  image.onload = () => {clearTimeout(timer);resolve(image);};
  image.onerror = () => {clearTimeout(timer);reject(Error('Impossible de charger cette image.'));};
  image.src = url;
 });
}
