import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createVoxelTextures } from './voxelTextures';
import { ActiveDeliveryEvent, PlayerRole, ShopId, WorldLighting, WorldTelemetry } from './types';
import type { RemotePlayerSnapshot } from './multiplayerTypes';
import { ROLE_META, SHOPS } from './state';
import { DELIVERY_DESTINATIONS } from './missions';

export interface VoxelWorldCallbacks {
  onSelectShop: (shopId: ShopId) => void;
  onNearShopChange: (shopId: ShopId | null) => void;
  onSelectDestination?: (destinationId: string) => void;
  onNearDestinationChange?: (destinationId: string | null) => void;
  onDeliveryArrived: (event: ActiveDeliveryEvent) => void;
  onTelemetry?: (telemetry: WorldTelemetry) => void;
}

export interface VoxelWorldSyncState {
  role: PlayerRole;
  shirtColor: string;
  hatColor: string;
  topShopId: ShopId;
  lighting: WorldLighting;
  pendingDelivery: ActiveDeliveryEvent | null;
  playerItemCount: number;
  missionTarget: { x: number; z: number; mode: 'pickup' | 'dropoff' } | null;
  isCarryingPackage: boolean;
}

interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Reusable scratch math objects (zero GC in animation loop)
const _moveDir = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function isSoftwareRendererContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface VoxelWorldController {
  syncState: (next: VoxelWorldSyncState) => void;
  setRemotePlayers: (players: RemotePlayerSnapshot[]) => void;
  teleportToShop: (shopId: ShopId) => void;
  teleportToDestination: (destinationId: string) => void;
  triggerVirtualMove: (dx: number, dz: number) => void;
  triggerInteractNearest: () => void;
  dispose: () => void;
}

function buildCompositeTree(
  x: number,
  z: number,
  height: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, height, 0.9), trunkMat);
  trunk.position.y = height / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 3.4), leafMat);
  c1.position.y = height + 0.3;
  c1.castShadow = true;
  c1.receiveShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 2.3), leafMat);
  c2.position.y = height + 1.45;
  c2.castShadow = true;
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), leafMat);
  c3.position.y = height + 2.25;
  g.add(c3);
  return g;
}

