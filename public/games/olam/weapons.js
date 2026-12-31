/* דגמי נשק: מובנים כברירת מחדל, ומוחלפים אוטומטית בקובץ GLB אם הונח בנתיב שבמניפסט (olam/models/rifle.glb, pistol.glb) */
import * as THREE from 'three';
import { tryGLB } from './skin.js';

const metal = new THREE.MeshStandardMaterial({ color: 0x24272d, metalness: .85, roughness: .32 }), dark = new THREE.MeshStandardMaterial({ color: 0x121316, metalness: .6, roughness: .45 }), poly = new THREE.MeshStandardMaterial({ color: 0x2b2a27, roughness: .75 });
const B = (w, h, d, m, x, y, z, g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
const Cy = (r, l, m, x, y, z, g) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12).rotateX(Math.PI / 2), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
/* ציר הנשק: הקנה כלפי +Z, הידית כלפי מטה, מקור הציר בנקודת האחיזה */
export function pistol() { const g = new THREE.Group();
  B(.034, .036, .19, metal, 0, .045, .055, g); B(.03, .02, .17, dark, 0, .02, .06, g); B(.032, .1, .045, poly, 0, -.02, -.01, g).rotation.x = -.22; Cy(.008, .02, dark, 0, .045, .155, g);
  B(.006, .01, .008, metal, 0, .068, .14, g); B(.022, .01, .008, metal, 0, .068, -.025, g); const tg = new THREE.Mesh(new THREE.TorusGeometry(.017, .004, 6, 12, Math.PI), metal); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, .012, .04); g.add(tg);
  g.userData.muzzle = new THREE.Vector3(0, .045, .17); return g }
export function rifle() { const g = new THREE.Group();
  B(.05, .07, .36, metal, 0, .04, .08, g); B(.045, .05, .22, poly, 0, .035, .33, g); Cy(.011, .32, dark, 0, .05, .58, g); Cy(.017, .06, dark, 0, .05, .76, g);
  B(.035, .12, .05, poly, 0, -.04, .0, g).rotation.x = -.3; B(.04, .13, .06, metal, 0, -.03, .12, g).rotation.x = .15;   // ידית ומחסנית
  B(.045, .08, .26, poly, 0, .02, -.22, g); B(.05, .12, .05, poly, 0, -.01, -.35, g);   // קת
  B(.03, .03, .2, dark, 0, .095, .08, g); Cy(.016, .12, dark, 0, .12, .07, g);   // מסילה וכוונת
  g.userData.muzzle = new THREE.Vector3(0, .05, .8); return g }
export async function weaponModel(kind) {
  const gl = await tryGLB(kind); if (!gl) return kind === 'rifle' ? rifle() : pistol();
  const o = gl.scene.clone(true); const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), L = Math.max(size.x, size.y, size.z), want = kind === 'rifle' ? .85 : .2;
  o.scale.setScalar(want / L); const g = new THREE.Group(); g.add(o); o.traverse(m => { if (m.isMesh) m.castShadow = true }); g.userData.muzzle = new THREE.Vector3(0, .03, want * .55); return g;
}
