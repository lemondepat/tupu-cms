import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lampParts, linearPaint, shadeIndex, type LampState, type Paint, type Palette } from './lamp-model';

export type Stage = Awaited<ReturnType<typeof createLampStage>>;
type Piece = Mesh<import('three').BufferGeometry, MeshStandardMaterial>;
const pale = '#efece6';
function label(p: Paint) {
  return p.hex.toUpperCase() + '    /    ' + p.opacity + '%';
}
function factorToHex(color: Color) {
  return '#' + color.getHexString();
}
function drawShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!,
    gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(47,31,20,.56)');
  gradient.addColorStop(0.4, 'rgba(58,45,35,.31)');
  gradient.addColorStop(0.6, 'rgba(76,53,33,.09)');
  gradient.addColorStop(1, 'rgba(90,65,48,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  return new CanvasTexture(c);
}

export async function createLampStage(canvas: HTMLCanvasElement, source: ArrayBuffer) {
  const gltf = await new GLTFLoader().parseAsync(source.slice(0), '');
  const meshes = lampParts.map(name => gltf.scene.getObjectByName(name) as Piece);
  const tracks = gltf.animations.find(clip => clip.name.startsWith('tupu-explode:'))?.tracks;
  if (!tracks || meshes.some(m => !m || !m.isMesh || !m.material?.isMeshStandardMaterial))
    throw Error('找不到台灯零件');
  const shifts = meshes.map(m => {
    const track = tracks.find(t => t.name === m.name + '.position');
    if (!track || track.values.length !== 6) throw Error('台灯的炸开动画未同步');
    return new Vector3().fromArray(track.values, 3);
  });
  const original = meshes.map(m => m.material.color.clone());
  const sourcePaint = original.map(c => ({ hex: factorToHex(c), opacity: 100 }));
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
  const renderer = gl
    ? new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, preserveDrawingBuffer: true })
    : null;
  if (renderer) {
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
  }
  const software = renderer ? null : canvas.getContext('2d');
  if (!renderer && !software) throw Error('浏览器不支持三维绘图');
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 80);
  const light = new DirectionalLight(0xfff7e9, 1.25);
  light.position.set(-3, 4, 5);
  const rim = new DirectionalLight(0xfff5ea, 1.6);
  rim.position.set(0, 3, -4);
  scene.add(gltf.scene, new HemisphereLight(0xfffbf7, 0xcfc0ab, 0.46), light, rim);
  function roomMap(renderer: WebGLRenderer) {
    const room = new RoomEnvironment(),
      pmrem = new PMREMGenerator(renderer);
    const target = pmrem.fromScene(room, 0.032);
    pmrem.dispose();
    room.dispose();
    return target;
  }
  const room = renderer ? roomMap(renderer) : null;
  if (room) {
    scene.environment = room.texture;
    scene.environmentIntensity = 0.72;
  }
  const shadow = new Mesh(
    new PlaneGeometry(1.8, 1.36),
    new MeshBasicMaterial({ map: drawShadow(), transparent: true, depthWrite: false, side: DoubleSide }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  scene.add(shadow);
  const ray = new Raycaster();
  const clamp = MathUtils.clamp;
  const orbit = new Vector3();
  function placement(state: LampState, w: number, h: number) {
    const t = state.spread / 100;
    const yaw = MathUtils.degToRad(state.angle.yaw),
      el = MathUtils.degToRad(state.angle.elevation);
    const center = 0.0225 + t * 0.185;
    const frame = Math.max(1.65 + 1.26 * t, (1.26 * h) / w);
    camera.top = frame * 0.5;
    camera.bottom = -camera.top;
    camera.right = (frame * 0.5 * w) / h;
    camera.left = -camera.right;
    camera.position.set(
      5 * Math.sin(yaw) * Math.cos(el),
      center + 5 * Math.sin(el),
      5 * Math.cos(yaw) * Math.cos(el),
    );
    camera.lookAt(orbit.set(0, center, 0));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    meshes.forEach((m, i) => m.position.copy(shifts[i]).multiplyScalar(t));
    shadow.position.set(0.055, meshes[0].position.y - 0.57, -0.032);
    scene.updateMatrixWorld();
  }
  function colorize(palette: Palette) {
    meshes.forEach((m, index) => {
      const mat = m.material,
        paint = palette[index];
      if (!paint) {
        mat.color.copy(original[index]);
        mat.opacity = 1;
      } else {
        const [r, g, b, a] = linearPaint(paint);
        mat.color.setRGB(r, g, b);
        mat.opacity = a;
      }
      const transparent = mat.opacity < 1;
      if (mat.transparent !== transparent) {
        mat.transparent = transparent;
        mat.depthWrite = !transparent;
        mat.needsUpdate = true;
      }
    });
  }
  // Headless and GPU-disabled browsers still rotate and inspect the actual five GLB meshes.
  function drawSoftware(ctx: CanvasRenderingContext2D, x: number, w: number, h: number) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    type Face = { points: Vector3[]; fill: string; alpha: number; depth: number };
    const faces: Face[] = [];
    const light = new Vector3(-0.5, 0.7, 0.75).normalize(),
      eye = camera.getWorldDirection(new Vector3()).negate();
    for (const m of meshes) {
      const pa = m.geometry.getAttribute('position'),
        idx = m.geometry.getIndex()!;
      const pos = Array.from({ length: pa.count }, (_, i) =>
        new Vector3().fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld),
      );
      const projected = pos.map(p => p.clone().project(camera));
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i),
          b = idx.getX(i + 1),
          c = idx.getX(i + 2);
        const normal = new Vector3()
          .subVectors(pos[b], pos[a])
          .cross(new Vector3().subVectors(pos[c], pos[a]))
          .normalize();
        if (normal.dot(eye) <= 0) continue;
        const points = [projected[a], projected[b], projected[c]];
        const strength = 0.44 + 0.77 * Math.max(0, normal.dot(light));
        const fill = m.material.color.clone().multiplyScalar(strength).getStyle();
        faces.push({
          points,
          fill,
          alpha: m.material.opacity,
          depth: (points[0].z + points[1].z + points[2].z) / 3,
        });
      }
    }
    const ground = shadow.position.clone().project(camera);
    ctx.save();
    ctx.translate(w / 2, ((1 - ground.y) * h) / 2);
    ctx.scale(1, 0.24);
    const range = (0.72 * h) / (camera.top - camera.bottom);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, range);
    gradient.addColorStop(0, '#2f281f66');
    gradient.addColorStop(1, '#2f281f00');
    ctx.fillStyle = gradient;
    ctx.fillRect(-range, -range, 2 * range, 2 * range);
    ctx.restore();
    for (const { points, fill, alpha } of faces.sort((a, b) => b.depth - a.depth)) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.fillStyle = ctx.strokeStyle = fill;
      ctx.lineWidth = 0.75;
      for (const p of points) ctx.lineTo(((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  function draw(state: LampState, width: number, height: number) {
    if (renderer) {
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
      renderer.setScissorTest(true);
    } else if (software) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      software.clearRect(0, 0, width, height);
    }
    const n = state.compare ? 2 : 1;
    const w = width / n;
    placement(state, w, height);
    for (let i = 0; i < n; i++) {
      colorize(state.choices[state.compare ? i : state.active]);
      if (renderer) {
        renderer.setViewport(i * w, 0, w, height);
        renderer.setScissor(i * w, 0, w, height);
        renderer.render(scene, camera);
      } else if (software) drawSoftware(software, i * w, w, height);
    }
  }
  function render(state: LampState) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = clamp(devicePixelRatio, 1, 2);
    draw(state, Math.max(2, Math.round(width * ratio * 0.5) * 2), Math.round(height * ratio));
  }
  function pick(state: LampState, clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width / (state.compare ? 2 : 1);
    const x = clientX - rect.left;
    const variant = state.compare ? (x >= w ? 1 : 0) : state.active;
    placement(state, w, rect.height);
    ray.setFromCamera(
      new Vector2(((x % w) / w) * 2 - 1, 1 - (2 * (clientY - rect.top)) / rect.height),
      camera,
    );
    const hit = ray
      .intersectObjects(meshes, false)
      .find(h => state.choices[variant][meshes.indexOf(h.object as Piece)]?.opacity !== 0);
    return hit ? { variant, part: meshes.indexOf(hit.object as Piece) } : null;
  }
  function board(state: LampState) {
    const output = document.createElement('canvas');
    output.width = 1920;
    output.height = 1200;
    const ctx = output.getContext('2d')!;
    ctx.fillStyle = pale;
    ctx.fillRect(0, 0, 1920, 1200);
    ctx.fillStyle = '#232720';
    ctx.font = '600 38px system-ui';
    ctx.fillText('台灯配色提案', 72, 86);
    ctx.font = '25px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('Tupu    /    01     +     02', 1848, 84);
    ctx.fillStyle = '#f6f5f1';
    ctx.fillRect(48, 144, 902, 1008);
    ctx.fillRect(970, 144, 902, 1008);
    draw({ ...state, compare: true, spread: 0 }, 1800, 822);
    ctx.drawImage(canvas, 0, 0, 900, 822, 49, 156, 900, 822);
    ctx.drawImage(canvas, 900, 0, 900, 822, 971, 156, 900, 822);
    render(state);
    state.choices.forEach((palette, i) => {
      const paint = palette[shadeIndex] || sourcePaint[shadeIndex],
        x = i * 922 + 99;
      ctx.fillStyle = paint.hex;
      ctx.beginPath();
      ctx.arc(x + 22, 1050, 22, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#232720';
      ctx.font = '600 34px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText((i ? 'B' : 'A') + '   外灯罩', x + 68, 1063);
      ctx.textAlign = 'right';
      ctx.font = '30px ui-monospace, monospace';
      ctx.fillText(label(paint), x + 800, 1062);
      const extra = palette.flatMap((p, j) => (p && j !== shadeIndex ? [lampParts[j]] : []));
      ctx.font = '22px system-ui';
      ctx.fillStyle = '#60645d';
      ctx.fillText(extra.length ? '另调整了' + extra.join('、') : '其余零件保留原样', x + 800, 1109);
    });
    return new Promise<Blob>((resolve, reject) =>
      output.toBlob(blob => (blob ? resolve(blob) : reject(Error('导出失败'))), 'image/png'),
    );
  }
  function dispose() {
    room?.dispose();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    shadow.geometry.dispose();
    shadow.material.map?.dispose();
    shadow.material.dispose();
    renderer?.dispose();
  }
  return { render, pick, dispose, board, sourcePaint, mode: renderer ? 'WebGL' : 'Canvas' };
}
