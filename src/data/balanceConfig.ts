import type {
  AchievementDef,
  BalanceConfig,
  FishQuality,
  FishSpecies,
  LevelTierDef,
  SkillDef,
  SkillId,
  StarterStateConfig,
} from './types';

export const BALANCE_CONFIG: BalanceConfig = {
  currency: 'JPY',
  startingMoneyJpy: 5000,
  maxPlayerLevel: 100,
  maxSkillLevel: 50,
  baseInventoryFishSlots: 30,
  baseBagGearSlots: 40,
  levelExpBase: 55,
  levelExpExponent: 1.42,
  levelExpLinear: 30,
  skillExpBase: 60,
  skillExpExponent: 1.45,
  fishWeightPriceExponent: 0.92,
  rarityMultipliers: {
    common: 1.0,
    uncommon: 1.2,
    rare: 1.45,
    epic: 1.85,
    legendary: 2.6,
  },
  qualityMultipliers: {
    spoiled: 0.75,
    normal: 1.0,
    fresh: 1.15,
    trophy: 1.4,
  },
  qualityExpMultipliers: {
    spoiled: 0.85,
    normal: 1.0,
    fresh: 1.1,
    trophy: 1.35,
  },
  firstCatchExpMultiplier: 1.5,
  marketTrendRange: [0.8, 1.25],
  hotSpeciesCount: 3,
  hotSpeciesMultiplierRange: [1.25, 1.35],
  businessSellBonusPerLevel: 0.012,
  businessOrderBonusPerLevel: 0.015,
  businessRepairDiscountPerLevel: 0.008,
  maxRepairDiscount: 0.25,
  gearResaleBaseRatio: 0.5,
  gearRepairCostRatio: 0.35,
  netRequiredWeightKg: 2.5,
  netRequiredLengthCm: 55,
  trophyWeightRatioThreshold: 0.85,
};

export const STARTER_STATE: StarterStateConfig = {
  moneyJpy: BALANCE_CONFIG.startingMoneyJpy,
  unlockedLocations: ['blue_harbor'],
  startingLocationId: 'blue_harbor',
  starterEquipmentIds: {
    rod: 'rod_harbor_ul',
    reel: 'reel_starter_2000',
    line: 'line_nylon_6lb',
    lures: [
      { defId: 'lure_jighead_3g', quantity: 2 },
      { defId: 'lure_soft_worm', quantity: 3 },
      { defId: 'lure_live_shrimp', quantity: 3 },
    ],
  },
};

export const LEVEL_TIERS: LevelTierDef[] = [
  {
    id: 'amateur',
    nameVi: 'Nghiệp dư',
    minLevel: 1,
    maxLevel: 10,
    badgeColor: '#5B9BD5',
    summaryVi: 'Làm quen cầu cảng Blue Harbor, săn cá nhỏ & trung bình, mở khóa Sông Bạc ở cấp 8.',
  },
  {
    id: 'coastal',
    nameVi: 'Ven biển',
    minLevel: 11,
    maxLevel: 25,
    badgeColor: '#2E9E8F',
    summaryVi: 'Thành thạo dây PE & Leader, săn Seabass, Chinu, Tachiuo và mở Đảo Ngọc ở cấp 20.',
  },
  {
    id: 'pro',
    nameVi: 'Chuyên nghiệp',
    minLevel: 26,
    maxLevel: 40,
    badgeColor: '#D9822B',
    summaryVi: 'Làm chủ Jigging biển khơi, săn Sawara, Hamachi, Madai và phục vụ đơn hàng lớn.',
  },
  {
    id: 'deep_sea_hunter',
    nameVi: 'Thợ săn biển sâu',
    minLevel: 41,
    maxLevel: 60,
    badgeColor: '#8E44AD',
    summaryVi: 'Đối đầu Buri, Kanpachi, Cá Ngừ ở Vực Thẳm Hải Lưu với ngư cụ hạng nặng.',
  },
  {
    id: 'legendary_angler',
    nameVi: 'Legendary Angler',
    minLevel: 61,
    maxLevel: 100,
    badgeColor: '#E6B422',
    summaryVi: 'Đỉnh cao cần thủ Nhật Bản — chinh phục Cá Ngừ khổng lồ và Thần Ngư Long Vương.',
  },
];

