import pako from "pako";
import { decodeGzipJson, fetchJsonRetry } from "./gzipJson";

function gzipResponse(value) {
  const bytes = pako.gzip(JSON.stringify(value));
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

test("decodeGzipJson reads plain JSON and gzipped JSON", async () => {
  const plain = { direct: true };
  const plainBytes = new Uint8Array(Buffer.from(JSON.stringify(plain), "utf8"));
  const plainResponse = {
    arrayBuffer: async () => plainBytes.buffer.slice(plainBytes.byteOffset, plainBytes.byteOffset + plainBytes.byteLength),
  };
  expect(await decodeGzipJson(plainResponse)).toEqual(plain);
  expect(await decodeGzipJson(gzipResponse({ gzipped: true }))).toEqual({ gzipped: true });
});

test("fetchJsonRetry retries a failed request once", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = jest.fn(async (path) => {
    calls.push(path);
    if (calls.length === 1) {
      return { ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) };
    }
    return gzipResponse({ ok: true });
  });
  try {
    await expect(fetchJsonRetry("/data.json.gz", { retries: 1, delayMs: 1 })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  } finally {
    global.fetch = originalFetch;
  }
});

test("fetchJsonRetry surfaces an error after retries are exhausted", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }));
  try {
    await expect(fetchJsonRetry("/missing.json.gz", { retries: 1, delayMs: 1 })).rejects.toThrow("404");
  } finally {
    global.fetch = originalFetch;
  }
});
