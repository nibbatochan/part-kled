// Depth of field needs the depth of every dot. WebGL2 cannot give two draw buffers different blend equations, so the dots are drawn a
// second time into a depth target (MAX blending) with this vertex shader: the point shader with its last line swapped for a depth write.
// The existing shaders are not edited; if the last line ever changes, this throws at load instead of drawing a wrong depth.
import { POINT_VERT } from './shaders';

const LAST = 'vCol = o * alpha * (1.0 - 0.3 * streaming) * opacity * (1.0 + pulse * 0.3);';
// 0.1 .. 1.0: 0 stays "no dot". home.z is the picture's own depth, about -0.5 far to 0.3 near (measured on the sample statue), before the DEPTH slider scales it.
const DEPTH = 'vCol = vec3(0.1 + 0.9 * clamp(home.z + 0.5, 0.0, 1.0)) * step(0.001, alpha);';

if (!POINT_VERT.includes(LAST)) throw new Error('depthPass: the point shader changed; update LAST in src/lite/depthPass.ts');
export const DEPTH_VERT = POINT_VERT.replace(LAST, DEPTH);
