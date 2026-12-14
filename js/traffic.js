// 坐标为全线里程（米）。路面、标线和车轮共用相同的桥面剖面。
export const ASPHALT = 0.08;
export const BRIDGE = [80, 125];
export function roadHeight(x, river) {
  const distance = Math.abs(x - river);
  return ASPHALT + 1.8 * Math.max(0, Math.min(1, (BRIDGE[1] - distance) / (BRIDGE[1] - BRIDGE[0])));
}

const LOOP = 2600;
export function createTraffic(random) {
  const cars = [];
  // 同车道共享速度，每个车位最多偏移间距的 38%，环绕接缝也保留车距。
  for (const [lane, speed] of [-11, -15, 16, 12].entries()) {
    const count = [15, 12, 13, 16][lane];
    const step = LOOP / count;
    for (let i = 0; i < count; i++) {
      cars.push({ z: 16 + 4 * lane, speed, start: (i + 0.76 * random()) * step });
    }
  }
  return cars;
}

export function carOffset(car, time, trainX) {
  const x = car.start + car.speed * time - trainX + LOOP / 2;
  return x - Math.floor(x / LOOP) * LOOP - LOOP / 2;
}
