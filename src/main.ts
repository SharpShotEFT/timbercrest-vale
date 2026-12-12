/**
 * Entry point: boots straight into the playable valley, with no title screen.
 */

import { TimbercrestGame } from './world/game';

const host = document.querySelector<HTMLDivElement>('#app');
if (!host) throw new Error('Missing #app canvas host');

const game = new TimbercrestGame(host);
game.start();
