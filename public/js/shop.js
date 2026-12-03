import * as THREE from 'three';
import { SHOP } from '/shared/layout.js';
import { mesh, box, cyl, sph, textPlate, mat, rng } from './util.js';
import { M } from './materials.js';
import { roof, column } from './parts.js';
import { blockBox, blockCircle } from './collision.js';

/* QUẦY LƯU NIỆM ở sân dưới, sát chân đại bậc thang phía tây (xem SHOP trong shared/layout.js): nhà mái cong ba gian, mặt quầy quay về nam.
 * Trên quầy và kệ sau bày tràng hạt, hộp nhang, đèn hoa sen, quạt giấy, túi thơm, tượng nhỏ; hai đèn lồng, biển hiệu.
 * Toạ độ cục bộ: gốc ở tâm quầy trên mặt sân (cao độ SHOP.y), +z là phía khách đứng. Danh mục hàng thật mở bằng nút "Xem quầy lưu niệm" (main.js). */
export function buildShop(parent, W) {
  const R = rng(9090);
  const g = new THREE.Group(); g.position.set(SHOP.x, SHOP.y, SHOP.z); parent.add(g);
  const bb = (x1, x2, z1, z2) => blockBox(SHOP.x + x1, SHOP.x + x2, SHOP.z + z1, SHOP.z + z2);
  const W2 = 5.2, D2 = 2.6;                                         // nửa bề ngang, nửa chiều sâu nền

  /* ---------- nền, cột, mái ---------- */
  box(W2 * 2 + 0.6, 0.3, D2 * 2 + 0.6, M.STONE, 0, 0.15, 0, g);
  box(W2 * 2, 0.04, D2 * 2, M.BRICK, 0, 0.32, 0, g, false);
  for (const x of [-W2 + 0.3, -1.75, 1.75, W2 - 0.3]) for (const z of [-D2 + 0.3, D2 - 0.3]) {
    column(g, x, 0.3, z, 3.4, 0.2);
    blockCircle(SHOP.x + x, SHOP.z + z, 0.3);
  }
  box(W2 * 2, 0.3, 0.3, M.RED2, 0, 3.6, D2 - 0.3, g);                // xà trước
  box(W2 * 2, 3.3, 0.22, M.WALL, 0, 1.95, -D2 + 0.15, g);              // vách sau
  bb(-W2, W2, -D2, -D2 + 0.4);
  roof(g, { w: W2 * 2 + 2.4, d: D2 * 2 + 2.4, h: 1.9, y: 3.75, s: 0.6, ridge: W2 * 2 - 1.6 });
  textPlate('QUẦY LƯU NIỆM', 3.6, 0.66, 0, 3.15, D2 - 0.12, g, 0, { size: 0.46 });
  textPlate('PHÁP BẢO · QUÀ LÀNH', 2.6, 0.48, 0, 2.5, -D2 + 0.28, g, 0, { size: 0.4 });

  /* ---------- quầy gỗ phía trước (khách đứng ngoài, người bán đứng trong) ---------- */
  const CZ = 0.9;
  box(W2 * 2 - 1.2, 0.95, 0.6, M.WOOD, 0, 0.3 + 0.475, CZ, g);
  box(W2 * 2 - 1.0, 0.07, 0.78, mat('counterTop', 0x8a5a2b, { roughness: 0.5 }), 0, 1.28, CZ, g);
  box(W2 * 2 - 1.3, 0.5, 0.04, M.RED2, 0, 0.75, CZ + 0.31, g, false);  // ván trang trí mặt quầy
  bb(-W2 + 0.5, W2 - 0.5, CZ - 0.4, CZ + 0.4);
  for (const sx of [-1, 1]) bb(sx > 0 ? W2 - 0.5 : -W2, sx > 0 ? W2 : -W2 + 0.5, -D2, CZ);   // hai đầu quầy kín

  /* ---------- hàng bày trên mặt quầy ---------- */
  const top = 1.32;
  const BEAD = [0x6b3b1f, 0x8a5a2b, 0xd9b26a, 0x3c2a22, 0xb5452a].map((c, i) => mat('bead' + i, c, { roughness: 0.35 }));
  const tray = (x, z, w, d) => box(w, 0.04, d, mat('tray', 0xc9a85a, { roughness: 0.6 }), x, top + 0.02, z, g, false);
  // tràng hạt nằm vòng tròn trên khay
  tray(-3.4, CZ, 1.1, 0.55);
  for (let k = 0; k < 3; k++) {
    const t = mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 22), BEAD[k], -3.75 + k * 0.36, top + 0.06, CZ, g, false); t.rotation.x = Math.PI / 2;
  }
  // hộp nhang trầm
  for (let k = 0; k < 4; k++) box(0.16, 0.34, 0.1, mat('incBox' + (k % 2), k % 2 ? 0xa83a24 : 0xd9a227, { roughness: 0.6 }), -1.9 + k * 0.22, top + 0.17, CZ - 0.05, g, false);
  // đèn hoa sen
  const lotusM = mat('shopLotus', 0xf3a6bd, { emissive: 0x7a2038, emissiveIntensity: 0.4 });
  for (const x of [-0.5, 0.15]) {
    const f = new THREE.Group(); f.position.set(x, top, CZ); g.add(f);
    for (let k = 0; k < 8; k++) { const p = sph(0.08, lotusM, Math.cos(k * 0.785) * 0.07, 0.07, Math.sin(k * 0.785) * 0.07, f, false, 8, 6); p.scale.set(0.6, 1.4, 0.45); p.rotation.set(Math.sin(k * 0.785) * 0.5, 0, -Math.cos(k * 0.785) * 0.5); }
    cyl(0.03, 0.03, 0.06, mat('candle', 0xffe0a0, { emissive: 0xffa040, emissiveIntensity: 1.5 }), 0, 0.1, 0, f, 8, false);
  }
  // quạt giấy xoè
  const fanM = mat('shopFan', 0xe6c57a, { side: THREE.DoubleSide, roughness: 0.8 });
  for (const [x, c] of [[1.1, fanM], [1.65, mat('shopFanR', 0xc0392b, { side: THREE.DoubleSide, roughness: 0.8 })]]) {
    const fan = mesh(new THREE.CircleGeometry(0.28, 14, 0, Math.PI), c, x, top + 0.02, CZ - 0.12, g, false); fan.rotation.x = -0.25;
  }
  // túi thơm và vòng tay
  for (let k = 0; k < 5; k++) sph(0.07, mat('sachet' + (k % 3), [0xd8321c, 0x2f8f6a, 0xd9a227][k % 3], { roughness: 0.7 }), 2.4 + k * 0.2, top + 0.07, CZ + (k % 2 ? 0.1 : -0.1), g, false, 8, 6);
  tray(3.6, CZ, 0.9, 0.5);
  for (let k = 0; k < 4; k++) { const t = mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 16), BEAD[(k + 2) % 5], 3.3 + k * 0.2, top + 0.05, CZ, g, false); t.rotation.x = Math.PI / 2; }

  /* ---------- kệ ba tầng ở vách sau: tượng nhỏ, bình gốm, hộp quà ---------- */
  const SZ = -D2 + 0.55;
  for (let k = 0; k < 3; k++) box(W2 * 2 - 1.4, 0.05, 0.5, M.WOOD, 0, 0.9 + k * 0.6, SZ, g, false);
  for (const sx of [-1, 1]) box(0.06, 1.9, 0.5, M.WOOD, sx * (W2 - 0.7), 1.25, SZ, g, false);
  const gold = M.GOLD, jar = mat('shopJar', 0x2f5f8a, { roughness: 0.35 }), cream = mat('shopCream', 0xf1e3c4, { roughness: 0.4 });
  for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) {
    const x = -W2 + 1.2 + i * 1.0 + (R() - 0.5) * 0.15, y = 0.93 + k * 0.6, kind = (i + k) % 4;
    if (kind === 0) { const b = new THREE.Group(); b.position.set(x, y, SZ); g.add(b); cyl(0.07, 0.09, 0.06, gold, 0, 0.03, 0, b, 10, false); sph(0.07, gold, 0, 0.13, 0, b, false, 10, 8); sph(0.045, gold, 0, 0.24, 0, b, false, 8, 6); }     // tượng Phật nhỏ
    else if (kind === 1) { cyl(0.06, 0.1, 0.26, k % 2 ? jar : cream, x, y + 0.13, SZ, g, 12, false); }                                                                             // bình gốm
    else if (kind === 2) { box(0.24, 0.16, 0.2, mat('gift' + (i % 3), [0xb5452a, 0xd9a227, 0x6b2a5a][i % 3], { roughness: 0.6 }), x, y + 0.08, SZ, g, false); }                    // hộp quà
    else { box(0.06, 0.3, 0.22, mat('book' + (i % 2), i % 2 ? 0x7a2a1a : 0x2a4a6a), x - 0.05, y + 0.15, SZ, g, false); box(0.06, 0.28, 0.22, mat('book2', 0xc9a85a), x + 0.03, y + 0.14, SZ, g, false); }   // kinh sách
  }

  /* ---------- đèn lồng, chậu cây hai bên, ánh đèn ấm ---------- */
  for (const sx of [-1, 1]) W.lanternAt(g, sx * (W2 - 0.3), 3.15, D2 - 0.3, 0.8);
  const pot = mat('shopPot', 0x8a4a2a, { roughness: 0.8 }), leaf = mat('shopLeaf', 0x3f7a35, { flatShading: true });
  for (const sx of [-1, 1]) {
    const x = sx * (W2 + 0.9), z = D2 - 0.2;
    cyl(0.38, 0.3, 0.6, pot, x, 0.3, z, g, 12);
    for (let k = 0; k < 3; k++) { const b = mesh(new THREE.IcosahedronGeometry(0.42, 1), leaf, x + (R() - 0.5) * 0.3, 0.9 + k * 0.28, z + (R() - 0.5) * 0.3, g); b.scale.y = 0.8; }
    blockCircle(SHOP.x + x, SHOP.z + z, 0.5);
  }
  W.light(g, 0, 3.0, 0.4, 0xffd9a0, 12, 1.7, 5, 1.2);
  return g;
}
