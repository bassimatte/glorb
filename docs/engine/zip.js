// ZIP STORE for the seven small WAVs. No external compressor or CDN required.
function packWavs(files) {
  const entries = Object.entries(files).map(([name, bytes]) => ({
    name: new TextEncoder().encode(name + '.wav'), data: new Uint8Array(bytes),
  }));
  const size = entries.reduce((sum, e) => sum + 76 + 2*e.name.length + e.data.length, 22);
  const archive = new ArrayBuffer(size);
  const view = new DataView(archive);
  let pos = 0;
  function u16(n) { view.setUint16(pos,n,true); pos += 2; }
  function u32(n) { view.setUint32(pos,n,true); pos += 4; }
  function append(bytes) { new Uint8Array(archive,pos,bytes.length).set(bytes); pos += bytes.length; }
  function header(entry) {
    u16(20); u16(0); u16(0); u16(0); u16(33);
    u32(entry.crc); u32(entry.data.length); u32(entry.data.length);
    u16(entry.name.length); u16(0);
  }
  for (const entry of entries) {
    let crc = -1;
    for (const byte of entry.data) {
      crc ^= byte;
      for (let i=0; i<8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    entry.crc = ~crc;
    entry.offset = pos;
    u32(0x04034b50); header(entry); append(entry.name); append(entry.data);
  }
  const directory = pos;
  for (const entry of entries) {
    u32(0x02014b50); u16(20); header(entry);
    u16(0); u16(0); u16(0); u32(0); u32(entry.offset); append(entry.name);
  }
  const length = pos-directory;
  u32(0x06054b50); u16(0); u16(0); u16(entries.length); u16(entries.length);
  u32(length); u32(directory); u16(0);
  return archive;
}
