import * as THREE from 'three';
import { ISLANDS, islandIds, type IslandId } from '../../data/islands';
import { VoxelBuilder, createVoxelMaterials } from '../voxel-builder';
import { buildHub } from './hub-island';
import { buildSkyCourse } from './hub-sky';
import { buildSurvival } from './survival2-island';
import { buildMinigames } from './minigames-island';
import { buildOneBlock } from './oneblock-island';
import { buildVillager } from './villager-island';

const builders = {
  hub: buildHub,
  oneblock: buildOneBlock,
  survival2: buildSurvival,
  minigames: buildMinigames,
  villager: buildVillager,
};

// 两层方柱从广场靶心穿过玻璃穹顶。顶端逐渐消隐，避免在天空中留下硬切口。
function buildHubBeacon(scene: THREE.Scene, glow: THREE.Texture) {
  const group = new THREE.Group();
  const height = ISLANDS.hub.height + 20;
  const column = (width: number, color: number) => {
    const box = new THREE.BoxGeometry(width, height, width, 1, 8, 1);
    const pos = box.getAttribute('position');
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + height / 2;
      colors.push(1, 1, 1, 1 - THREE.MathUtils.smoothstep(y, height - 16, height));
    }
    box.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      toneMapped: false,
    });
    const beam = new THREE.Mesh(box, material);
    beam.position.y = height / 2 + 0.5;
    group.add(beam);
    return material;
  };
  const core = column(0.31, 0xe1fffa);
  const aura = column(0.88, 0x43ffe2);
  const flare = new THREE.SpriteMaterial({
    map: glow,
    color: 0x69fff1,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  for (const y of [1, ISLANDS.hub.height]) {
    const spark = new THREE.Sprite(flare);
    spark.scale.setScalar(y === 1 ? 6 : 8);
    spark.position.y = y;
    group.add(spark);
  }
  scene.add(group);
  return (alpha: number, time: number) => {
    group.visible = alpha > 0.01;
    group.rotation.y = time * 0.34;
    core.opacity = alpha * 0.96;
    aura.opacity = alpha * (0.27 + 0.035 * Math.sin(time * 2));
    flare.opacity = alpha * 0.62;
  };
}

export function buildIslands(scene: THREE.Scene, glow: THREE.Texture) {
  const materials = createVoxelMaterials();
  const models: THREE.Group[] = [];
  const beams: THREE.MeshBasicMaterial[] = [];
  const snowCaps: THREE.Mesh[] = [];
  const course = new VoxelBuilder();
  buildSkyCourse(course);
  const courseMaterial = materials.block.clone();
  const courseSnow = materials.snowCap.clone();
  courseMaterial.transparent = courseSnow.transparent = true;
  let courseMeshes: THREE.Object3D[] = [];
  let winterEnabled = false;
  function syncCourse() {
    const alpha = courseMaterial.opacity;
    for (const mesh of courseMeshes) {
      const isSnow = mesh.name === 'snowCap';
      mesh.visible = (!isSnow || winterEnabled) && alpha > (isSnow || mesh.name === 'block' ? 0.01 : 0.5);
    }
  }
  const hubBeacon = buildHubBeacon(scene, glow);
  const paths: {
    id: IslandId;
    material: THREE.MeshBasicMaterial;
    spark: THREE.Sprite;
    curve: THREE.QuadraticBezierCurve3;
  }[] = [];
  const rocks = new VoxelBuilder();
  for (const id of islandIds) {
    const island = ISLANDS[id];
    const v = new VoxelBuilder(id === 'hub' ? { grass: 0xc4d3bd, water: 0x98bfff } : undefined);
    builders[id](v, island);
    const snowCapsForIsland = VoxelBuilder.snowSurface(id === 'hub' ? [v, course] : [v]);
    const model = v.compile(materials, { snowCaps: snowCapsForIsland });
    for (const child of model.children) {
      if (child.name === 'snowCap' && child instanceof THREE.Mesh) snowCaps.push(child);
    }
    if (id === 'hub') {
      courseMeshes = course.compile(
        { ...materials, block: courseMaterial, snowCap: courseSnow },
        { snowCaps: snowCapsForIsland }
      ).children.slice();
      for (const mesh of courseMeshes) {
        mesh.userData.course = true;
        mesh.castShadow = false;
        model.add(mesh);
      }
    }
    model.name = id;
    model.position.fromArray(island.origin);
    model.children.forEach((m) => (m.userData.island = id));
    models.push(model);
    scene.add(model);
    if (id === 'hub') continue;
    const color = new THREE.Color(island.color);
    const beamHeight = island.height + 12;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      toneMapped: false,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.44, beamHeight, 0.44), mat);
    beam.position.copy(model.position);
    beam.position.y += beamHeight * 0.5 + 1;
    scene.add(beam);
    beams.push(mat);
    const tip = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    tip.position.copy(model.position);
    tip.position.y += island.height + 1;
    tip.scale.setScalar(10);
    scene.add(tip);

    const direction = model.position.clone().setY(0).normalize();
    const from = direction.clone().multiplyScalar(ISLANDS.hub.radius).setY(0.2);
    const to = model.position
      .clone()
      .addScaledVector(direction, -island.radius)
      .add(new THREE.Vector3(0, 0.4, 0));
    const bend = from
      .clone()
      .lerp(to, 0.5)
      .add(new THREE.Vector3(direction.z * 8, 9, -direction.x * 8));
    const curve = new THREE.QuadraticBezierCurve3(from, bend, to);
    const dashes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.85, 0.45, 0.85),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        toneMapped: false,
      }),
      33
    );
    const dot = new THREE.Object3D();
    for (let j = 0; j < 33; j++) {
      curve.getPoint(j / 32, dot.position);
      dot.updateMatrix();
      dashes.setMatrixAt(j, dot.matrix);
      if (j % 4 === 0) {
        const { x, y, z } = dot.position;
        rocks.set(x, y - 1.5, z, 0x969aab, 'stoneBrick', 2.5, 0.8, 2.5);
        rocks.set(x, y - 2.5, z, 0x626779, 'deepslate', 1.5, 1, 1.5);
      }
    }
    const spark = tip.clone();
    spark.scale.setScalar(5);
    paths.push({ id, curve, spark, material: dashes.material });
    scene.add(dashes, spark);
  }
  const rockGroup = rocks.compile(materials, { snowCaps: VoxelBuilder.snowSurface([rocks], 0.8) });
  for (const child of rockGroup.children) {
    if (child.name === 'snowCap' && child instanceof THREE.Mesh) snowCaps.push(child);
  }
  scene.add(rockGroup);
  return {
    models,
    hubBeacon,
    showCourse(alpha: number) {
      courseMaterial.opacity = courseSnow.opacity = alpha;
      syncCourse();
    },
    setWinter(winter: boolean) {
      winterEnabled = winter;
      syncCourse();
      materials.setWinter(winter);
      const nextMap = winter ? materials.atlases.winter : materials.atlases.default;
      if (courseMaterial.map !== nextMap) {
        courseMaterial.map = nextMap;
        courseMaterial.needsUpdate = true;
      }
      for (const m of snowCaps) m.visible = winter;
    },
    materials,
    beams,
    update(active: IslandId | null, time: number, dt: number, reduce: boolean) {
      for (const { id, curve, spark, material } of paths) {
        const alpha = active === id ? 0.99 : 0.36;
        material.opacity = reduce ? alpha : THREE.MathUtils.damp(material.opacity, alpha, 8, dt);
        spark.visible = !reduce && active === id;
        if (spark.visible) curve.getPoint((time * 0.58) % 1, spark.position);
      }
    },
  };
}
