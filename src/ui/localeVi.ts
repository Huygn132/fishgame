import type {
  FishingPhase,
  LocationId,
  TideState,
  WeatherType,
} from '@/core/GameEvents';
import type { FishRarity, RetrieveTechniqueId } from './types';

export function formatJpy(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return `${safe.toLocaleString('vi-VN')} ¥`;
}

export function formatClockHours(hours: number): string {
  const wrapped = ((hours % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.floor((wrapped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDayPeriodLabelVi(hours: number): string {
  const h = ((hours % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'Bình minh';
  if (h >= 8 && h < 17) return 'Ban ngày';
  if (h >= 17 && h < 19.5) return 'Hoàng hôn';
  return 'Ban đêm';
}

export function formatLocationVi(locationId: LocationId): string {
  switch (locationId) {
    case 'blue_harbor':
      return 'Cảng Xanh (Blue Harbor)';
    case 'silver_river':
      return 'Sông Bạc (Silver River)';
    case 'emerald_island':
      return 'Đảo Ngọc (Emerald Island)';
  }
}

export function formatWeatherVi(weather: WeatherType): string {
  switch (weather) {
    case 'sunny':
      return '☀ Nắng đẹp';
    case 'cloudy':
      return '☁ Nhiều mây';
    case 'rain':
      return '🌧 Mưa rào';
    case 'fog':
      return '🌫 Sương mù';
  }
}

export function formatTideVi(tide: TideState): string {
  switch (tide) {
    case 'rising':
      return '↗ Triều lên';
    case 'high':
      return '⬆ Triều đỉnh';
    case 'falling':
      return '↘ Triều xuống';
    case 'low':
      return '⬇ Triều kiệt';
  }
}

export function formatWindCompassVi(deg: number): string {
  const dirs = ['Bắc', 'ĐB', 'Đông', 'ĐN', 'Nam', 'TN', 'Tây', 'TB'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx] ?? 'Bắc';
}

export function formatTechniqueVi(technique: RetrieveTechniqueId): string {
  switch (technique) {
    case 'sink':
      return 'Thả chìm tự do';
    case 'steady':
      return 'Kéo đều tay';
    case 'slow':
      return 'Kéo chậm dò đáy';
    case 'fast':
      return 'Kéo nhanh phản xạ';
    case 'stop_and_go':
      return 'Dừng & Kéo (Stop & Go)';
    case 'jigging':
      return 'Nhấp cần (Jigging)';
    case 'twitching':
      return 'Giật nhẹ (Twitching)';
    case 'rod_lift':
      return 'Nâng cao đầu cần';
  }
}

export function formatRarityVi(rarity: FishRarity): string {
  switch (rarity) {
    case 'common':
      return 'Phổ thông';
    case 'uncommon':
      return 'Ít gặp';
    case 'rare':
      return 'Hiếm';
    case 'epic':
      return 'Cực hiếm';
    case 'legendary':
      return 'Huyền thoại';
  }
}

export function formatFishingPhaseVi(phase: FishingPhase): string {
  switch (phase) {
    case 'Idle':
      return 'Sẵn sàng câu — Giữ Chuột trái / Space để lấy đà quăng cần';
    case 'Preparing':
      return 'Đang nạp lực quăng cần — Thả nút đúng vùng vàng!';
    case 'Casting':
      return 'Mồi đang bay ra vùng nước...';
    case 'LureInWater':
      return 'Mồi đang chìm — Nhấn giữ Chuột trái để thu dây hoặc đợi cá tới';
    case 'Retrieving':
      return 'Đang thu dây — Điều chỉnh tốc độ hoặc nhấp cần [Chuột phải]';
    case 'FishInterested':
      return 'Có cá đang lại gần ngửi mồi! Giữ nhịp ổn định...';
    case 'FishBite':
      return 'CÁ TÁP MỒI! Nhấn [Space] hoặc [Click] NGAY để giật cần!';
    case 'HookSet':
      return 'Đóng lưỡi chuẩn xác! Giữ chắc tay cần!';
    case 'FishFighting':
      return 'Đang đấu cá — Giữ dây căng ở vùng an toàn, chỉnh phanh [Q/E]';
    case 'LandingFish':
      return 'Cá đã vào tầm vớt! Kéo dứt điểm lên bờ!';
    case 'Success':
      return 'Thu phục thành công!';
    case 'Failed':
      return 'Hụt mất rồi! Kiểm tra lại dây hoặc thử kỹ thuật khác.';
  }
}

export function getLevelTitleVi(level: number): string {
  if (level >= 61) return 'Legendary Angler';
  if (level >= 41) return 'Thợ săn biển sâu';
  if (level >= 26) return 'Chuyên nghiệp';
  if (level >= 11) return 'Ven biển';
  return 'Nghiệp dư';
}
