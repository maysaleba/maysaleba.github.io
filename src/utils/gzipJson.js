// Static data files are gzipped; some hosts serve them as application/gzip
// without Content-Encoding, so detect the magic bytes and decompress in the
// browser instead of relying on the server to decode them.
let pakoPromise = null;

function loadPako() {
  if (!pakoPromise) {
    pakoPromise = import("pako").then((module) => module.default || module);
  }
  return pakoPromise;
}

async function decompressGzip(bytes) {
  if (typeof window !== "undefined" && typeof window.DecompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (error) {
      // Older browsers and some in-app WebViews lack a gzip DecompressionStream.
    }
  }
  const pako = await loadPako();
  return pako.ungzip(bytes);
}

export async function decodeGzipJson(response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body = bytes[0] === 31 && bytes[1] === 139 ? await decompressGzip(bytes) : bytes;
  return new Response(body).json();
}

// Fetch + decode a gzipped JSON file, retrying once on transient failures
// before letting the caller surface an error to the user.
export async function fetchJsonRetry(path, { signal, priority = "auto", retries = 1, delayMs = 400 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(path, { signal, priority });
      if (!response.ok) throw new Error(`Data unavailable (${response.status})`);
      return await decodeGzipJson(response);
    } catch (error) {
      lastError = error;
      if (signal?.aborted) throw error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
      }
    }
  }
  throw lastError;
}
