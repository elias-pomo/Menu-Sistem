import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CAPAS, type EstadoEscena, type NombreCapa } from "./estado-escena";

/**
 * La hamburguesa y su cajita. Los ingredientes son fotos recortadas (public/landing, generadas con IA,
 * todas con la misma cámara y la misma luz) puestas en planos que miran de frente; la cajita es 3D de
 * verdad, así se abre, se cierra y dobla en las esquinas con la hamburguesa adentro.
 * No sabe nada del scroll: dibuja lo que dice `EstadoEscena`, que mueve la coreografía.
 * Medidas en "radios de hamburguesa": el pan mide 1 de radio.
 */

const malla = (geo: BufferGeometry, mat: Material) => {
  const m = new Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

function lienzo(ancho: number, alto: number, dibujar: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = ancho;
  el.height = alto;
  const c = el.getContext("2d");
  if (c) dibujar(c);
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ─── Cajita ─────────────────────────────────────────────────────────────────

/** Tronco de base cuadrada con esquinas redondeadas y un piso. */
function tronco(abajo: number, arriba: number, alto: number) {
  const contorno = (lado: number, r: number) => {
    const p: [number, number][] = [];
    for (let e = 0; e < 4; e++) {
      const sx = e === 0 || e === 3 ? 1 : -1;
      const sz = e < 2 ? 1 : -1;
      for (let k = 0; k <= 8; k++) {
        const a = (e + k / 8) * (Math.PI / 2);
        p.push([sx * (lado - r) + Math.cos(a) * r, sz * (lado - r) + Math.sin(a) * r]);
      }
    }
    return p;
  };
  const a = contorno(abajo, 0.16);
  const b = contorno(arriba, 0.2);
  const pos: number[] = [];
  const total = a.length;
  const triangulo = (...v: [number, number, number][]) => v.forEach((q) => pos.push(...q));
  for (let i = 0; i < total; i++) {
    const j = (i + 1) % total;
    const [a1, a2]: [number, number, number][] = [[a[i][0], 0, a[i][1]], [a[j][0], 0, a[j][1]]];
    const [b1, b2]: [number, number, number][] = [[b[i][0], alto, b[i][1]], [b[j][0], alto, b[j][1]]];
    triangulo(a1, b1, a2);
    triangulo(a2, b1, b2);
    triangulo([0, 0, 0], a1, a2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.computeVertexNormals();
  return geo;
}

const LADO = 1.3;
const ALTO_BANDEJA = 0.86;
const ALTO_TAPA = 1.12;

function cajita() {
  const grupo = new Group();
  const afuera = new MeshStandardMaterial({ color: "#d63a70", roughness: 0.62, side: DoubleSide });
  const adentro = new MeshStandardMaterial({ color: "#e9c79a", roughness: 0.9, side: DoubleSide });
  const cuerpo = (alto: number) => {
    const g = new Group();
    g.add(malla(tronco(1.1, LADO, alto), afuera));
    const interior = malla(tronco(1.08, LADO - 0.025, alto - 0.02), adentro);
    interior.position.y = 0.022;
    g.add(interior);
    return g;
  };
  const bandeja = cuerpo(ALTO_BANDEJA);
  grupo.add(bandeja);

  // La tapa es otra bandeja dada vuelta, con la bisagra atrás.
  const bisagra = new Group();
  bisagra.position.set(0, ALTO_BANDEJA, -LADO);
  const tapa = cuerpo(ALTO_TAPA);
  tapa.rotation.x = Math.PI;
  tapa.position.set(0, ALTO_TAPA, LADO);
  bisagra.add(tapa);

  const marca = lienzo(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    // El signo de Ecovex: cuatro casilleros, uno prendido.
    const [lado, aire] = [92, 14];
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i === 2 ? "#ffffff" : "rgb(255 255 255 / 0.38)";
      c.beginPath();
      c.roundRect(256 - lado - aire / 2 + (i % 2) * (lado + aire), 110 + Math.floor(i / 2) * (lado + aire), lado, lado, 14);
      c.fill();
    }
    c.fillStyle = "#ffffff";
    c.textAlign = "center";
    c.font = `800 92px ${getComputedStyle(document.querySelector(".lp") ?? document.body).getPropertyValue("--lp-display") || "sans-serif"}, sans-serif`;
    c.fillText("K7P2", 256, 410);
  });
  const sello = new Mesh(new PlaneGeometry(1.7, 1.7), new MeshStandardMaterial({ map: marca, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  sello.rotation.x = -Math.PI / 2;
  sello.position.set(0, ALTO_TAPA + 0.006, LADO);
  bisagra.add(sello);
  grupo.add(bisagra);
  return { grupo, bisagra };
}

// ─── Escena ─────────────────────────────────────────────────────────────────

/** Píxeles de la foto original que hacen un radio de pan. */
const PX = 260;
/** Lo que sube el piso cada capa y lo que cuelga por debajo de él, en píxeles de la foto. En el orden de CAPAS. */
const GROSOR = [62, 88, 112, 3, 104, 3, 30, 0];
const CUELGA = [4, 0, 0, 108, 0, 98, 0, 0];
const ALTO_TOTAL = 670;
/** Media altura de la cajita cerrada: el centro de la escena. */
const CENTRO = 0.96;

/** Desarmada, en columna. */
const COLUMNA = [-1.95, -1.36, -0.72, -0.24, 0.46, 0.92, 1.5, 2.12];
/** Portada: la misma columna, pero suelta en el aire. x, y, inclinación. */
const SUELTA: [number, number, number][] = [
  [0.42, -2.0, 0.1],
  [-0.5, -1.36, -0.12],
  [0.52, -0.72, 0.12],
  [-0.36, -0.12, -0.14],
  [0.42, 0.5, 0.1],
  [-0.46, 1.06, -0.16],
  [0.46, 1.66, 0.14],
  [-0.12, 2.42, -0.16],
];

/** Alturas del centro de cada foto con la hamburguesa armada con esas capas. */
function apilar(fotos: readonly HTMLImageElement[], elegidas: readonly NombreCapa[]) {
  let piso = 0;
  const abajo = CAPAS.map((c, i) => {
    if (!elegidas.includes(c)) return 0;
    const y = piso - CUELGA[i];
    piso += GROSOR[i];
    return y;
  });
  const ultima = CAPAS.length - 1;
  const alto = elegidas === CAPAS ? ALTO_TOTAL : piso + fotos[ultima].naturalHeight;
  return abajo.map((y, i) => (y + fotos[i].naturalHeight / 2 - alto / 2) / PX);
}

export type FotosCapas = readonly HTMLImageElement[];

export const cargarCapas = (): Promise<FotosCapas> =>
  Promise.all(
    CAPAS.map(async (nombre) => {
      const img = new Image();
      img.src = `/landing/${nombre}.webp`;
      await img.decode();
      return img;
    }),
  );

export type Escena3D = {
  medir: () => void;
  dibujar: (estado: EstadoEscena, segundos: number) => void;
  /** Foto de la hamburguesa armada, para el menú del celular. */
  foto: (ancho: number, alto: number, capas?: readonly NombreCapa[]) => string;
  soltar: () => void;
};

export function crearEscena(canvas: HTMLCanvasElement, fotos: FotosCapas): Escena3D {
  const render = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  render.toneMapping = NeutralToneMapping;
  render.toneMappingExposure = 1.0;
  render.shadowMap.enabled = true;
  render.shadowMap.type = PCFShadowMap;

  const escena = new Scene();
  const pmrem = new PMREMGenerator(render);
  const entorno = pmrem.fromScene(new RoomEnvironment(), 0.04);
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.5;

  const DISTANCIA = 20;
  const camara = new PerspectiveCamera(26, 1, 0.1, 80);
  camara.position.set(0, 0, DISTANCIA);
  const altoVisible = 2 * DISTANCIA * Math.tan((26 * Math.PI) / 360);

  escena.add(new AmbientLight("#ffe9d2", 0.35));
  const sol = new DirectionalLight("#fff0dc", 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.normalBias = 0.03;
  sol.shadow.bias = -0.0004;
  const contra = new DirectionalLight("#ff9fc0", 1.5);
  const relleno = new DirectionalLight("#bfe8d4", 0.7);
  escena.add(sol, sol.target, contra, contra.target, relleno, relleno.target);

  const pivote = new Group(); // posición, tamaño e inclinación
  const giro = new Group(); // vuelta de la cajita sobre su eje
  const comida = new Group(); // siempre de frente: son fotos
  pivote.add(giro);
  escena.add(pivote, comida);

  const capas = fotos.map((img, i) => {
    const textura = new Texture(img);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 4;
    textura.needsUpdate = true;
    // Tapa lo que tiene atrás, pero no escribe profundidad: el orden entre capas es el del armado.
    const plano = new Mesh(new PlaneGeometry(img.naturalWidth / PX, img.naturalHeight / PX), new MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false }));
    plano.renderOrder = i + 1;
    comida.add(plano);
    return plano;
  });
  const armada = apilar(fotos, CAPAS);

  const caja = cajita();
  giro.add(caja.grupo);

  const sombra = new Mesh(
    new CircleGeometry(1, 48),
    new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: lienzo(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 6, 64, 64, 64);
        g.addColorStop(0, "rgb(2 12 9 / 0.75)");
        g.addColorStop(0.55, "rgb(2 12 9 / 0.35)");
        g.addColorStop(1, "rgb(2 12 9 / 0)");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    }),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.renderOrder = -1;
  pivote.add(sombra);

  let [ancho, alto] = [1, 1];
  const medir = () => {
    ancho = canvas.clientWidth || 1;
    alto = canvas.clientHeight || 1;
    render.setPixelRatio(Math.min(window.devicePixelRatio || 1, ancho < 768 ? 1.75 : 2));
    render.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  };
  medir();

  const colocar = (e: EstadoEscena, s: number) => {
    const u = altoVisible / alto; // unidades por píxel
    pivote.position.set((e.x - ancho / 2) * u, (alto / 2 - e.y) * u, 0);
    pivote.scale.setScalar(Math.max(0.0001, e.radio * u));
    pivote.rotation.set(e.inclina, 0, e.ladea);
    giro.rotation.y = e.giro;
    comida.position.copy(pivote.position);
    comida.position.y += Math.sin(s * 1.1) * 0.06 * e.flota * pivote.scale.x;
    // Al cerrar la tapa se aplasta apenas, para entrar.
    comida.scale.set(pivote.scale.x, pivote.scale.x * (1 - 0.3 * e.tapa), 1);
    comida.rotation.z = e.ladea;

    capas.forEach((g, i) => {
      const capa = e.capas[i];
      const suelta = 1 - capa.orden;
      const [sx, sy, rz] = SUELTA[i];
      const aire = e.flota * (1 - capa.armada);
      g.position.x = sx * suelta + Math.sin(s * 0.7 + i * 2.1) * 0.035 * aire;
      g.position.y = mezcla(mezcla(sy, COLUMNA[i], capa.orden), armada[i], capa.armada) + Math.sin(s * 0.9 + i * 1.3) * 0.045 * aire;
      g.rotation.z = rz * suelta + Math.sin(s * 0.6 + i * 1.7) * 0.025 * aire;
    });

    caja.grupo.visible = e.caja > 0.001;
    // La bandeja sube desde abajo y la recibe.
    caja.grupo.position.y = -CENTRO - 0.03 - (1 - e.caja) * 3.2;
    caja.grupo.scale.setScalar(mezcla(0.55, 1, e.caja));
    caja.bisagra.rotation.x = -(1 - e.tapa) * 1.95;
    comida.visible = e.tapa < 0.97;

    sombra.position.y = -CENTRO - 0.06;
    const tamSombra = mezcla(1.35, 1.95, e.caja);
    sombra.scale.set(tamSombra, tamSombra, 1);
    (sombra.material as MeshBasicMaterial).opacity = e.sombra;

    // Las luces acompañan: así la sombra propia no se pierde al moverse por la pantalla.
    const r = pivote.scale.x;
    const luz = (l: DirectionalLight, x: number, y: number, z: number) => {
      l.position.set(pivote.position.x + x * r, pivote.position.y + y * r, z * r);
      l.target.position.copy(pivote.position);
    };
    luz(sol, -3.2, 5.5, 5);
    luz(contra, 4.5, 2, -4);
    luz(relleno, 4, -1, 5);
    const c = sol.shadow.camera;
    const lado = 4 * r;
    if (Math.abs(c.right - lado) > 0.0001) {
      c.left = c.bottom = -lado;
      c.right = c.top = lado;
      c.near = 0.1 * r;
      c.far = 18 * r;
      c.updateProjectionMatrix();
    }
  };

  return {
    medir,
    dibujar(estado, s) {
      if (estado.opacidad <= 0.001) {
        render.clear();
        return;
      }
      colocar(estado, s);
      render.render(escena, camara);
    },
    foto(w, h, elegidas = CAPAS) {
      const previo = [ancho, alto];
      [ancho, alto] = [w, h];
      render.setPixelRatio(1);
      render.setSize(w, h, false);
      camara.aspect = w / h;
      camara.updateProjectionMatrix();
      colocar(
        { x: w / 2, y: h * 0.51, radio: Math.min(w * 0.36, h * 0.335), giro: 0.5, inclina: 0.24, ladea: 0, flota: 0, sombra: 0.5, opacidad: 1, caja: 0, tapa: 0, capas: CAPAS.map(() => ({ orden: 1, armada: 1 })) },
        0,
      );
      const alturas = apilar(fotos, elegidas);
      capas.forEach((g, i) => {
        g.visible = elegidas.includes(CAPAS[i]);
        g.position.y = alturas[i];
      });
      render.render(escena, camara);
      capas.forEach((g) => (g.visible = true));
      const url = canvas.toDataURL("image/webp", 0.86);
      [ancho, alto] = previo;
      medir();
      return url;
    },
    soltar() {
      escena.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.map?.dispose();
          m.dispose();
        }
      });
      entorno.dispose();
      pmrem.dispose();
      render.dispose();
    },
  };
}
