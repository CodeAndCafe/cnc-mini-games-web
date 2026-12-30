import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLudoMatch, rollLudoDice } from '@/lib/minigame/ludo/engine';
import {
  getTrackQuadrantColor,
  LUDO_HOME_GRID_COORDS,
  LUDO_PADDOCK_BOUNDS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  LUDO_COLOR_ORDER,
  LUDO_ENTRY_TRACK,
  LUDO_START_TRACK,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

import {
  buildLudoBrassFrameMesh,
  buildLudoCrownMesh,
  buildLudoDieMesh,
  buildLudoEffectQuadMesh,
  buildLudoHorseKnightMesh,
  buildLudoParticleMesh,
  buildLudoPlinthMesh,
  buildLudoStairStepMesh,
  buildLudoSurfaceQuad,
} from '@/components/minigame/ludo/board3d/ludo3dMeshes';
import {
  computeHorseFacingYaw3D,
  getHomeStairTopY,
  getHorseWorldBase,
  gridToWorldXZ,
  LUDO_BOARD_HALF_WORLD,
  pickLudoBoard3D,
  worldXZToGrid,
} from '@/components/minigame/ludo/board3d/ludo3dTypes';
import {
  computeHorseFacingX,
  projectLudoGrid,
  unprojectLudoPoint,
} from '@/components/minigame/ludo/ludoBoardGeometry25d';
import { hitTestLudoBoard } from '@/components/minigame/ludo/LudoBoardRenderer';

describe('Ludo Canonical CCW Geometry, 2.5D Homography & WebGL2 3D Meshes', () => {
  it('verifies exact 15x15 canonical Vietnamese CCW orientation (Blue TL, Yellow BL, Green BR, Red TR)', () => {
    assert.deepEqual(LUDO_COLOR_ORDER, ['red', 'blue', 'yellow', 'green']);
    assert.deepEqual(LUDO_PADDOCK_BOUNDS.blue, { col: 0, row: 0, size: 6 });
    assert.deepEqual(LUDO_PADDOCK_BOUNDS.yellow, { col: 0, row: 9, size: 6 });
    assert.deepEqual(LUDO_PADDOCK_BOUNDS.green, { col: 9, row: 9, size: 6 });
    assert.deepEqual(LUDO_PADDOCK_BOUNDS.red, { col: 9, row: 0, size: 6 });

    assert.deepEqual(LUDO_START_TRACK, {
      red: 0,
      blue: 14,
      yellow: 28,
      green: 42,
    });
    assert.deepEqual(LUDO_ENTRY_TRACK, {
      red: 55,
      blue: 13,
      yellow: 27,
      green: 41,
    });

    // Exact spawn cells match canonical CCW reference board
    assert.deepEqual(LUDO_TRACK_GRID_COORDS[0], { col: 14, row: 6 });
    assert.deepEqual(LUDO_TRACK_GRID_COORDS[14], { col: 6, row: 0 });
    assert.deepEqual(LUDO_TRACK_GRID_COORDS[28], { col: 0, row: 8 });
    assert.deepEqual(LUDO_TRACK_GRID_COORDS[42], { col: 8, row: 14 });

    // Quadrant pip coloring: 14 per color (Red: 55 & 0..12, Blue: 13..26, Yellow: 27..40, Green: 41..54)
    const counts = { red: 0, blue: 0, yellow: 0, green: 0 };
    for (let i = 0; i < LUDO_TRACK_LENGTH; i += 1) {
      counts[getTrackQuadrantColor(i)] += 1;
    }
    assert.deepEqual(counts, { red: 14, blue: 14, yellow: 14, green: 14 });
    assert.equal(getTrackQuadrantColor(55), 'red');
    assert.equal(getTrackQuadrantColor(0), 'red');
    assert.equal(getTrackQuadrantColor(13), 'blue');
    assert.equal(getTrackQuadrantColor(27), 'yellow');
    assert.equal(getTrackQuadrantColor(41), 'green');

    // Home ladders 1..6 march straight toward center (7, 7)
    assert.deepEqual(LUDO_HOME_GRID_COORDS.red[0], { col: 13, row: 7 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.red[5], { col: 8, row: 7 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.blue[0], { col: 7, row: 1 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.blue[5], { col: 7, row: 6 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.yellow[0], { col: 1, row: 7 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.yellow[5], { col: 6, row: 7 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.green[0], { col: 7, row: 13 });
    assert.deepEqual(LUDO_HOME_GRID_COORDS.green[5], { col: 7, row: 8 });
  });

  it('maintains exact analytic round-trip projection in both 2D and 2.5D modes and accurate 2.5D hit-testing', () => {
    const samplePoints: ReadonlyArray<[number, number]> = [
      [0.5, 0.5],
      [7.5, 7.5],
      [14.5, 6.5],
      [6.5, 0.5],
      [0.5, 8.5],
      [8.5, 14.5],
      [12.2, 3.4],
    ];

    for (const mode of ['2d', '2.5d'] as const) {
      for (const [gx, gy] of samplePoints) {
        const proj = projectLudoGrid(gx, gy, 640, 640, mode);
        const inv = unprojectLudoPoint(proj.x, proj.y, 640, 640, mode);
        assert.ok(
          Math.abs(inv.gx - gx) < 1e-6 && Math.abs(inv.gy - gy) < 1e-6,
          `${mode} round-trip mismatch at (${gx}, ${gy})`,
        );
      }
    }

    // 2.5D far row has smaller scale than near row (true perspective foreshortening)
    const farPt = projectLudoGrid(7.5, 1.0, 640, 640, '2.5d');
    const nearPt = projectLudoGrid(7.5, 14.0, 640, 640, '2.5d');
    assert.ok(farPt.scale < nearPt.scale);

    // 2.5D center dice tray hit test works cleanly
    const state = createLudoMatch({
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      playerCount: 4,
      difficulty: 'medium',
      playerName: 'Tester',
      isGuest: true,
      seed: 77,
    });
    const center25 = projectLudoGrid(7.5, 7.5, 640, 640, '2.5d');
    const hit = hitTestLudoBoard(
      center25.x,
      center25.y,
      640,
      640,
      state,
      'p1',
      '2.5d',
    );
    assert.equal(hit?.kind, 'dice_tray');
  });

  it('builds valid Uint16 procedural WebGL2 meshes (including multi-part sculpted 3D Horse Knight) and accurate 3D ray-picking', () => {
    const meshes = [
      ['plinth', buildLudoPlinthMesh()],
      ['brass', buildLudoBrassFrameMesh()],
      ['surface', buildLudoSurfaceQuad()],
      ['stair', buildLudoStairStepMesh()],
      ['knight', buildLudoHorseKnightMesh()],
      ['crown', buildLudoCrownMesh()],
      ['die', buildLudoDieMesh()],
      ['fxQuad', buildLudoEffectQuadMesh()],
      ['particle', buildLudoParticleMesh()],
    ] as const;

    for (const [name, m] of meshes) {
      const vertCount = m.positions.length / 3;
      assert.ok(vertCount > 0 && vertCount < 65535, `${name} vertCount out of Uint16 bounds`);
      assert.equal(m.normals.length, m.positions.length, `${name} normals mismatch`);
      assert.equal(m.colors.length, m.positions.length, `${name} colors mismatch`);
      assert.equal(m.uvs.length, vertCount * 2, `${name} uvs mismatch`);
      assert.ok(m.indices.length > 0 && m.indices.length % 3 === 0, `${name} indices non-triangular`);
      for (let i = 0; i < m.indices.length; i += 1) {
        assert.ok(m.indices[i] < vertCount, `${name} index out of range`);
      }
    }

    // Knight mesh must encode lacquer (0), obsidian eyes (0.5), and antique gold collar/crest (1.0)
    const knight = buildLudoHorseKnightMesh();
    let hasLacquer = false;
    let hasEye = false;
    let hasGold = false;
    for (let i = 0; i < knight.uvs.length; i += 2) {
      const tag = knight.uvs[i];
      if (tag < 0.2) hasLacquer = true;
      else if (tag > 0.35 && tag < 0.65) hasEye = true;
      else if (tag > 0.8) hasGold = true;
    }
    assert.ok(hasLacquer && hasEye && hasGold, '3D Knight must include lacquer, obsidian eyes, and gold collar');

    // World coordinate mapping round-trip & ascending 3D stairs
    const [wx, wz] = gridToWorldXZ(14.5, 6.5);
    assert.ok(Math.abs(wx) <= LUDO_BOARD_HALF_WORLD && Math.abs(wz) <= LUDO_BOARD_HALF_WORLD);
    const back = worldXZToGrid(wx, wz);
    assert.ok(Math.abs(back.gx - 14.5) < 1e-6 && Math.abs(back.gy - 6.5) < 1e-6);
    assert.ok(getHomeStairTopY(6) > getHomeStairTopY(1) && getHomeStairTopY(1) > 0);

    // 3D ray-picking hits center dice tray on waiting_roll and sculpted horse on waiting_move
    const state = createLudoMatch({
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Tester',
      isGuest: true,
      seed: 88,
    });
    const rollPick = pickLudoBoard3D(
      { origin: [0, 14, 0], dir: [0, -1, 0] },
      state,
      'p1',
    );
    assert.equal(rollPick?.kind, 'dice_tray');

    rollLudoDice(state, 'p1', [1, 6]);
    const h0 = state.players[0].horses[0];
    const base = getHorseWorldBase(h0);
    const horsePick = pickLudoBoard3D(
      { origin: [base[0], 10, base[2]], dir: [0, -1, 0] },
      state,
      'p1',
    );
    assert.equal(horsePick?.kind, 'horse');
    assert.equal(horsePick?.horseIndex, 0);

    // Facing helpers return finite angles/signs
    assert.ok(Number.isFinite(computeHorseFacingYaw3D(h0)));
    assert.ok(computeHorseFacingX(h0) === 1 || computeHorseFacingX(h0) === -1);
  });
});
