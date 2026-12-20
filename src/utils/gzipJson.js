// Static data files are gzipped; some hosts serve them as application/gzip
// without Content-Encoding, so detect the magic bytes and decompress in the
// browser instead of relying on the server to decode them.
export async function decodeGzipJson(response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body =
    bytes[0] === 31 && bytes[1] === 139
      ? new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"))
      : bytes;
  return new Response(body).json();
}
