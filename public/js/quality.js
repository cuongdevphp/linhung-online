/* Mức đồ hoạ theo thiết bị.
 *   low : điện thoại / máy tính bảng (màn cảm ứng) hoặc ?q=low. Không bloom, không khử răng cưa, bóng đổ nhỏ và cập nhật cách khung,
 *         người ở xa ẩn bớt, cây rừng không đổ bóng.
 *   high: máy tính hoặc ?q=high.
 * Độ phân giải luôn tự điều chỉnh theo FPS đo được (xem AdaptiveResolution), giữ trong khoảng [minDpr, maxDpr]. */
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;
const forced = params.get('q');
export const TIER = forced === 'low' || forced === 'high' ? forced : (touch ? 'low' : 'high');

export const Q = TIER === 'low' ? {
  antialias: false,
  bloom: false,
  minDpr: 0.75, maxDpr: Math.min(devicePixelRatio || 1, 1.25),
  shadowSize: 1024, shadowRange: 42,        // nửa cạnh vùng bóng đổ quanh người chơi (m)
  shadowEvery: 2,                           // vẽ lại bản đồ bóng mỗi N khung hình
  shadowSoft: false,                        // PCF thường thay cho PCF mềm (ít lần lấy mẫu hơn)
  forestShadow: false,
  humanDist: 45,                            // người xa hơn thì ẩn hẳn (không vẽ, không tính hoạt cảnh)
  humanShadowDist: 16,                      // chỉ người gần mới đổ bóng
  labelDist: 26,                            // nhãn tên chỉ hiện với người gần
  previewDpr: 1.5
} : {
  antialias: true,
  bloom: true,
  minDpr: 0.85, maxDpr: Math.min(devicePixelRatio || 1, 1.75),
  shadowSize: 2048, shadowRange: 72,
  shadowEvery: 1,
  shadowSoft: true,
  forestShadow: true,
  humanDist: 110,
  humanShadowDist: 40,
  labelDist: 60,
  previewDpr: 2
};

/* Tự hạ / nâng độ phân giải để giữ FPS quanh mục tiêu. Đo trung bình mỗi 1,5 s, bỏ qua lúc tab bị ẩn hoặc khung hình bị treo lâu. */
export class AdaptiveResolution {
  constructor(renderer, onChange, { target = 50, low = 38 } = {}) {
    this.r = renderer; this.onChange = onChange; this.target = target; this.low = low;
    this.dpr = Q.maxDpr; this.acc = 0; this.n = 0; this.cool = 3;      // chờ 3 s đầu cho cảnh dựng xong
  }
  tick(rawDt) {
    if (rawDt > 1) return;                           // khung bị treo (đổi tab, tải tài nguyên): không tính
    this.acc += rawDt; this.n++;
    if (this.acc < 1.5) return;
    const fps = this.n / this.acc; this.acc = 0; this.n = 0;
    this.fps = fps;
    if (this.cool > 0) { this.cool -= 1.5; return; }
    let d = this.dpr;
    if (fps < this.low) d = Math.max(Q.minDpr, d * 0.85);
    else if (fps > this.target + 8) d = Math.min(Q.maxDpr, d * 1.08);
    else return;
    if (Math.abs(d - this.dpr) < 0.02) return;
    this.dpr = d;
    this.onChange(d);
  }
}
