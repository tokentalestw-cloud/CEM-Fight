// A compact support envelope around the body landmarks, excluding equipment.
// Its visual correction never feeds back into the combat model or shadow.
export function groundContact(pose) {
  const radians = (pose.roll ?? 0) * Math.PI / 180;
  const [x, y] = pose.root;
  if (!radians) return { radians, x, y, lift:0 };

  const sin = Math.sin(radians), cos = Math.cos(radians);
  const width = Math.hypot(pose.bind.neck[0] - pose.bind.pelvis[0],
    pose.bind.neck[1] - pose.bind.pelvis[1]);
  const head = [pose.neck[0] + Math.sin(pose.turn) * width * .24,
    pose.neck[1] - Math.cos(pose.turn) * width * .24];
  const landmarks = [
    [head,.24],[pose.shoulder,.18],[pose.backShoulder,.18],[pose.root,.25],
    [pose.elbow,.10],[pose.backElbow,.10],[pose.grip,.11],[pose.backGrip,.11],
    [pose.front.knee,.14],[pose.back.knee,.14],[pose.front.ankle,.13],[pose.back.ankle,.13]
  ];
  let flat = -Infinity, rotated = -Infinity;
  for (const [[px,py],radius] of landmarks) {
    const padding = radius * width;
    flat = Math.max(flat,py+padding);
    rotated = Math.max(rotated,y+(px-x)*sin+(py-y)*cos+padding);
  }
  return {radians,x,y,lift:rotated-flat};
}
