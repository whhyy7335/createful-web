import * as THREE from 'three';
import { ISLANDS, islandIds, type IslandId } from '../../data/islands';
import { VoxelBuilder, createVoxelMaterials } from '../voxel-builder';
import { buildHub } from './hub-island';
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

export function buildIslands(scene: THREE.Scene, glow: THREE.Texture) {
  const materials = createVoxelMaterials();
  const models: THREE.Group[] = [];
  const beams: THREE.MeshBasicMaterial[] = [];
  const paths: {
    id: IslandId;
    material: THREE.MeshBasicMaterial;
    spark: THREE.Sprite;
    curve: THREE.QuadraticBezierCurve3;
  }[] = [];
  const rocks = new VoxelBuilder();
  for (const id of islandIds) {
    const island = ISLANDS[id];
    const v = new VoxelBuilder();
    builders[id](v, island);
    const model = v.compile(materials);
    model.name = id;
    model.position.fromArray(island.origin);
    model.children.forEach((m) => (m.userData.island = id));
    models.push(model);
    scene.add(model);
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
    if (id === 'hub') continue;

    const direction = model.position.clone().setY(0).normalize();
    const from = direction.clone().multiplyScalar(35).setY(0.2);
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
  scene.add(rocks.compile(materials));
  return {
    models,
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