export const SKILLS: Record<SkillId, SkillDef> = {
  fishing: {
    id: 'fishing',
    nameVi: 'Cảm Nhận & Câu Cá',
    descriptionVi: 'Tăng khả năng thu hút cá, mở rộng cửa sổ đóng lưỡi và tăng cơ hội gặp cá lớn.',
    maxLevel: BALANCE_CONFIG.maxSkillLevel,
    effectPerLevelVi: '+1.2% tỉ lệ cắn câu, +0.015s thời gian giật cần mỗi cấp.',
  },
  casting: {
    id: 'casting',
    nameVi: 'Kỹ Thuật Quăng Cần',
    descriptionVi: 'Cải thiện lực quăng, độ ổn định trước gió và độ chính xác khi nhắm điểm rơi.',
    maxLevel: BALANCE_CONFIG.maxSkillLevel,
    effectPerLevelVi: '+1.5% tầm quăng xa, -1.5% lệch gió mỗi cấp.',
  },
  fighting: {
    id: 'fighting',
    nameVi: 'Kỹ Thuật Kéo Cá',
    descriptionVi: 'Kiểm soát lực căng dây tốt hơn, giảm rủi ro tuột lưỡi khi cá nhảy hoặc lao mạnh.',
    maxLevel: BALANCE_CONFIG.maxSkillLevel,
    effectPerLevelVi: '+1.0% lực kéo hiệu quả, -1.2% hao mòn dây mỗi cấp.',
  },
  equipment: {
    id: 'equipment',
    nameVi: 'Kiến Thức Ngư Cụ',
    descriptionVi: 'Giữ độ bền cần/máy lâu hơn và tăng hiệu suất nút thắt dây ngọn Leader.',
    maxLevel: BALANCE_CONFIG.maxSkillLevel,
    effectPerLevelVi: '-1.5% hao mòn trang bị, tăng hiệu suất nút thắt mỗi cấp.',
  },
  business: {
    id: 'business',
    nameVi: 'Kinh Doanh & Thương Lượng',
    descriptionVi: 'Bán cá giá cao hơn tại Chợ Cá, nhận thêm thưởng đơn hàng và giảm phí sửa chữa.',
    maxLevel: BALANCE_CONFIG.maxSkillLevel,
    effectPerLevelVi: '+1.2% giá bán cá, +1.5% thưởng đơn hàng, -0.8% phí sửa chữa mỗi cấp.',
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_catch',
    titleVi: 'Chiến Lợi Phẩm Đầu Tiên',
    descriptionVi: 'Câu thành công con cá đầu tiên trong đời cần thủ.',
    category: 'catching',
    targetValue: 1,
    metricKey: 'total_catches',
    rewardJpy: 500,
    rewardExp: 60,
  },
  {
    id: 'ach_angler_25',
    titleVi: 'Tay Câu Chăm Chỉ',
    descriptionVi: 'Câu thành công tổng cộng 25 con cá.',
    category: 'catching',
    targetValue: 25,
    metricKey: 'total_catches',
    rewardJpy: 2500,
    rewardExp: 300,
  },
  {
    id: 'ach_angler_100',
    titleVi: 'Bậc Thầy Cảng Biển',
    descriptionVi: 'Câu thành công tổng cộng 100 con cá.',
    category: 'catching',
    targetValue: 100,
    metricKey: 'total_catches',
    rewardJpy: 12000,
    rewardExp: 1400,
  },
  {
    id: 'ach_encyclopedia_10',
    titleVi: 'Nhà Sưu Tầm Sinh Vật Biển',
    descriptionVi: 'Ghi danh 10 loài cá khác nhau vào Bách Khoa Toàn Thư.',
    category: 'exploration',
    targetValue: 10,
    metricKey: 'unique_species',
    rewardJpy: 6000,
    rewardExp: 750,
  },
  {
    id: 'ach_encyclopedia_24',
    titleVi: 'Hoàn Thành Bách Khoa Cá',
    descriptionVi: 'Câu được toàn bộ 24 loài cá trong thế giới Fishing World.',
    category: 'exploration',
    targetValue: 24,
    metricKey: 'unique_species',
    rewardJpy: 50000,
    rewardExp: 6000,
  },
  {
    id: 'ach_merchant_50k',
    titleVi: 'Thương Nhân Hải Sản',
    descriptionVi: 'Tích lũy tổng doanh thu 50,000 JPY từ bán cá & đơn hàng.',
    category: 'economy',
    targetValue: 50000,
    metricKey: 'total_earned_jpy',
    rewardJpy: 4000,
    rewardExp: 500,
  },
  {
    id: 'ach_orders_10',
    titleVi: 'Đối Tác Tin Cậy Của Bếp Biển',
    descriptionVi: 'Hoàn thành 10 đơn hàng cung ứng cho Nhà hàng.',
    category: 'economy',
    targetValue: 10,
    metricKey: 'orders_completed',
    rewardJpy: 8000,
    rewardExp: 900,
  },
  {
    id: 'ach_monster_20kg',
    titleVi: 'Kéo Quái Vật Biển Khơi',
    descriptionVi: 'Câu thành công một con cá nặng từ 20 kg trở lên.',
    category: 'mastery',
    targetValue: 20,
    metricKey: 'max_fish_weight_kg',
    rewardJpy: 18000,
    rewardExp: 2200,
  },
  {
    id: 'ach_all_maps',
    titleVi: 'Chinh Phục Ba Vùng Nước',
    descriptionVi: 'Mở khóa toàn bộ 3 bản đồ: Cảng Xanh, Sông Bạc và Đảo Ngọc.',
    category: 'exploration',
    targetValue: 3,
    metricKey: 'locations_unlocked',
    rewardJpy: 10000,
    rewardExp: 1200,
  },
  {
    id: 'ach_legendary_catch',
    titleVi: 'Huyền Thoại Thức Giấc',
    descriptionVi: 'Câu thành công Thần Ngư Long Vương tại Vực Thẳm Hải Lưu.',
    category: 'mastery',
    targetValue: 1,
    metricKey: 'legendary_caught',
    rewardJpy: 100000,
    rewardExp: 12000,
  },
];

