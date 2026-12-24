// Present only inside the iOS app. Its replies are handled in ios/VictoryLap/RecapView.swift.
export const native = globalThis.webkit?.messageHandlers?.victoryLap;

export const readHealth = () => native.postMessage({ action: 'health' });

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
