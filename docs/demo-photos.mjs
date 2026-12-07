const firstFrame = [1,5,1,5,9];
export function demoPhotoName(event,index) {
  const start = firstFrame[event]??1;
  const frame = String(start + index%4).padStart(2,'0');
  return frame+'.jpg';
}

export function demoPhotoUrl(event,index) {
  return new URL('./demo-images/'+demoPhotoName(event,index),import.meta.url).pathname;
}
