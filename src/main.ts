(window as any).__gameStarted = 'module';
import * as Phaser from 'phaser';
import { installDiagnostics, step } from './diag';
installDiagnostics();
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Travel } from './scenes/Travel';
import { Camp } from './scenes/Camp';
import { Walk } from './scenes/Walk';

const params = new URLSearchParams(location.search);
step('starting the game engine');
new Phaser.Game({
  // ?canvas forces the 2D renderer, a fallback for devices with WebGL trouble

  type: params.has('canvas') ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#141820',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Boot, Title, Travel, Camp, Walk],
});