function buildShopStructure(
  shopId: ShopId,
  textures: ReturnType<typeof createVoxelTextures>,
  signBg: string,
  signTitle: string,
  stripeTex: THREE.CanvasTexture
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { shopId };

  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.whiteBrick,
    roughness: 0.82,
    metalness: 0.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    roughness: 0.78,
    metalness: 0.0,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    roughness: 0.55,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbde0fe,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.35,
    metalness: 0.65,
  });

  if (shopId === 'banca') {
    // Player's customizable market stall (open voxel kiosk)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 2.2), woodMat);
    counter.position.set(0, 0.675, 0);
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    const postGeo = new THREE.BoxGeometry(0.35, 3.6, 0.35);
    const posts: [number, number][] = [
      [-2.6, -0.95],
      [2.6, -0.95],
      [-2.6, 0.95],
      [2.6, 0.95],
    ];
    for (const [px, pz] of posts) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.8, pz);
      post.castShadow = true;
      group.add(post);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.6, 3.2), awningMat);
    roof.position.set(0, 3.8, 0);
    roof.castShadow = true;
    group.add(roof);

    const roofTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 2.0), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6 }));
    roofTop.position.set(0, 4.3, 0);
    group.add(roofTop);

    // Real-world voxel objects displayed on the player's market counter:
    // 1) Mini Hamburger
    const bBot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.75), new THREE.MeshStandardMaterial({ color: 0xe69f3e, roughness: 0.72 }));
    bBot.position.set(-1.6, 1.43, 0.15);
    group.add(bBot);
    const bPat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.85 }));
    bPat.position.set(-1.6, 1.56, 0.15);
    group.add(bPat);
    const bChz = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.82), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
    bChz.position.set(-1.6, 1.65, 0.15);
    group.add(bChz);
    const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 0.75), new THREE.MeshStandardMaterial({ color: 0xe69f3e, roughness: 0.7 }));
    bTop.position.set(-1.6, 1.77, 0.15);
    group.add(bTop);

    // 2) Chilled Mango Juice Bottle
    const jBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.75, 0.36), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }));
    jBody.position.set(-0.4, 1.73, 0.1);
    group.add(jBody);
    const jCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.4 }));
    jCap.position.set(-0.4, 2.16, 0.1);
    group.add(jCap);

    // 3) Medicine Box with Green Cross
    const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.52), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    mBox.position.set(0.65, 1.63, 0.12);
    group.add(mBox);
    const mCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.04), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    mCrossV.position.set(0.65, 1.63, 0.39);
    group.add(mCrossV);
    const mCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    mCrossH.position.set(0.65, 1.63, 0.39);
    group.add(mCrossH);

    // 4) Fresh Fruit Crate
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.75), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }));
    crate.position.set(1.75, 1.56, 0.12);
    group.add(crate);
    const apple = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
    apple.position.set(1.52, 1.88, 0.12);
    group.add(apple);
    const orange = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
    orange.position.set(1.88, 1.89, 0.16);
    group.add(orange);

    const signMat = new THREE.MeshStandardMaterial({
      map: textures.signTexture(signTitle, signBg, '#FFFFFF'),
      roughness: 0.4,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.2), signMat);
    signBoard.position.set(0, 4.9, 0.85);
    group.add(signBoard);
  } else {
    // Full composite voxel shop building
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.4, 6.8), new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 }));
    plinth.position.y = 0.2;
    plinth.receiveShadow = true;
    group.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 5.6), brickMat);
    body.position.y = 2.6;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.6, 6.0), new THREE.MeshStandardMaterial({ color: signBg, roughness: 0.5 }));
    parapet.position.y = 5.1;
    parapet.castShadow = true;
    group.add(parapet);

    // Front awning angled slightly
    const awning = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 1.9), awningMat);
    awning.position.set(0, 3.05, 3.35);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    group.add(awning);

    // Storefront glass windows & door
    const winLeft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 0.16), glassMat);
    winLeft.position.set(-2.1, 1.85, 2.82);
    group.add(winLeft);

    const winRight = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 0.16), glassMat);
    winRight.position.set(2.1, 1.85, 2.82);
    group.add(winRight);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.35, 0.22), darkMetal);
    door.position.set(0, 1.55, 2.82);
    group.add(door);

    // Sign board facing plaza
    const signMat = new THREE.MeshStandardMaterial({
      map: textures.signTexture(signTitle, signBg, '#FFFFFF'),
      roughness: 0.38,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.2, 0.28), signMat);
    sign.position.set(0, 6.0, 2.55);
    sign.castShadow = true;
    group.add(sign);

    // Unique iconic rooftop & storefront voxel sculptures (real-world objects!)
    if (shopId === 'burger') {
      const bunBottom = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 3.2), new THREE.MeshStandardMaterial({ color: 0xe69f3e, roughness: 0.72 }));
      bunBottom.position.set(0, 5.7, 0);
      group.add(bunBottom);

      const patty = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 3.4), new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.85 }));
      patty.position.set(0, 6.25, 0);
      group.add(patty);

      const cheese = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.18, 3.55), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      cheese.position.set(0, 6.58, 0);
      group.add(cheese);

      const tomato = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.18, 3.25), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }));
      tomato.position.set(0, 6.74, 0);
      group.add(tomato);

      const lettuce = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 3.5), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 }));
      lettuce.position.set(0, 6.92, 0);
      group.add(lettuce);

      const bunTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 3.2), new THREE.MeshStandardMaterial({ color: 0xe69f3e, roughness: 0.7 }));
      bunTop.position.set(0, 7.4, 0);
      bunTop.castShadow = true;
      group.add(bunTop);

      // Sesame seeds
      const seedMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
      const seedOffsets: [number, number][] = [
        [-0.8, -0.7],
        [0.0, -0.9],
        [0.85, -0.6],
        [-0.6, 0.55],
        [0.45, 0.65],
      ];
      for (const [sx, sz] of seedOffsets) {
        const seed = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.18), seedMat);
        seed.position.set(sx, 7.82, sz);
        group.add(seed);
      }

      // Storefront fries cup
      const friesCup = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.75), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
      friesCup.position.set(3.0, 0.9, 3.4);
      group.add(friesCup);
      const fryMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
      for (let i = 0; i < 4; i++) {
        const fry = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65 + (i % 2) * 0.15, 0.14), fryMat);
        fry.position.set(2.7 + i * 0.2, 1.65, 3.4);
        group.add(fry);
      }
    } else if (shopId === 'begamart') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 1.8), new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.48 }));
      bag.position.set(0, 6.6, 0);
      bag.castShadow = true;
      group.add(bag);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.35), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
      handle.position.set(0, 8.0, 0);
      group.add(handle);

      // Storefront fruit crate + juice bottle
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.1), woodMat);
      crate.position.set(-2.9, 0.75, 3.5);
      group.add(crate);
      const fColors = [0xdc2626, 0xf97316, 0x84cc16];
      fColors.forEach((col, i) => {
        const fruit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
        fruit.position.set(-3.35 + i * 0.45, 1.3, 3.5);
        group.add(fruit);
      });
      const juice = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 0.55), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }));
      juice.position.set(2.9, 0.98, 3.5);
      group.add(juice);
      const juiceCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.36), new THREE.MeshStandardMaterial({ color: 0xff5a00 }));
      juiceCap.position.set(2.9, 1.65, 3.5);
      group.add(juiceCap);
    } else if (shopId === 'farmacia') {
      const crossMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0.25, roughness: 0.35 });
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.7, 0.6), crossMat);
      vBar.position.set(0, 6.8, 0);
      group.add(vBar);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.95, 0.6), crossMat);
      hBar.position.set(0, 6.8, 0);
      group.add(hBar);

      // Storefront medicine bottle + pill box
      const pillBottle = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 0.85), new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 }));
      pillBottle.position.set(-2.9, 1.02, 3.5);
      group.add(pillBottle);
      const pillCap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.95), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
      pillCap.position.set(-2.9, 1.76, 3.5);
      group.add(pillCap);

      const medBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 }));
      medBox.position.set(2.9, 0.88, 3.5);
      group.add(medBox);
      const miniV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.05), crossMat);
      miniV.position.set(2.9, 0.88, 3.92);
      group.add(miniV);
      const miniH = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.05), crossMat);
      miniH.position.set(2.9, 0.88, 3.92);
      group.add(miniH);
    } else if (shopId === 'tech') {
      // Voxel headphone arch + flower planter + phone stand
      const hpMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.55 });
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.7), hpMat);
      band.position.set(0, 7.4, 0);
      group.add(band);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 1.1), darkMetal);
      earL.position.set(-1.15, 6.6, 0);
      group.add(earL);
      const earR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 1.1), darkMetal);
      earR.position.set(1.15, 6.6, 0);
      group.add(earR);

      // Colorful voxel flower bed beside entrance
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 1.0), woodMat);
      planter.position.set(-3.1, 0.7, 3.6);
      group.add(planter);
      const fColors = [0xff5a00, 0xec4899, 0xfacc15];
      fColors.forEach((col, i) => {
        const flower = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
        flower.position.set(-3.65 + i * 0.55, 1.25, 3.6);
        group.add(flower);
      });

      // Smartphone display stand
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 0.18), darkMetal);
      stand.position.set(2.9, 1.15, 3.5);
      group.add(stand);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.35 }));
      screen.position.set(2.9, 1.18, 3.6);
      group.add(screen);
    }
  }

  // Clickable invisible proxy hitbox (layer-friendly fast raycast)
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(shopId === 'banca' ? 6.4 : 8.2, 7.8, shopId === 'banca' ? 4.2 : 7.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 3.8;
  hitbox.userData = { shopId, isShopHitbox: true };
  group.add(hitbox);

  return group;
}

