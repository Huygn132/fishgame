import type { QuestDef } from './types';

export const QUESTS: QuestDef[] = [
  // =========================================================================
  // TUTORIAL QUESTS (M1 / M2)
  // =========================================================================
  {
    id: 'q_tut_first_cast',
    category: 'tutorial',
    titleVi: 'Bước Chân Đầu Tại Cảng Xanh',
    descriptionVi:
      'Chú Kenji hướng dẫn bạn làm quen cần câu tại Cầu Cảng Gỗ. Hãy quăng dây và đưa con cá đầu tiên lên bờ!',
    giverNpcId: 'npc_kenji',
    unlockLevel: 1,
    prerequisiteQuestIds: [],
    objectives: [
      {
        id: 'obj_cast_1',
        type: 'cast_count',
        descriptionVi: 'Thực hiện 1 lần quăng cần ra mặt nước',
        targetCount: 1,
      },
      {
        id: 'obj_catch_1',
        type: 'catch_any',
        descriptionVi: 'Câu thành công 2 con cá bất kỳ tại Cảng Xanh',
        targetCount: 2,
        locationId: 'blue_harbor',
      },
    ],
    rewards: {
      exp: 90,
      moneyJpy: 1200,
      items: [{ defId: 'lure_live_shrimp', quantity: 5 }],
    },
  },
  {
    id: 'q_tut_first_market',
    category: 'tutorial',
    titleVi: 'Phiên Chợ Cá Sớm',
    descriptionVi:
      'Mang chiến lợi phẩm vừa câu đến Chợ Cá gặp ông Takahashi để đổi lấy Yên Nhật và tích lũy vốn đầu tư ngư cụ.',
    giverNpcId: 'npc_takahashi',
    unlockLevel: 1,
    prerequisiteQuestIds: ['q_tut_first_cast'],
    objectives: [
      {
        id: 'obj_sell_3',
        type: 'sell_fish_count',
        descriptionVi: 'Bán 3 con cá tại Chợ Cá',
        targetCount: 3,
      },
    ],
    rewards: {
      exp: 110,
      moneyJpy: 1500,
      items: [{ defId: 'lure_bottom_lugworm', quantity: 5 }],
    },
  },
  {
    id: 'q_tut_upgrade_gear',
    category: 'tutorial',
    titleVi: 'Chuẩn Bị Ngư Cụ Mới',
    descriptionVi:
      'Ghé Tiệm Ngư Cụ Kansai Tackle của chị Haruka để mua thêm một món mồi mới phù hợp săn cá lớn hơn.',
    giverNpcId: 'npc_haruka',
    unlockLevel: 2,
    prerequisiteQuestIds: ['q_tut_first_market'],
    objectives: [
      {
        id: 'obj_buy_lure',
        type: 'buy_gear_category',
        descriptionVi: 'Mua 1 mồi câu bất kỳ tại Tiệm Ngư Cụ',
        targetCount: 1,
        gearCategory: 'lure',
      },
      {
        id: 'obj_catch_saba_aji',
        type: 'catch_species',
        descriptionVi: 'Câu 3 con Cá Nục Nhật (Aji)',
        targetCount: 3,
        speciesId: 'aji',
      },
    ],
    rewards: {
      exp: 160,
      moneyJpy: 2400,
      items: [{ defId: 'lure_minnow_9g', quantity: 1 }],
    },
  },
  {
    id: 'q_tut_chef_order',
    category: 'business',
    titleVi: 'Đơn Hàng Đầu Tiên Của Bếp Biển',
    descriptionVi:
      'Đầu bếp Mei cần nguồn cá tươi trực tiếp từ cần thủ địa phương. Hoàn thành 1 đơn hàng nhà hàng để mở rộng uy tín kinh doanh.',
    giverNpcId: 'npc_mei',
    unlockLevel: 3,
    prerequisiteQuestIds: ['q_tut_first_market'],
    objectives: [
      {
        id: 'obj_order_1',
        type: 'complete_orders',
        descriptionVi: 'Hoàn thành 1 đơn hàng tại Nhà hàng Bếp Biển Seto',
        targetCount: 1,
      },
    ],
    rewards: {
      exp: 220,
      moneyJpy: 3000,
    },
  },

  // =========================================================================
  // PROGRESSION & UNLOCK QUESTS
  // =========================================================================
  {
    id: 'q_prog_chinu_hunter',
    category: 'progression',
    titleVi: 'Thử Thách Đê Chắn Sóng',
    descriptionVi:
      'Cá Tráp Đen (Chinu) thường ẩn nấp gần chân đê đá. Hãy thử câu ở Đê Chắn Sóng bằng mồi đáy hoặc Tôm Sống (nhớ mang Vợt nếu câu được cá >2.5 kg!).',
    giverNpcId: 'npc_kenji',
    unlockLevel: 5,
    prerequisiteQuestIds: ['q_tut_upgrade_gear'],
    objectives: [
      {
        id: 'obj_chinu_2',
        type: 'catch_species',
        descriptionVi: 'Câu 2 con Cá Tráp Đen (Chinu)',
        targetCount: 2,
        speciesId: 'chinu',
      },
      {
        id: 'obj_saba_3',
        type: 'catch_species',
        descriptionVi: 'Câu 3 con Cá Thu Nhật (Saba)',
        targetCount: 3,
        speciesId: 'saba',
      },
    ],
    rewards: {
      exp: 420,
      moneyJpy: 4500,
      items: [{ defId: 'lure_metal_jig_18g', quantity: 1 }],
    },
  },
  {
    id: 'q_unlock_silver_river',
    category: 'unlock',
    titleVi: 'Giấy Phép Ngược Dòng Sông Bạc',
    descriptionVi:
      'Chứng minh bản lĩnh cần thủ tại Cảng Xanh để chú Kenji sắp xếp thuyền đưa bạn tới vùng nước ngọt & lợ Sông Bạc (Silver River).',
    giverNpcId: 'npc_kenji',
    unlockLevel: 8,
    prerequisiteQuestIds: ['q_prog_chinu_hunter'],
    objectives: [
      {
        id: 'obj_seabass_1',
        type: 'catch_species',
        descriptionVi: 'Câu thành công 1 con Cá Vược Nhật (Suzuki)',
        targetCount: 1,
        speciesId: 'seabass',
      },
      {
        id: 'obj_weight_10',
        type: 'catch_weight_total',
        descriptionVi: 'Tích lũy tổng khối lượng cá câu được thêm 10 kg',
        targetCount: 10,
      },
    ],
    rewards: {
      exp: 700,
      moneyJpy: 5000,
      unlockLocationId: 'silver_river',
    },
  },
  {
    id: 'q_prog_river_master',
    category: 'progression',
    titleVi: 'Hương Vị Sông Yodogawa',
    descriptionVi:
      'Khám phá các ghềnh đá và bãi cát Sông Bạc để tìm Cá Hương Ayu, Chép Sông Koi và Cá Trê Namazu.',
    giverNpcId: 'npc_mei',
    unlockLevel: 10,
    prerequisiteQuestIds: ['q_unlock_silver_river'],
    objectives: [
      {
        id: 'obj_visit_sr',
        type: 'visit_location',
        descriptionVi: 'Đặt chân tới Sông Bạc (Silver River)',
        targetCount: 1,
        locationId: 'silver_river',
      },
      {
        id: 'obj_ayu_3',
        type: 'catch_species',
        descriptionVi: 'Câu 3 con Cá Hương Ayu',
        targetCount: 3,
        speciesId: 'ayu',
      },
      {
        id: 'obj_koi_1',
        type: 'catch_species',
        descriptionVi: 'Câu 1 con Cá Chép Sông (Koi)',
        targetCount: 1,
        speciesId: 'koi',
      },
    ],
    rewards: {
      exp: 1100,
      moneyJpy: 9500,
      items: [{ defId: 'leader_fluoro_25lb', quantity: 1 }],
    },
  },
  {
    id: 'q_unlock_emerald_island',
    category: 'unlock',
    titleVi: 'Hành Trình Ra Khơi Đảo Ngọc',
    descriptionVi:
      'Hải trình tới Đảo Ngọc đòi hỏi kỹ năng đấu cá lớn vững vàng. Câu Cá Hố Tachiuo hoặc Cá Bơn Vĩ Hirame ngoài Cửa Hải Đăng để nhận thẻ tàu ra khơi.',
    giverNpcId: 'npc_kenji',
    unlockLevel: 20,
    prerequisiteQuestIds: ['q_prog_river_master'],
    objectives: [
      {
        id: 'obj_tachiuo_2',
        type: 'catch_species',
        descriptionVi: 'Câu 2 con Cá Hố Bạc (Tachiuo)',
        targetCount: 2,
        speciesId: 'tachiuo',
      },
      {
        id: 'obj_hirame_1',
        type: 'catch_species',
        descriptionVi: 'Câu 1 con Cá Bơn Vĩ (Hirame)',
        targetCount: 1,
        speciesId: 'hirame',
      },
    ],
    rewards: {
      exp: 2400,
      moneyJpy: 18000,
      unlockLocationId: 'emerald_island',
    },
  },
  {
    id: 'q_prog_sawara_teeth',
    category: 'progression',
    titleVi: 'Lưỡi Dao Vùng Biển Ngọc',
    descriptionVi:
      'Chị Haruka cảnh báo Cá Thu Vạch (Sawara) ngoài Đảo Ngọc có hàm răng cực sắc. Hãy trang bị Leader Fluorocarbon dày trước khi săn chúng!',
    giverNpcId: 'npc_haruka',
    unlockLevel: 24,
    prerequisiteQuestIds: ['q_unlock_emerald_island'],
    objectives: [
      {
        id: 'obj_sawara_2',
        type: 'catch_species',
        descriptionVi: 'Câu 2 con Cá Thu Vạch (Sawara)',
        targetCount: 2,
        speciesId: 'sawara',
      },
      {
        id: 'obj_madai_2',
        type: 'catch_species',
        descriptionVi: 'Câu 2 con Cá Tráp Đỏ (Madai)',
        targetCount: 2,
        speciesId: 'madai',
      },
    ],
    rewards: {
      exp: 3800,
      moneyJpy: 26000,
      items: [{ defId: 'lure_metal_jig_85g', quantity: 1 }],
    },
  },
  {
    id: 'q_legendary_ryujin',
    category: 'legendary',
    titleVi: 'Truyền Thuyết Thần Ngư Long Vương',
    descriptionVi:
      'Lời đồn về sinh vật phát sáng ngọc lục bảo dưới Vực Thẳm Hải Lưu đang lan khắp Cảng Xanh. Hãy chinh phục Cá Ngừ Vây Xanh trước khi chạm trán Thần Ngư Long Vương!',
    giverNpcId: 'npc_kenji',
    unlockLevel: 45,
    prerequisiteQuestIds: ['q_prog_sawara_teeth'],
    objectives: [
      {
        id: 'obj_tuna_1',
        type: 'catch_species',
        descriptionVi: 'Câu 1 con Cá Ngừ Vây Xanh (Kuromaguro)',
        targetCount: 1,
        speciesId: 'tuna',
      },
      {
        id: 'obj_ryujin_1',
        type: 'catch_species',
        descriptionVi: 'Câu 1 con Thần Ngư Long Vương',
        targetCount: 1,
        speciesId: 'ryujin_leviathan',
      },
    ],
    rewards: {
      exp: 18000,
      moneyJpy: 120000,
    },
  },
];

export const QUESTS_BY_ID: Record<string, QuestDef> = QUESTS.reduce(
  (acc, q) => {
    acc[q.id] = q;
    return acc;
  },
  {} as Record<string, QuestDef>,
);

export function getQuestById(id: string): QuestDef | undefined {
  return QUESTS_BY_ID[id];
}
