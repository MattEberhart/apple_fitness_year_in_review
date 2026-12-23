import { importFitness } from './import.js';

self.onmessage = async ({ data: file }) => {
  try {
    const fitness = await importFitness(file, progress => self.postMessage({ progress }));
    self.postMessage({ fitness });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
