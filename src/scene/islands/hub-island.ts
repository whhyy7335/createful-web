import type { Island } from '../../data/islands';
import { buildCourtyard, buildParkour } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { foundation } from './terrain';
import { buildDome } from './hub-sky';
import { buildStump } from './hub-stump';
import { buildGuildHall, buildPavilion } from './hub-hall';

// 俯视布局以靶心为原点。+x 向右，+z 朝向凉亭，四个入口都朝内。
export function buildHub(v: VoxelBuilder, island: Island) {
  foundation(v, island);
  buildCourtyard(v);
  buildGuildHall(v);
  buildStump(v);
  buildPavilion(v);
  buildParkour(v);
  buildDome(v);
}
