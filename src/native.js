// Present only inside the iOS app. Its replies are handled in ios/VictoryLap/RecapView.swift.
export const native = globalThis.webkit?.messageHandlers?.victoryLap;

export const readHealth = () => native.postMessage({ action: 'health' });

export async function shareImage(name, blob) {
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  await native.postMessage({ action: 'share', name, png: url.slice(url.indexOf(',') + 1) });
}
