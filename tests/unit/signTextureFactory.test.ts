import { describe, expect, it } from 'vitest';
import { computeCanvasDimensions } from '../../src/scene/graybox/signTextureFactory';

describe('signTextureFactory', () => {
  it('matches canvas pixel aspect ratio to physical 3D screen dimensions', () => {
    const rooftop = computeCanvasDimensions(9.64, 4.84);
    expect(rooftop.width).toBe(1024);
    expect(rooftop.width / rooftop.height).toBeCloseTo(9.64 / 4.84, 1);

    const kiosk = computeCanvasDimensions(1.19, 2.16);
    expect(kiosk.height).toBe(1024);
    expect(kiosk.width / kiosk.height).toBeCloseTo(1.19 / 2.16, 1);

    const fascia = computeCanvasDimensions(4.04, 0.89);
    expect(fascia.width).toBe(1024);
    expect(fascia.width / fascia.height).toBeCloseTo(4.04 / 0.89, 1);
  });

  it('guards against degenerate zero/negative screen dimensions', () => {
    const dims = computeCanvasDimensions(0, 0);
    expect(dims.width).toBeGreaterThanOrEqual(160);
    expect(dims.height).toBeGreaterThanOrEqual(160);
  });
});