export function getExpToNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(BALANCE_CONFIG.maxPlayerLevel - 1, Math.floor(level)));
  return Math.round(
    BALANCE_CONFIG.levelExpBase * Math.pow(clamped, BALANCE_CONFIG.levelExpExponent) +
      BALANCE_CONFIG.levelExpLinear * clamped,
  );
}

export function getSkillExpToNext(skillLevel: number): number {
  const clamped = Math.max(1, Math.min(BALANCE_CONFIG.maxSkillLevel - 1, Math.floor(skillLevel)));
  return Math.round(
    BALANCE_CONFIG.skillExpBase * Math.pow(clamped, BALANCE_CONFIG.skillExpExponent),
  );
}

export function getLevelTier(level: number): LevelTierDef {
  const lv = Math.max(1, Math.floor(level));
  for (const tier of LEVEL_TIERS) {
    if (lv >= tier.minLevel && lv <= tier.maxLevel) {
      return tier;
    }
  }
  return LEVEL_TIERS[LEVEL_TIERS.length - 1]!;
}

export function calculateFishPriceJpy(params: {
  species: Pick<FishSpecies, 'basePricePerKg' | 'rarity'>;
  weightKg: number;
  quality: FishQuality;
  marketMultiplier?: number;
  businessSkillLevel?: number;
}): number {
  const safeWeight = Math.max(0.01, params.weightKg);
  const rawWeightValue =
    params.species.basePricePerKg *
    Math.pow(safeWeight, BALANCE_CONFIG.fishWeightPriceExponent);
  const rarityMult = BALANCE_CONFIG.rarityMultipliers[params.species.rarity];
  const qualityMult = BALANCE_CONFIG.qualityMultipliers[params.quality];
  const marketMult = Math.max(0.5, params.marketMultiplier ?? 1.0);
  const bizLevel = Math.max(1, params.businessSkillLevel ?? 1);
  const skillMult = 1 + (bizLevel - 1) * BALANCE_CONFIG.businessSellBonusPerLevel;

  return Math.max(
    10,
    Math.round(rawWeightValue * rarityMult * qualityMult * marketMult * skillMult),
  );
}

export function calculateCatchExp(params: {
  species: Pick<FishSpecies, 'baseExp' | 'minWeightKg' | 'maxWeightKg'>;
  weightKg: number;
  quality: FishQuality;
  isFirstCatch?: boolean;
}): number {
  const span = Math.max(0.01, params.species.maxWeightKg - params.species.minWeightKg);
  const ratio = Math.max(
    0,
    Math.min(1, (params.weightKg - params.species.minWeightKg) / span),
  );
  const weightBonus = 0.75 + 0.5 * ratio;
  const qualityMult = BALANCE_CONFIG.qualityExpMultipliers[params.quality];
  const firstMult = params.isFirstCatch ? BALANCE_CONFIG.firstCatchExpMultiplier : 1.0;

  return Math.max(5, Math.round(params.species.baseExp * weightBonus * qualityMult * firstMult));
}

export function calculateGearRepairCost(params: {
  basePriceJpy: number;
  durability: number;
  maxDurability: number;
  businessSkillLevel?: number;
}): number {
  if (params.maxDurability <= 0 || params.durability >= params.maxDurability) {
    return 0;
  }
  const missingRatio = Math.max(
    0,
    Math.min(1, (params.maxDurability - params.durability) / params.maxDurability),
  );
  const bizLevel = Math.max(1, params.businessSkillLevel ?? 1);
  const discount = Math.min(
    BALANCE_CONFIG.maxRepairDiscount,
    (bizLevel - 1) * BALANCE_CONFIG.businessRepairDiscountPerLevel,
  );
  const cost =
    params.basePriceJpy * BALANCE_CONFIG.gearRepairCostRatio * missingRatio * (1 - discount);
  return Math.max(1, Math.ceil(cost));
}

export function calculateGearResaleValue(params: {
  basePriceJpy: number;
  durability: number;
  maxDurability: number;
}): number {
  if (params.maxDurability <= 0) {
    return 0;
  }
  const ratio = Math.max(0, Math.min(1, params.durability / params.maxDurability));
  return Math.max(0, Math.floor(params.basePriceJpy * BALANCE_CONFIG.gearResaleBaseRatio * ratio));
}