function buildVoxelPlayer(): {
  group: THREE.Group;
  torsoMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  packMesh: THREE.Mesh;
  apronMesh: THREE.Mesh;
  carryBox: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.72 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.38), pantsMat);
  leftLeg.position.set(-0.21, 0.425, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.38), pantsMat);
  rightLeg.position.set(0.21, 0.425, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.96, 0.48), torsoMat);
  torso.position.set(0, 1.32, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), skinMat);
  head.position.set(0, 2.18, 0);
  head.castShadow = true;
  group.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), eyeMat);
  eyeL.position.set(-0.17, 2.22, 0.38);
  group.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), eyeMat);
  eyeR.position.set(0.17, 2.22, 0.38);
  group.add(eyeR);

  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.84), hatMat);
  hat.position.set(0, 2.6, 0);
  hat.castShadow = true;
  group.add(hat);

  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.36), hatMat);
  brim.position.set(0, 2.52, 0.5);
  group.add(brim);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.32), skinMat);
  leftArm.position.set(-0.62, 1.32, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.32), skinMat);
  rightArm.position.set(0.62, 1.32, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  // Role accessories: Delivery Backpack (Estafeta) & Apron (Vendedor)
  const packMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.78, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.45 })
  );
  packMesh.position.set(0, 1.4, -0.52);
  packMesh.castShadow = true;
  packMesh.visible = false;
  group.add(packMesh);

  const apronMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.9, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
  );
  apronMesh.position.set(0, 1.15, 0.27);
  apronMesh.visible = false;
  group.add(apronMesh);

  // Carried delivery parcel held in front during active courier missions
  const carryBox = new THREE.Group();
  const parcelBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.62, 0.68),
    new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.78 })
  );
  parcelBody.castShadow = true;
  const parcelTape = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.14, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.45 })
  );
  parcelTape.position.y = 0.26;
  carryBox.add(parcelBody, parcelTape);
  carryBox.position.set(0, 1.28, 0.66);
  carryBox.visible = false;
  group.add(carryBox);

  return { group, torsoMat, hatMat, packMesh, apronMesh, carryBox, leftLeg, rightLeg, leftArm, rightArm };
}

function createNameplateSprite(name: string, level: number, role: PlayerRole): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Pill background
    ctx.fillStyle = 'rgba(20, 20, 19, 0.88)';
    ctx.beginPath();
    const r = 18;
    const x = 16;
    const y = 10;
    const w = 224;
    const h = 44;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ROLE_META[role]?.accent ?? '#FF5A00';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    const label = `${name.slice(0, 14)} · NV${level}`;
    ctx.fillText(label, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.7, 1);
  sprite.position.set(0, 3.28, 0);
  return sprite;
}

function buildDeliveryMoto(): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.3 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.38, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.2, metalness: 0.85 });

  const wFront = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.7), darkMat);
  wFront.position.set(0, 0.35, 0.95);
  wFront.castShadow = true;
  g.add(wFront);

  const wBack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.7), darkMat);
  wBack.position.set(0, 0.35, -0.85);
  wBack.castShadow = true;
  g.add(wBack);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 1.85), orangeMat);
  body.position.set(0, 0.85, 0.05);
  body.castShadow = true;
  g.add(body);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.16), chromeMat);
  handle.position.set(0, 1.48, 0.8);
  g.add(handle);

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 1.05), orangeMat);
  box.position.set(0, 1.65, -0.65);
  box.castShadow = true;
  g.add(box);

  const headlight = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.9 })
  );
  headlight.position.set(0, 1.08, 1.04);
  g.add(headlight);

  // Rider miniature
  const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
  riderBody.position.set(0, 1.5, 0.25);
  g.add(riderBody);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), orangeMat);
  helmet.position.set(0, 2.15, 0.28);
  g.add(helmet);

  return g;
}

