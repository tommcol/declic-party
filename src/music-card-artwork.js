const localArtwork = /^\/api\/music\/card-artwork\/[a-f0-9]{64}\/[a-f0-9]{64}\.jpg$/;

export function cardArtworkUrl(value) {
 if (typeof value !== 'string' || value.length > 2000) return null;
 if (/^\/api\/music\/resources\/[a-f0-9]{64}\.jpg$/.test(value) || localArtwork.test(value)) return value;
 try {
  const url = new URL(value);
  if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return url.href;
 } catch {}
 return null;
}

export async function uploadedCardArtwork(value) {
 const match = typeof value === 'string' && value.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
 if (!match || match[1].length > 350000) throw Error('Image JPEG de 250 Kio maximum attendue.');
 const bytes = Uint8Array.from(atob(match[1]), character => character.charCodeAt(0));
 if (bytes.length > 256000 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 ||
     bytes.at(-2) !== 255 || bytes.at(-1) !== 217) throw Error('Image JPEG invalide.');
 const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
 const id = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
 return {id, bytes};
}
