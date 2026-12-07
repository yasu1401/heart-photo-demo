// ZIP with stored entries. JPEG images are already compressed.
function crc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes){
  crc^=byte;
  for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
 }
 return (crc^0xffffffff)>>>0;
}
export function zipParts(files){
 const encoder=new TextEncoder();
 const contents=[],directory=[];
 let offset=0,directorySize=0;
 for(const {name,bytes} of files){
  const filename=encoder.encode(name);
  const local=new Uint8Array(30);
  const entry=new Uint8Array(46);
  const l=new DataView(local.buffer),d=new DataView(entry.buffer);
  const crc=crc32(bytes);
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);
  l.setUint16(6,0x800,true);l.setUint16(12,33,true);
  l.setUint32(14,crc,true);l.setUint32(18,bytes.length,true);
  l.setUint32(22,bytes.length,true);l.setUint16(26,filename.length,true);
  d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
  d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);
  d.setUint32(16,crc,true);d.setUint32(20,bytes.length,true);
  d.setUint32(24,bytes.length,true);d.setUint16(28,filename.length,true);
  d.setUint32(42,offset,true);
  contents.push(local,filename,bytes);
  directory.push(entry,filename);
  offset+=local.length+filename.length+bytes.length;
  directorySize+=entry.length+filename.length;
 }
 const end=new Uint8Array(22);
 const e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);
 e.setUint16(10,files.length,true);e.setUint32(12,directorySize,true);e.setUint32(16,offset,true);
 return [...contents,...directory,end];
}
