// Mesh files contain a JSON part table followed by delta-encoded 16-bit geometry.

export async function readModel(file) {
  const response = await fetch(new URL('../../assets/' + file, import.meta.url));
  if (!response.ok) throw Error('Model unavailable');
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size = new DataView(bytes).getUint32(0, true);
  const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
  const payload = new Uint8Array(bytes, 4 + size);

  function unpack([offset, length], stride) {
    const values = new Uint16Array(length);
    const rows = length / stride;
    for (let axis = 0; axis < stride; axis++) {
      let last = 0;
      for (let row = 0; row < rows; row++) {
        const k = offset + axis * rows + row;
        last = (last + payload[k] + (payload[k + length] << 8)) & 0xffff;
        values[row * stride + axis] = last;
      }
    }
    return values;
  }
  return {
    parts,
    unpack
  };
}