export function mountVoxelWorld(
  container: HTMLDivElement,
  initialState: VoxelWorldSyncState,
  callbacks: VoxelWorldCallbacks
): VoxelWorldController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: false,
  });
  const isSoftwareGl = isSoftwareRendererContext(renderer.getContext());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ecae6);
  scene.fog = new THREE.Fog(0x8ecae6, 46, 118);

  let envTex: THREE.Texture | null = null;
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();
  } catch {
    envTex = null;
  }

  const camera = new THREE.PerspectiveCamera(
    52,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.1,
    180
  );

  const hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x7c8f58, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
  sunLight.position.set(28, 42, 24);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.left = -38;
  sunLight.shadow.camera.right = 38;
  sunLight.shadow.camera.top = 38;
  sunLight.shadow.camera.bottom = -38;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = createVoxelTextures(maxAniso);

  // Extended voxel ground (no void island)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ map: textures.grassTop, roughness: 0.95, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Central sandstone plaza
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.08, 22),
    new THREE.MeshStandardMaterial({ map: textures.plazaTile, roughness: 0.88 })
  );
  plaza.position.set(0, 0.04, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Crossroads cobblestone paths
  const roadMat = new THREE.MeshStandardMaterial({ map: textures.cobbleRoad, roughness: 0.9 });
  const roadNS = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 76), roadMat);
  roadNS.position.set(0, 0.05, 0);
  roadNS.receiveShadow = true;
  scene.add(roadNS);

  const roadEW = new THREE.Mesh(new THREE.BoxGeometry(76, 0.1, 6.2), roadMat);
  roadEW.position.set(0, 0.05, 0);
  roadEW.receiveShadow = true;
  scene.add(roadEW);

  // Subtle dashed center lines on roads
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let i = -30; i <= 30; i += 6) {
    if (Math.abs(i) < 10) continue;
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 2.2), stripeMat);
    s1.position.set(0, 0.11, i);
    scene.add(s1);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 0.28), stripeMat);
    s2.position.set(i, 0.11, 0);
    scene.add(s2);
  }

  // Central Plaza Fountain / O Bega Monument
  const fountainBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 4.2), new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 }));
  fountainBase.position.set(0, 0.35, 0);
  fountainBase.castShadow = true;
  fountainBase.receiveShadow = true;
  scene.add(fountainBase);

  const fountainWater = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82 }));
  fountainWater.position.set(0, 0.62, 0);
  scene.add(fountainWater);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.5, 0.85), new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.45 }));
  pillar.position.set(0, 1.5, 0);
  pillar.castShadow = true;
  scene.add(pillar);

  const crystal = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.9, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.6 })
  );
  crystal.position.set(0, 3.6, 0);
  scene.add(crystal);

  // Build the 5 Shops & collision boxes
  const collisions: CollisionBox[] = [{ minX: -2.5, maxX: 2.5, minZ: -2.5, maxZ: 2.5 }];
  const clickables: THREE.Object3D[] = [];
  const shopGroups = new Map<ShopId, THREE.Group>();

  const stripeByShop: Record<ShopId, THREE.CanvasTexture> = {
    burger: textures.redStripe,
    begamart: textures.orangeStripe,
    farmacia: textures.greenStripe,
    tech: textures.blueStripe,
    banca: textures.goldStripe,
  };

  for (const shop of SHOPS) {
    const group = buildShopStructure(shop.id, textures, shop.color, shop.name.toUpperCase(), stripeByShop[shop.id]);
    group.position.set(shop.x, 0, shop.z);
    // Face center road naturally
    if (shop.z > 0) {
      group.rotation.y = Math.PI;
    }
    scene.add(group);
    shopGroups.set(shop.id, group);

    group.traverse((child) => {
      if (child.userData?.isShopHitbox) {
        clickables.push(child);
      }
    });

    if (shop.id === 'banca') {
      collisions.push({
        minX: shop.x - 3.0,
        maxX: shop.x + 3.0,
        minZ: shop.z - 1.5,
        maxZ: shop.z + 1.5,
      });
    } else {
      collisions.push({
        minX: shop.x - 4.0,
        maxX: shop.x + 4.0,
        minZ: shop.z - 3.3,
        maxZ: shop.z + 3.3,
      });
    }
  }

  // Floating Algorithm Recommendation Beacon (moves smoothly above topShop!)
  const beaconGroup = new THREE.Group();
  const beaconBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 7.5, 0.42),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.35, depthWrite: false })
  );
  beaconBeam.position.y = 12.2;
  beaconGroup.add(beaconBeam);

  const beaconDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.5 })
  );
  beaconDiamond.position.y = 9.4;
  beaconGroup.add(beaconDiamond);
  scene.add(beaconGroup);

  // Residential Delivery Drop-Off Buildings around the outer plaza
  const destPadMats = new Map<string, THREE.MeshBasicMaterial>();
  for (const dest of DELIVERY_DESTINATIONS) {
    const dg = new THREE.Group();
    dg.position.set(dest.x, 0, dest.z);
    // Face center of plaza
    const angleToCenter = Math.atan2(-dest.x, -dest.z);
    dg.rotation.y = angleToCenter;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef9f2, roughness: 0.8 });
    const accentMat = new THREE.MeshStandardMaterial({ color: dest.color, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: dest.roofColor, roughness: 0.7 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.25 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.4, 4.0), wallMat);
    body.position.y = 2.7;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.destinationId = dest.id;
    dg.add(body);
    clickables.push(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.7, 4.16), accentMat);
    stripe.position.y = 2.65;
    dg.add(stripe);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 4.4), roofMat);
    roof.position.y = 5.65;
    roof.castShadow = true;
    dg.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.2), doorMat);
    door.position.set(0, 1.0, 2.02);
    dg.add(door);

    for (const wx of [-1.2, 1.2]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.16), winMat);
      win.position.set(wx, 3.85, 2.02);
      dg.add(win);
    }

    const signMat = new THREE.MeshStandardMaterial({
      map: textures.signTexture(dest.shortName.toUpperCase(), dest.color, '#FFFFFF'),
      roughness: 0.4,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 0.22), signMat);
    sign.position.set(0, 5.0, 2.16);
    dg.add(sign);

    // Drop-off landing pad directly in front of the door
    const padMat = new THREE.MeshBasicMaterial({
      color: dest.color,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    destPadMats.set(dest.id, padMat);
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.55, 24), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.11, 3.4);
    dg.add(pad);

    scene.add(dg);
    collisions.push({
      minX: dest.x - 2.4,
      maxX: dest.x + 2.4,
      minZ: dest.z - 2.4,
      maxZ: dest.z + 2.4,
    });
  }

  // Active Mission Waypoint Beacon (orange = pickup shop, emerald = customer drop-off)
  const missionBeacon = new THREE.Group();
  const missionRingMat = new THREE.MeshBasicMaterial({
    color: 0xff5a00,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const missionRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.35, 32), missionRingMat);
  missionRing.rotation.x = -Math.PI / 2;
  missionRing.position.y = 0.14;
  missionBeacon.add(missionRing);

  const missionPinMat = new THREE.MeshStandardMaterial({
    color: 0xff5a00,
    emissive: 0xff5a00,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const missionPin = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 4), missionPinMat);
  missionPin.rotation.x = Math.PI;
  missionPin.position.y = 7.4;
  missionBeacon.add(missionPin);
  missionBeacon.visible = false;
  scene.add(missionBeacon);

  // Street lamps along plaza corners
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfbbf24, emissiveIntensity: 0.8 });
  const lampCoords: [number, number][] = [
    [-7, -5],
    [7, -5],
    [-7, 5],
    [7, 5],
  ];
  for (const [lx, lz] of lampCoords) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), lampPostMat);
    post.position.set(lx, 1.9, lz);
    post.castShadow = true;
    scene.add(post);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), lampGlowMat);
    bulb.position.set(lx, 4.0, lz);
    scene.add(bulb);
  }

  // Surrounding blocky Luanda savanna/palm trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: textures.leaves, roughness: 0.82 });
  const treePositions: [number, number, number][] = [
    [-25, -22, 4.2],
    [-22, 22, 3.6],
    [25, -20, 4.5],
    [24, 21, 3.8],
    [-29, -4, 3.4],
    [29, 4, 4.1],
    [-8, -28, 3.9],
    [9, -28, 4.4],
    [-10, 26, 3.8],
    [10, 27, 4.2],
    [-34, 15, 4.6],
    [35, -14, 4.0],
    [-32, -28, 3.7],
    [33, 28, 4.3],
    [0, 32, 3.9],
  ];
  for (const [tx, tz, h] of treePositions) {
    scene.add(buildCompositeTree(tx, tz, h, trunkMat, leafMat));
  }

  // Instanced voxel flowers/grass tufts scattered around outer meadow
  const tuftCount = 90;
  const tuftMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 0.35, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
    tuftCount
  );
  const tuftColors = [0x84cc16, 0xfbbf24, 0xff5a00, 0xf472b6, 0xffffff];
  let idx = 0;
  for (let i = 0; i < tuftCount; i++) {
    const angle = (i / tuftCount) * Math.PI * 2 + (i % 7) * 0.41;
    const radius = 19 + (i % 19) * 1.45;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (Math.abs(tx) < 5 || Math.abs(tz) < 5) continue;
    const s = 0.8 + ((i * 13) % 10) * 0.04;
    _pos.set(tx, 0.175 * s, tz);
    _quat.identity();
    _scale.set(s, s, s);
    _mat4.compose(_pos, _quat, _scale);
    tuftMesh.setMatrixAt(idx, _mat4);
    _color.setHex(tuftColors[i % tuftColors.length]);
    tuftMesh.setColorAt(idx, _color);
    idx++;
  }
  tuftMesh.count = idx;
  tuftMesh.instanceMatrix.needsUpdate = true;
  if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
  tuftMesh.computeBoundingSphere();
  scene.add(tuftMesh);

  // Drifting voxel clouds
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  const cloudCoords: [number, number, number, number][] = [
    [-22, 23, -18, 1.3],
    [18, 25, -26, 1.5],
    [0, 22, 24, 1.1],
    [-30, 26, 14, 1.2],
    [32, 24, 8, 1.4],
  ];
  for (const [cx, cy, cz, s] of cloudCoords) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(6 * s, 1.6, 4 * s), cloudMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.4 * s, 1.2, 2.8 * s), cloudMat);
    b2.position.set(0.8, 1.1, 0);
    cg.add(b1, b2);
    cg.position.set(cx, cy, cz);
    cloudsGroup.add(cg);
  }
  scene.add(cloudsGroup);

  // Player Avatar
  const player = buildVoxelPlayer();
  const playerPos = new THREE.Vector3(0, 0, 6.2);
  player.group.position.copy(playerPos);
  let playerYaw = Math.PI;
  player.group.rotation.y = playerYaw;
  scene.add(player.group);

  // Soft contact shadow under player
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(playerPos.x, 0.09, playerPos.z);
  scene.add(contactShadow);

  // Floating directional guide arrow orbiting near player pointing to active mission target
  const guideArrowGroup = new THREE.Group();
  const guideArrowMat = new THREE.MeshStandardMaterial({
    color: 0xff5a00,
    emissive: 0xff5a00,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const guideCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 4), guideArrowMat);
  guideCone.rotation.x = Math.PI / 2;
  guideCone.position.set(0, 0, 1.65);
  guideArrowGroup.add(guideCone);
  guideArrowGroup.visible = false;
  scene.add(guideArrowGroup);

  // Delivery Moto Rider NPC (spawns & drives to player when order dispatched!)
  const moto = buildDeliveryMoto();
  moto.visible = false;
  scene.add(moto);

  // Subtle decorative NPC shopper walking around plaza
  const npc = buildVoxelPlayer();
  npc.torsoMat.color.setHex(0x2563eb);
  npc.hatMat.color.setHex(0xfbbf24);
  npc.group.position.set(-6, 0, 2);
  scene.add(npc.group);

  // Real connected multiplayer players pool (keyed by server-assigned session ID)
  interface RemoteAvatarEntry {
    avatar: ReturnType<typeof buildVoxelPlayer>;
    nameplate: THREE.Sprite;
    labelKey: string;
    targetX: number;
    targetZ: number;
    targetYaw: number;
    carrying: boolean;
    walkPhase: number;
  }
  const remoteAvatars = new Map<string, RemoteAvatarEntry>();

  const disposeRemoteEntry = (entry: RemoteAvatarEntry) => {
    scene.remove(entry.avatar.group);
    entry.avatar.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    const spriteMat = entry.nameplate.material as THREE.SpriteMaterial;
    spriteMat.map?.dispose();
    spriteMat.dispose();
  };

  const setRemotePlayers = (players: RemotePlayerSnapshot[]) => {
    const seen = new Set<string>();
    for (const p of players) {
      seen.add(p.id);
      const nextLabelKey = `${p.name}|${p.level}|${p.role}`;
      let entry = remoteAvatars.get(p.id);
      if (!entry) {
        const avatar = buildVoxelPlayer();
        avatar.group.position.set(p.x, 0, p.z);
        avatar.group.rotation.y = p.yaw;
        const nameplate = createNameplateSprite(p.name, p.level, p.role);
        avatar.group.add(nameplate);
        scene.add(avatar.group);
        entry = {
          avatar,
          nameplate,
          labelKey: nextLabelKey,
          targetX: p.x,
          targetZ: p.z,
          targetYaw: p.yaw,
          carrying: p.carrying,
          walkPhase: 0,
        };
        remoteAvatars.set(p.id, entry);
      } else if (entry.labelKey !== nextLabelKey) {
        entry.avatar.group.remove(entry.nameplate);
        const oldMat = entry.nameplate.material as THREE.SpriteMaterial;
        oldMat.map?.dispose();
        oldMat.dispose();
        entry.nameplate = createNameplateSprite(p.name, p.level, p.role);
        entry.avatar.group.add(entry.nameplate);
        entry.labelKey = nextLabelKey;
      }

      entry.avatar.torsoMat.color.set(p.shirtColor);
      entry.avatar.hatMat.color.set(p.hatColor);
      entry.avatar.packMesh.visible = p.role === 'estafeta';
      entry.avatar.apronMesh.visible = p.role === 'vendedor';
      entry.avatar.carryBox.visible = Boolean(p.carrying);
      entry.targetX = p.x;
      entry.targetZ = p.z;
      entry.targetYaw = p.yaw;
      entry.carrying = Boolean(p.carrying);
    }

    for (const [id, entry] of remoteAvatars.entries()) {
      if (!seen.has(id)) {
        disposeRemoteEntry(entry);
        remoteAvatars.delete(id);
      }
    }
  };

  // Mutable sync state ref
  let state: VoxelWorldSyncState = { ...initialState };
  let activeDelivery: ActiveDeliveryEvent | null = null;
  let lastHandledDeliveryId = '';
  let deliveryProgress = 0;
  let deliveryStart = new THREE.Vector3();

  // Camera orbit parameters
  let orbitYaw = 0;
  let orbitPitch = 0.52;
  let orbitDist = 15.5;
  let isDragging = false;
  let dragMoved = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // Input state
  const keys: Record<string, boolean> = {};
  let virtualMoveX = 0;
  let virtualMoveZ = 0;
  let nearShopId: ShopId | null = null;
  let nearDestinationId: string | null = null;
  let lastTelemetryAt = 0;

  const applySyncVisuals = (next: VoxelWorldSyncState) => {
    state = next;
    player.torsoMat.color.set(next.shirtColor);
    player.hatMat.color.set(next.hatColor);
    player.packMesh.visible = next.role === 'estafeta';
    player.apronMesh.visible = next.role === 'vendedor';
    player.carryBox.visible = Boolean(next.isCarryingPackage);

    if (next.missionTarget) {
      const hex = next.missionTarget.mode === 'dropoff' ? 0x10b981 : 0xff5a00;
      missionBeacon.visible = true;
      missionBeacon.position.set(next.missionTarget.x, 0, next.missionTarget.z);
      missionRingMat.color.setHex(hex);
      missionPinMat.color.setHex(hex);
      missionPinMat.emissive.setHex(hex);
      guideArrowGroup.visible = true;
      guideArrowMat.color.setHex(hex);
      guideArrowMat.emissive.setHex(hex);
    } else {
      missionBeacon.visible = false;
      guideArrowGroup.visible = false;
    }

    // Lighting preset
    if (next.lighting === 'dia') {
      scene.background = new THREE.Color(0x8ecae6);
      scene.fog = new THREE.Fog(0x8ecae6, 46, 118);
      sunLight.color.setHex(0xfff4d6);
      sunLight.intensity = 1.85;
      sunLight.position.set(28, 42, 24);
      hemiLight.color.setHex(0xcbe8ff);
      hemiLight.groundColor.setHex(0x7c8f58);
      hemiLight.intensity = 0.85;
    } else if (next.lighting === 'por-do-sol') {
      scene.background = new THREE.Color(0xf59f6b);
      scene.fog = new THREE.Fog(0xf59f6b, 38, 105);
      sunLight.color.setHex(0xffb76b);
      sunLight.intensity = 1.95;
      sunLight.position.set(-34, 16, 18);
      hemiLight.color.setHex(0xffd6a5);
      hemiLight.groundColor.setHex(0x6b4f4f);
      hemiLight.intensity = 0.72;
    } else {
      scene.background = new THREE.Color(0x132238);
      scene.fog = new THREE.Fog(0x132238, 32, 95);
      sunLight.color.setHex(0x93c5fd);
      sunLight.intensity = 0.85;
      sunLight.position.set(-20, 34, -22);
      hemiLight.color.setHex(0x3b82f6);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.55;
    }

    // Trigger physical voxel delivery moto when new delivery arrives
    if (next.pendingDelivery && next.pendingDelivery.id !== lastHandledDeliveryId) {
      lastHandledDeliveryId = next.pendingDelivery.id;
      activeDelivery = next.pendingDelivery;
      const originShop = SHOPS.find((s) => s.id === next.pendingDelivery!.shopId) ?? SHOPS[0];
      deliveryStart.set(originShop.x, 0, originShop.z + (originShop.z < 0 ? 4.5 : -4.5));
      deliveryProgress = 0;
      moto.position.copy(deliveryStart);
      moto.visible = true;
    }
  };

  applySyncVisuals(initialState);

  const isTyping = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isTyping(e.target)) return;
    keys[e.code] = true;
    if (e.code === 'KeyE' && nearShopId) {
      callbacks.onSelectShop(nearShopId);
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };

  const raycaster = new THREE.Raycaster();
  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    dragMoved = false;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
    orbitYaw -= dx * 0.0065;
    orbitPitch = THREE.MathUtils.clamp(orbitPitch + dy * 0.0045, 0.25, 1.08);
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (isDragging && !dragMoved) {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const shopId = hits[0].object.userData.shopId as ShopId | undefined;
        const destinationId = hits[0].object.userData.destinationId as string | undefined;
        if (shopId) callbacks.onSelectShop(shopId);
        else if (destinationId) callbacks.onSelectDestination?.(destinationId);
      }
    }
    isDragging = false;
  };

  const onWheel = (e: WheelEvent) => {
    orbitDist = THREE.MathUtils.clamp(orbitDist + e.deltaY * 0.012, 9, 27);
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  let contextLost = false;
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const canMoveTo = (nx: number, nz: number): boolean => {
    if (Math.abs(nx) > 36 || Math.abs(nz) > 36) return false;
    const pad = 0.7;
    for (const box of collisions) {
      if (
        nx > box.minX - pad &&
        nx < box.maxX + pad &&
        nz > box.minZ - pad &&
        nz < box.maxZ + pad
      ) {
        return false;
      }
    }
    return true;
  };

  const clock = new THREE.Clock();
  let walkTime = 0;
  let elapsedTotal = 0;
  let frameId = 0;
  let disposed = false;

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function' || typeof gl.getSyncParameter !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  };

  const tick = () => {
    if (disposed) return;
    if (contextLost) {
      frameId = requestAnimationFrame(tick);
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    elapsedTotal += dt;

    // Input movement relative to camera orbit yaw
    let inputX = virtualMoveX;
    let inputZ = virtualMoveZ;
    if (keys['KeyW'] || keys['ArrowUp']) inputZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) inputZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;

    const moving = Math.hypot(inputX, inputZ) > 0.05;
    if (moving) {
      const len = Math.hypot(inputX, inputZ);
      inputX /= len;
      inputZ /= len;

      const sin = Math.sin(orbitYaw);
      const cos = Math.cos(orbitYaw);
      _moveDir.set(inputX * cos + inputZ * sin, 0, -inputX * sin + inputZ * cos);

      const speed = 8.4 * ROLE_META[state.role].speedMult;
      const nextX = playerPos.x + _moveDir.x * speed * dt;
      const nextZ = playerPos.z + _moveDir.z * speed * dt;

      if (canMoveTo(nextX, playerPos.z)) playerPos.x = nextX;
      if (canMoveTo(playerPos.x, nextZ)) playerPos.z = nextZ;

      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerYaw += diff * Math.min(1, dt * 12);

      walkTime += dt * 10 * ROLE_META[state.role].speedMult;
      const swing = Math.sin(walkTime) * 0.55;
      player.leftLeg.rotation.x = swing;
      player.rightLeg.rotation.x = -swing;
      player.leftArm.rotation.x = state.isCarryingPackage ? -0.95 : -swing * 0.85;
      player.rightArm.rotation.x = state.isCarryingPackage ? -0.95 : swing * 0.85;
      player.group.position.y = Math.abs(Math.sin(walkTime * 2)) * 0.1;
    } else {
      player.leftLeg.rotation.x *= 0.8;
      player.rightLeg.rotation.x *= 0.8;
      if (state.isCarryingPackage) {
        player.leftArm.rotation.x = -0.95;
        player.rightArm.rotation.x = -0.95;
      } else {
        player.leftArm.rotation.x *= 0.8;
        player.rightArm.rotation.x *= 0.8;
      }
      player.group.position.y *= 0.8;
    }

    player.group.position.x = playerPos.x;
    player.group.position.z = playerPos.z;
    player.group.rotation.y = playerYaw;
    contactShadow.position.set(playerPos.x, 0.09, playerPos.z);

    // Check closest shop proximity
    let closest: ShopId | null = null;
    let closestDist = Infinity;
    for (const shop of SHOPS) {
      const d = Math.hypot(playerPos.x - shop.x, playerPos.z - shop.z);
      if (d < shop.interactRadius && d < closestDist) {
        closest = shop.id;
        closestDist = d;
      }
    }
    if (closest !== nearShopId) {
      nearShopId = closest;
      callbacks.onNearShopChange(closest);
    }

    // Check closest residential drop-off proximity
    let closestDest: string | null = null;
    let closestDestDist = Infinity;
    for (const dest of DELIVERY_DESTINATIONS) {
      const d = Math.hypot(playerPos.x - dest.x, playerPos.z - dest.z);
      if (d < dest.interactRadius && d < closestDestDist) {
        closestDest = dest.id;
        closestDestDist = d;
      }
      const pm = destPadMats.get(dest.id);
      if (pm) {
        pm.opacity =
          state.missionTarget?.mode === 'dropoff' &&
          Math.abs(state.missionTarget.x - dest.x) < 1 &&
          Math.abs(state.missionTarget.z - dest.z) < 1
            ? 0.55 + Math.sin(elapsedTotal * 5) * 0.28
            : 0.28;
      }
    }
    if (closestDest !== nearDestinationId) {
      nearDestinationId = closestDest;
      callbacks.onNearDestinationChange?.(closestDest);
    }

    // Animate mission waypoint beacon & directional arrow
    if (state.missionTarget && missionBeacon.visible) {
      const pulse = 1 + Math.sin(elapsedTotal * 4) * 0.12;
      missionRing.scale.set(pulse, pulse, 1);
      missionPin.rotation.y += dt * 2.4;
      missionPin.position.y = 7.2 + Math.sin(elapsedTotal * 3.2) * 0.45;

      const dx = state.missionTarget.x - playerPos.x;
      const dz = state.missionTarget.z - playerPos.z;
      guideArrowGroup.position.set(playerPos.x, 2.95, playerPos.z);
      if (Math.hypot(dx, dz) > 1.2) {
        guideArrowGroup.rotation.y = Math.atan2(dx, dz);
        guideArrowGroup.visible = true;
      } else {
        guideArrowGroup.visible = false;
      }
    }

    // Emit throttled world telemetry (~9 Hz) for minimap & future multiplayer sync
    if (callbacks.onTelemetry && elapsedTotal - lastTelemetryAt >= 0.11) {
      lastTelemetryAt = elapsedTotal;
      callbacks.onTelemetry({
        playerX: playerPos.x,
        playerZ: playerPos.z,
        playerYaw,
        motoVisible: moto.visible,
        motoX: moto.position.x,
        motoZ: moto.position.z,
        nearDestinationId,
      });
    }

    // Animate top algorithm shop beacon
    const topShopDef = SHOPS.find((s) => s.id === state.topShopId) ?? SHOPS[0];
    beaconGroup.position.x = THREE.MathUtils.damp(beaconGroup.position.x, topShopDef.x, 4, dt);
    beaconGroup.position.z = THREE.MathUtils.damp(beaconGroup.position.z, topShopDef.z, 4, dt);
    beaconDiamond.rotation.y += dt * 1.8;
    beaconDiamond.position.y = 9.4 + Math.sin(elapsedTotal * 2.5) * 0.4;

    // Fountain crystal rotation
    crystal.rotation.y += dt * 1.2;
    crystal.rotation.x = Math.sin(elapsedTotal * 1.5) * 0.25;
    crystal.position.y = 3.6 + Math.sin(elapsedTotal * 2.2) * 0.2;

    // Ambient NPC walking around plaza square
    const npcAngle = elapsedTotal * 0.28;
    const npcX = Math.cos(npcAngle) * 7.8;
    const npcZ = Math.sin(npcAngle) * 7.2;
    npc.group.position.set(npcX, Math.abs(Math.sin(elapsedTotal * 6)) * 0.05, npcZ);
    npc.group.rotation.y = Math.atan2(-Math.sin(npcAngle), Math.cos(npcAngle));
    npc.leftLeg.rotation.x = Math.sin(elapsedTotal * 6) * 0.4;
    npc.rightLeg.rotation.x = -Math.sin(elapsedTotal * 6) * 0.4;

    // Smoothly interpolate real multiplayer remote players
    for (const entry of remoteAvatars.values()) {
      const prevX = entry.avatar.group.position.x;
      const prevZ = entry.avatar.group.position.z;
      const nx = THREE.MathUtils.damp(prevX, entry.targetX, 9.5, dt);
      const nz = THREE.MathUtils.damp(prevZ, entry.targetZ, 9.5, dt);
      entry.avatar.group.position.x = nx;
      entry.avatar.group.position.z = nz;

      let yawDiff = entry.targetYaw - entry.avatar.group.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      entry.avatar.group.rotation.y += yawDiff * Math.min(1, dt * 10);

      const moveDist = Math.hypot(nx - prevX, nz - prevZ);
      if (moveDist > 0.015) {
        entry.walkPhase += dt * 11;
        const sw = Math.sin(entry.walkPhase) * 0.52;
        entry.avatar.leftLeg.rotation.x = sw;
        entry.avatar.rightLeg.rotation.x = -sw;
        entry.avatar.leftArm.rotation.x = entry.carrying ? -0.95 : -sw * 0.8;
        entry.avatar.rightArm.rotation.x = entry.carrying ? -0.95 : sw * 0.8;
        entry.avatar.group.position.y = Math.abs(Math.sin(entry.walkPhase * 2)) * 0.08;
      } else {
        entry.avatar.leftLeg.rotation.x *= 0.82;
        entry.avatar.rightLeg.rotation.x *= 0.82;
        if (entry.carrying) {
          entry.avatar.leftArm.rotation.x = -0.95;
          entry.avatar.rightArm.rotation.x = -0.95;
        } else {
          entry.avatar.leftArm.rotation.x *= 0.82;
          entry.avatar.rightArm.rotation.x *= 0.82;
        }
        entry.avatar.group.position.y *= 0.82;
      }
    }

    // Clouds drift
    cloudsGroup.position.x = Math.sin(elapsedTotal * 0.03) * 14;

    // Delivery Moto driving to player!
    if (activeDelivery && moto.visible) {
      deliveryProgress += dt * 0.34;
      const t = Math.min(1, deliveryProgress);
      const ease = 1 - Math.pow(1 - t, 2);
      const mx = THREE.MathUtils.lerp(deliveryStart.x, playerPos.x + 1.8, ease);
      const mz = THREE.MathUtils.lerp(deliveryStart.z, playerPos.z + 1.2, ease);
      const dirX = playerPos.x + 1.8 - moto.position.x;
      const dirZ = playerPos.z + 1.2 - moto.position.z;
      moto.position.set(mx, 0, mz);
      if (Math.hypot(dirX, dirZ) > 0.05) {
        moto.rotation.y = Math.atan2(dirX, dirZ);
      }
      if (t >= 1) {
        const finished = activeDelivery;
        activeDelivery = null;
        window.setTimeout(() => {
          moto.visible = false;
        }, 2600);
        callbacks.onDeliveryArrived(finished);
      }
    }

    // Smooth camera follow
    const camOffsetX = Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
    const camOffsetY = Math.sin(orbitPitch) * orbitDist;
    const camOffsetZ = Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;

    _targetCamPos.set(playerPos.x + camOffsetX, Math.max(2.5, camOffsetY), playerPos.z + camOffsetZ);
    _targetLookAt.set(playerPos.x, 1.8, playerPos.z - 0.6);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6.5, dt);
    camera.lookAt(_targetLookAt);

    renderer.render(scene, camera);

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  // Pre-warm shaders on GPU without risking a fatal boot error on constrained devices
  if (!isSoftwareGl) {
    try {
      renderer.compile(scene, camera);
    } catch {
      // ignore optional pre-warm failure
    }
  }

  // Initial snap camera so first frame looks awesome immediately
  camera.position.set(playerPos.x, Math.sin(orbitPitch) * orbitDist, playerPos.z + Math.cos(orbitPitch) * orbitDist);
  camera.lookAt(playerPos.x, 1.8, playerPos.z - 0.6);
  tick();

  return {
    syncState: applySyncVisuals,
    setRemotePlayers,
    teleportToShop: (shopId: ShopId) => {
      const shop = SHOPS.find((s) => s.id === shopId);
      if (!shop) return;
      playerPos.set(shop.x, 0, shop.z < 0 ? shop.z + 5.1 : shop.z - 5.1);
      playerYaw = shop.z < 0 ? Math.PI : 0;
    },
    teleportToDestination: (destinationId: string) => {
      const dest = DELIVERY_DESTINATIONS.find((d) => d.id === destinationId);
      if (!dest) return;
      const angle = Math.atan2(-dest.x, -dest.z);
      playerPos.set(dest.x + Math.sin(angle) * 4.4, 0, dest.z + Math.cos(angle) * 4.4);
      playerYaw = angle + Math.PI;
    },
    triggerVirtualMove: (dx: number, dz: number) => {
      virtualMoveX = dx;
      virtualMoveZ = dz;
    },
    triggerInteractNearest: () => {
      if (nearShopId) callbacks.onSelectShop(nearShopId);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      textures.dispose();
      envTex?.dispose();
      for (const entry of remoteAvatars.values()) {
        disposeRemoteEntry(entry);
      }
      remoteAvatars.clear();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
