// Present only inside the iOS app. Its replies are handled in ios/VictoryLap/RecapView.swift.
export const native = globalThis.webkit?.messageHandlers?.victoryLap;

export const readHealth = () => native.postMessage({ action: 'health' });

// Asks the on-device model for a nickname. Returns undefined when it is unavailable or the answer does not fit a card.
export async function writePersona(facts) {
  const reply = await native.postMessage({ action: 'persona', facts }).catch(() => undefined);
  const name = reply?.name?.replace(/[."“”]/g, '').trim();
  const line = reply?.line?.replace(/["“”]/g, '').trim();
  const fits = name && line && name.length <= 26 && name.split(/\s+/).length <= 3 && line.length <= 90;
  return fits && !/\d/.test(name + line) ? { name: name.replace(/\s+/g, ' '), line } : undefined;
}

function base64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Shares images as they are, or as one slideshow when a video file name is given.
export async function shareCards(images, video) {
  const cards = await Promise.all(images.map(async ({ name, png }) => ({ name, png: await base64(png) })));
  await native.postMessage({ action: 'share', cards, ...(video && { video }) });
}
