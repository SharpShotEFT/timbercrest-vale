/**
 * Runtime-painted signs. Text is drawn into a canvas once and used as a
 * CanvasTexture, so the project ships no font or image assets.
 */

import * as THREE from 'three';
import { PALETTE } from './constants';
import { flat, solid } from './materials';

export interface TextTextureOptions {
  width?: number;
  height?: number;
  background?: string;
  color?: string;
  font?: string;
  border?: string;
  padding?: number;
}

/** Draws centred lines of text into a canvas texture. */
export function textTexture(lines: readonly string[], options: TextTextureOptions = {}): THREE.CanvasTexture {
  const width = options.width ?? 512;
  const height = options.height ?? 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  ctx.fillStyle = options.background ?? PALETTE.cream;
  ctx.fillRect(0, 0, width, height);
  if (options.border) {
    ctx.strokeStyle = options.border;
    ctx.lineWidth = Math.max(6, height * 0.06);
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, width - ctx.lineWidth, height - ctx.lineWidth);
  }
  const size = Math.floor((height - (options.padding ?? 24) * 2) / Math.max(1, lines.length));
  ctx.fillStyle = options.color ?? PALETTE.ink;
  ctx.font = `800 ${size}px ${options.font ?? '"Nunito", "Trebuchet MS", system-ui, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * size * 1.05);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export interface SignOptions {
  width?: number;
  height?: number;
  boardHeight?: number;
  postHeight?: number;
  background?: string;
  color?: string;
  border?: string;
}

/** A hanging wooden sign on two posts. */
export function buildSign(lines: readonly string[], options: SignOptions = {}): THREE.Group {
  const group = new THREE.Group();
  const width = options.width ?? 3.4;
  const boardHeight = options.boardHeight ?? 1.05;
  const postHeight = options.postHeight ?? 2.2;
  const texture = textTexture(lines, {
    width: 640,
    height: Math.round((640 * boardHeight) / width),
    background: options.background,
    color: options.color,
    border: options.border ?? PALETTE.woodDark,
    font: '"Nunito", "Trebuchet MS", system-ui, sans-serif',
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(width, boardHeight, 0.12),
    [flat(PALETTE.woodDark), flat(PALETTE.woodDark), flat(PALETTE.woodDark), flat(PALETTE.woodDark), new THREE.MeshLambertMaterial({ map: texture }), flat(PALETTE.woodDark)],
  );
  board.position.y = postHeight;
  board.castShadow = true;
  group.add(board);
  for (const side of [-1, 1]) {
    const post = solid(new THREE.BoxGeometry(0.14, postHeight, 0.14), flat(PALETTE.woodDark));
    post.position.set((side * width) / 2.4, postHeight / 2, 0);
    group.add(post);
  }
  return group;
}

/** A round clock face texture for the market clock tower. */
export function clockTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  for (let hour = 0; hour < 12; hour += 1) {
    const angle = (hour / 12) * Math.PI * 2;
    const x = size / 2 + Math.cos(angle) * size * 0.36;
    const y = size / 2 + Math.sin(angle) * size * 0.36;
    ctx.beginPath();
    ctx.arc(x, y, hour % 3 === 0 ? 7 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(size / 2, size / 2);
  ctx.lineTo(size / 2, size * 0.28);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(size / 2, size / 2);
  ctx.lineTo(size * 0.68, size * 0.58);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
