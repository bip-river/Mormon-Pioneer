(window as any).__gameStarted = 'module';
import * as Phaser from 'phaser';
import { installDiagnostics, step } from './diag';
installDiagnostics();
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Camp } from './scenes/Camp';
import { Walk } from './scenes/Walk';
import { Burial } from './scenes/Burial';
import { Finale } from './scenes/Finale';
import { Drive } from './scenes/Drive';

import { G } from './state';
const params = new URLSearchParams(location.search);
if (params.has('speed')) (window as any).__G = G; // for automated playthroughs
step('starting the game engine');
new Phaser.Game({
  // ?canvas forces the 2D renderer, a fallback for devices with WebGL trouble

  type: params.has('canvas') ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#141820',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // One texture per draw batch. With several, some rotated sprites were drawn clipped (seen in the
  // ice crossing). The extra draw calls cost little at this sprite count. ?mt=N overrides for testing.
  render: { maxTextures: params.has('mt') ? Number(params.get('mt')) : 1 },
  scene: [Boot, Title, Walk, Camp, Burial, Finale, Drive],
});
