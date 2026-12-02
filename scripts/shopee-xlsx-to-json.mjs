/* Chuyển 3 file Excel "Cập nhật hàng loạt" tải từ Kênh Người Bán Shopee thành public/shop/products.json cho quầy lưu niệm.
 *
 *   node scripts/shopee-xlsx-to-json.mjs [thư mục chứa file] [--all]
 *
 * Thư mục mặc định: shopee-export/ (đã gitignore, không nằm trong public/ nên không bị phục vụ ra ngoài).
 * Cần 3 file: mass_update_basic_info_*.xlsx (tên, mô tả), mass_update_media_info_*.xlsx (ngành hàng, ảnh),
 * mass_update_sales_info_*.xlsx (giá, tồn kho theo phân loại). Có nhiều bản thì lấy bản mới nhất theo tên.
 * Mặc định bỏ các món đã hết hàng ở mọi phân loại; thêm --all để giữ lại.
 * Không cần thư viện ngoài: tự đọc zip (zlib) và XML của xlsx. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SHOP_ID = '102459819';
const SHOP = { name: 'Nhung Store', url: 'https://shopee.vn/nhungstore_official' };
const OUT = 'public/shop/products.json';
const FIRST_DATA_ROW = 6; // các dòng trên là mã cột, dòng ẩn, tiêu đề tiếng Việt và hướng dẫn

/* Ngành hàng Shopee (cột "Ngành hàng", dạng "100342 - Women Bags/Wallets/Long Wallets") → nhóm hiển thị ở quầy */
const CATEGORY = [
  [/Wallets\/Long Wallets/, 'Ví dài'],
  [/Wallets\/Bifold & Trifold/, 'Ví ngắn'],
  [/Coin Holders & Purses/, 'Ví mini'],
  [/Card Holders/, 'Ví đựng thẻ'],
  [/Gift Boxes/, 'Hộp quà'],
  [/Bags\//, 'Túi xách']
];

/* ---------- đọc xlsx ---------- */
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('không phải file zip/xlsx');
  const files = {};
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = buf.readUInt16LE(eocd + 10); n > 0; n--) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('mục lục zip hỏng');
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(start, start + size);
    files[name] = method === 0 ? raw : zlib.inflateRawSync(raw);
    p += 46 + nlen + xlen + clen;
  }
  return files;
}
const unxml = s => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e) => {
  const k = e.toLowerCase();
  return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[k] ?? String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
});
const texts = xml => [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(m => unxml(m[1])).join('');
const col = ref => [.../^[A-Z]+/.exec(ref)[0]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

function readSheet(file) {
  const files = unzip(fs.readFileSync(file));
  const shared = [...(files['xl/sharedStrings.xml']?.toString('utf8') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const sheet = Object.keys(files).filter(f => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort()[0];
  const rows = [];
  for (const r of files[sheet].toString('utf8').matchAll(/<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row = [];
    for (const c of (r[1] || '').matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /r="([A-Z]+\d+)"/.exec(c[1])?.[1], type = /t="([^"]+)"/.exec(c[1])?.[1], inner = c[2] || '';
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      if (ref) row[col(ref)] = type === 'inlineStr' ? texts(inner) : v == null ? null : type === 's' ? shared[+v] : unxml(v);
    }
    rows.push(row);
  }
  /* dòng đầu là mã cột (et_title_product_id…), dùng làm khóa để không phụ thuộc thứ tự cột */
  const keys = rows[0] || [];
  return rows.slice(FIRST_DATA_ROW).filter(r => r[0]).map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? null])));
}

/* ---------- ghép dữ liệu ---------- */
const args = process.argv.slice(2);
const keepAll = args.includes('--all');
const dir = args.find(a => !a.startsWith('--')) || 'shopee-export';
const pick = kind => {
  const f = fs.readdirSync(dir).filter(n => n.startsWith(`mass_update_${kind}_`) && n.endsWith('.xlsx')).sort().pop();
  if (!f) throw new Error(`thiếu file mass_update_${kind}_*.xlsx trong ${dir}`);
  return path.join(dir, f);
};
const files = { basic: pick('basic_info'), media: pick('media_info'), sales: pick('sales_info') };
const basic = readSheet(files.basic), media = readSheet(files.media), sales = readSheet(files.sales);

const mediaById = new Map(media.map(r => [r.et_title_product_id, r]));
const variantsById = new Map();
for (const r of sales) {
  const list = variantsById.get(r.et_title_product_id) || [];
  list.push({ name: r.et_title_variation_name || '', price: Number(r.et_title_variation_price) || 0, stock: Number(r.et_title_variation_stock) || 0 });
  variantsById.set(r.et_title_product_id, list);
}
const categoryOf = raw => (CATEGORY.find(([re]) => re.test(raw || '')) || [0, 'Khác'])[1];
const imagesOf = m => {
  if (!m) return [];
  const urls = [m.ps_item_cover_image, ...Array.from({ length: 8 }, (_, i) => m[`ps_item_image.${i + 1}`])];
  return [...new Set(urls.filter(u => typeof u === 'string' && /^https:\/\//.test(u)))];
};
const tidy = s => String(s || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

let soldOut = 0;
const products = [];
for (const b of basic) {
  const id = String(b.et_title_product_id);
  const vs = variantsById.get(id) || [];
  const inStock = vs.filter(v => v.stock > 0);
  if (!keepAll && !inStock.length) { soldOut++; continue; }
  const priced = (inStock.length ? inStock : vs).map(v => v.price).filter(p => p > 0);
  if (!priced.length) continue;
  const m = mediaById.get(id);
  const price = Math.min(...priced), priceMax = Math.max(...priced);
  products.push({
    id,
    name: tidy(b.et_title_product_name),
    category: categoryOf(m?.et_title_product_category),
    price,
    ...(priceMax > price ? { priceMax } : {}),
    images: imagesOf(m),
    options: (inStock.length ? inStock : vs).map(v => v.name).filter(Boolean),
    description: tidy(b.et_title_product_description),
    url: `https://shopee.vn/product/${SHOP_ID}/${id}`
  });
}

fs.writeFileSync(OUT, JSON.stringify({ shop: SHOP, products }, null, 1) + '\n');
const byCat = products.reduce((a, p) => (a[p.category] = (a[p.category] || 0) + 1, a), {});
console.log(`Đọc: ${path.basename(files.basic)}, ${path.basename(files.media)}, ${path.basename(files.sales)}`);
console.log(`Ghi ${OUT}: ${products.length} sản phẩm` + (keepAll ? '' : `, bỏ ${soldOut} món hết hàng (thêm --all để giữ)`));
console.log('Theo nhóm:', byCat);
