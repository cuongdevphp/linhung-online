/* Giao diện quầy lưu niệm: lưới sản phẩm (lọc theo nhóm, tìm, sắp xếp), bảng chi tiết khi bấm vào một món, nút đặt mua chuyển sang Shopee.
 * Danh mục đọc từ /shop/products.json (xem README, mục "Quầy lưu niệm"). Thêm ?shopdemo=1 vào địa chỉ để xem bằng dữ liệu mẫu.
 * Mọi chữ lấy từ file đều được thoát HTML; ảnh chỉ nhận https hoặc đường dẫn /shop/…; link đặt mua chỉ nhận trang shopee.vn. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SRC = new URLSearchParams(location.search).has('shopdemo') ? '/shop/demo.json' : '/shop/products.json';
const SHOP_FALLBACK = 'https://shopee.vn/nhungstore_official';
const ICONS = [['vòng', '📿'], ['tràng', '📿'], ['nhang', '🪔'], ['trầm', '🪔'], ['đèn', '🏮'], ['tượng', '🗿'], ['túi', '🧧'], ['quà', '🎁'], ['trà', '🍵'], ['sách', '📖'], ['kinh', '📖'], ['áo', '👘'], ['trang trí', '🪷']];

const imgOk = u => typeof u === 'string' && (/^https:\/\/[^\s"'<>]+$/i.test(u) || /^\/shop\/[\w./-]+$/.test(u));
const shopeeOk = u => { try { const h = new URL(u).hostname; return new URL(u).protocol === 'https:' && (h === 'shopee.vn' || h.endsWith('.shopee.vn')); } catch { return false; } };
const money = n => Number(n).toLocaleString('vi-VN') + '₫';
const priceText = p => money(p.price) + (p.priceMax ? ' – ' + money(p.priceMax) : '');
/* ảnh Shopee có bản thu nhỏ khi thêm hậu tố _tn: dùng cho lưới và hàng ảnh nhỏ để đỡ tốn dung lượng trên điện thoại */
const small = u => /^https:\/\/cf\.shopee\.vn\/file\/[\w-]+$/.test(u) ? u + '_tn' : u;
const compact = n => n >= 1000 ? (n / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'k' : String(n);
const iconFor = p => (ICONS.find(([k]) => (p.category + ' ' + p.name).toLowerCase().includes(k)) || [0, '🪷'])[1];

let data = null, loading = null, cat = '', query = '', sort = '';

function normalize(j) {
  const shop = { name: String(j?.shop?.name || 'Quầy lưu niệm').slice(0, 60), url: shopeeOk(j?.shop?.url) ? j.shop.url : SHOP_FALLBACK };
  const products = (Array.isArray(j?.products) ? j.products : []).map((p, i) => ({
    id: String(p.id ?? i),
    order: i,
    name: String(p.name || '').slice(0, 200),
    category: String(p.category || 'Khác').slice(0, 40),
    price: Math.max(0, Number(p.price) || 0),
    priceMax: Number(p.priceMax) > Number(p.price) ? Number(p.priceMax) : 0,
    priceBefore: Number(p.priceBefore) > Number(p.price) ? Number(p.priceBefore) : 0,
    options: (Array.isArray(p.options) ? p.options : []).map(o => String(o).slice(0, 40)).filter(Boolean).slice(0, 30),
    sold: Math.max(0, Number(p.sold) || 0),
    rating: Math.min(5, Math.max(0, Number(p.rating) || 0)),
    isNew: !!p.isNew,
    images: (Array.isArray(p.images) ? p.images : []).filter(imgOk).slice(0, 9),
    description: String(p.description || '').slice(0, 5000),
    url: shopeeOk(p.url) ? p.url : shop.url
  })).filter(p => p.name);
  return { shop, products };
}
function load() {
  if (data) return Promise.resolve(data);
  return loading ||= fetch(SRC, { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => (data = normalize(j)))
    .catch(e => { loading = null; throw e; });
}

const thumb = (p, cls = '') => p.images[0]
  ? `<img class="${cls}" src="${esc(small(p.images[0]))}" alt="${esc(p.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
  : `<div class="sh-ph ${cls}"><span>${iconFor(p)}</span></div>`;
const off = p => p.priceBefore ? Math.round((1 - p.price / p.priceBefore) * 100) : 0;
const stars = r => r ? `<span class="sh-star">★ ${r.toFixed(1)}</span>` : '';

function renderCats() {
  const cats = [...new Set(data.products.map(p => p.category))];
  $('#shopCats').hidden = cats.length < 2;
  $('#shopCats').innerHTML = ['', ...cats].map(c => `<button type="button" class="${c === cat ? 'on' : ''}" data-cat="${esc(c)}">${c ? esc(c) : 'Tất cả'}</button>`).join('');
}
function list() {
  const q = query.trim().toLowerCase();
  let ps = data.products.filter(p => (!cat || p.category === cat) && (!q || (p.name + ' ' + p.category).toLowerCase().includes(q)));
  if (sort === 'asc') ps = ps.slice().sort((a, b) => a.price - b.price);
  else if (sort === 'desc') ps = ps.slice().sort((a, b) => b.price - a.price);
  else if (sort === 'sold') ps = ps.slice().sort((a, b) => b.sold - a.sold);
  else if (sort === 'new') ps = ps.slice().sort((a, b) => (b.isNew - a.isNew) || a.order - b.order);
  return ps;
}
function renderGrid() {
  const ps = list(), empty = $('#shopEmpty');
  $('#shopGrid').innerHTML = ps.map(p => `
    <button type="button" class="sh-card" data-id="${esc(p.id)}">
      <div class="sh-img">${thumb(p)}${off(p) ? `<b class="sh-off">-${off(p)}%</b>` : ''}${p.isNew ? '<b class="sh-new">Mới</b>' : ''}</div>
      <div class="sh-info">
        <h3>${esc(p.name)}</h3>
        <div class="sh-price"><b>${priceText(p)}</b>${p.priceBefore ? `<s>${money(p.priceBefore)}</s>` : ''}</div>
        <div class="sh-meta">${stars(p.rating)}${p.sold ? `<span>Đã bán ${compact(p.sold)}</span>` : ''}</div>
      </div>
    </button>`).join('');
  empty.hidden = ps.length > 0;
  if (!ps.length) empty.innerHTML = data.products.length
    ? '<p>Không tìm thấy sản phẩm phù hợp.</p>'
    : `<div class="sh-lotus">🪷</div><h3>Quầy đang bày hàng</h3><p>Sản phẩm sẽ sớm có mặt tại đây. Trong lúc chờ, mời bạn ghé gian hàng trên Shopee.</p><a class="sh-buy" href="${esc(data.shop.url)}" target="_blank" rel="noopener noreferrer">🛍️ Xem gian hàng trên Shopee</a>`;
}

function openDetail(id) {
  const p = data.products.find(x => x.id === id); if (!p) return;
  const d = $('#shopDetail');
  const imgs = p.images.length ? p.images : [null];
  d.innerHTML = `
    <button type="button" class="sh-back" data-back>← Quay lại</button>
    <div class="sh-d">
      <div class="sh-gal">
        <div class="sh-main">${p.images.length ? `<img id="shopMainImg" src="${esc(p.images[0])}" alt="${esc(p.name)}" decoding="async" referrerpolicy="no-referrer">` : thumb(p)}${off(p) ? `<b class="sh-off">-${off(p)}%</b>` : ''}</div>
        ${imgs.length > 1 ? `<div class="sh-thumbs">${p.images.map((u, i) => `<button type="button" class="${i ? '' : 'on'}" data-img="${esc(u)}"><img src="${esc(small(u))}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}
      </div>
      <div class="sh-txt">
        <span class="sh-cat">${esc(p.category)}</span>
        <h2>${esc(p.name)}</h2>
        <div class="sh-meta big">${stars(p.rating)}${p.sold ? `<span>Đã bán ${compact(p.sold)}</span>` : ''}</div>
        <div class="sh-price big"><b>${priceText(p)}</b>${p.priceBefore ? `<s>${money(p.priceBefore)}</s><em>Giảm ${off(p)}%</em>` : ''}</div>
        ${p.options.length ? `<div class="sh-opts"><span>Phân loại</span>${p.options.map(o => `<i>${esc(o)}</i>`).join('')}</div>` : ''}
        ${p.description ? `<div class="sh-desc">${esc(p.description)}</div>` : ''}
        <div class="sh-acts">
          <a class="sh-buy" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">🛒 Đặt mua trên Shopee</a>
          <a class="sh-ghost" href="${esc(data.shop.url)}" target="_blank" rel="noopener noreferrer">Xem gian hàng</a>
        </div>
        <p class="sh-note">Đơn hàng, thanh toán và vận chuyển do Shopee xử lý. Giá có thể thay đổi, xem giá chính xác trên Shopee.</p>
      </div>
    </div>`;
  d.hidden = false; d.scrollTop = 0;
}
const closeDetail = () => { $('#shopDetail').hidden = true; };

export const shopUI = {
  isOpen: () => !$('#shop').hidden,
  open() {
    $('#shop').hidden = false;
    closeDetail();
    $('#shopGrid').innerHTML = '<div class="sh-loading">Đang bày hàng…</div>';
    load().then(() => {
      $('#shopName').textContent = data.shop.name;
      $('#shopAll').href = data.shop.url;
      renderCats(); renderGrid();
    }).catch(() => {
      $('#shopGrid').innerHTML = '';
      const e = $('#shopEmpty'); e.hidden = false;
      e.innerHTML = `<p>Chưa tải được danh mục sản phẩm, bạn thử lại sau nhé.</p><a class="sh-buy" href="${SHOP_FALLBACK}" target="_blank" rel="noopener noreferrer">🛍️ Xem gian hàng trên Shopee</a>`;
    });
  },
  close() { $('#shop').hidden = true; closeDetail(); document.activeElement?.blur?.(); },
  /* Esc: đóng bảng chi tiết trước, rồi mới đóng quầy */
  back() { if (!$('#shopDetail').hidden) closeDetail(); else this.close(); }
};

$('#shopClose').addEventListener('click', () => shopUI.close());
$('#shop').addEventListener('pointerdown', e => { if (e.target === $('#shop')) shopUI.close(); });
$('#shopCats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; renderCats(); renderGrid(); });
$('#shopSearch').addEventListener('input', e => { query = e.target.value; if (data) renderGrid(); });
$('#shopSort').addEventListener('change', e => { sort = e.target.value; if (data) renderGrid(); });
$('#shopGrid').addEventListener('click', e => { const c = e.target.closest('.sh-card'); if (c) openDetail(c.dataset.id); });
$('#shopDetail').addEventListener('click', e => {
  if (e.target.closest('[data-back]')) return closeDetail();
  const t = e.target.closest('[data-img]');
  if (t) { $('#shopMainImg').src = t.dataset.img; document.querySelectorAll('.sh-thumbs button').forEach(b => b.classList.toggle('on', b === t)); }
});
/* ảnh hỏng (link ảnh hết hạn…) thì thay bằng ô màu có biểu tượng */
document.addEventListener('error', e => {
  const im = e.target;
  if (im.tagName !== 'IMG' || !im.closest('#shop')) return;
  const ph = document.createElement('div'); ph.className = 'sh-ph ' + im.className; ph.innerHTML = '<span>🪷</span>';
  im.replaceWith(ph);
}, true);
