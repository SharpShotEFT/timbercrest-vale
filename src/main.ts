/**
 * Part 1 boot: a minimal placeholder three.js scene. Later parts replace the
 * content with the full Timbercrest Vale world while keeping this entry point.
 */

import * as THREE from 'three';

const host = document.querySelector<HTMLDivElement>('#app');
if (!host) throw new Error('Missing #app canvas host');

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cde9dc');
scene.fog = new THREE.Fog('#cde9dc', 45, 120);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(14, 11, 16);
camera.lookAt(0, 1.5, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight('#fff3d6', '#6d8f62', 1.6);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#ffe6b0', 2.4);
sun.position.set(18, 26, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(34, 40),
  new THREE.MeshLambertMaterial({ color: '#86b96a', flatShading: true }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const trunkMaterial = new THREE.MeshLambertMaterial({ color: '#8a5a35', flatShading: true });
const leafMaterial = new THREE.MeshLambertMaterial({ color: '#3f7d4a', flatShading: true });
const trees: THREE.Group[] = [];

for (let i = 0; i < 9; i += 1) {
  const angle = (i / 9) * Math.PI * 2;
  const radius = 9 + (i % 3) * 3;
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 5), trunkMaterial);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3, 6), leafMaterial);
  leaves.position.y = 3;
  leaves.castShadow = true;
  tree.add(trunk, leaves);
  tree.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  tree.scale.setScalar(0.8 + (i % 3) * 0.2);
  trees.push(tree);
  scene.add(tree);
}

const rock = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.1, 0),
  new THREE.MeshLambertMaterial({ color: '#9aa3a8', flatShading: true }),
);
rock.position.set(4, 0.7, -5);
rock.castShadow = true;
scene.add(rock);

const fire = new THREE.PointLight('#ffb066', 6, 10);
fire.position.set(-3, 1.2, 3);
scene.add(fire);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate(): void {
  const elapsed = clock.getElapsedTime();
  for (const [index, tree] of trees.entries()) {
    tree.rotation.z = Math.sin(elapsed * 1.1 + index) * 0.03;
  }
  fire.intensity = 5 + Math.sin(elapsed * 7) * 1.2;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
