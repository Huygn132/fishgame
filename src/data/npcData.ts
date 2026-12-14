import type { NpcDef, OrderDef } from './types';

export const NPCS: NpcDef[] = [
  {
    id: 'npc_kenji',
    nameVi: 'Chú Kenji',
    roleTitleVi: 'Người Gác Hải Đăng & Sư Phụ Câu Cá',
    role: 'mentor',
    locationId: 'blue_harbor',
    greetingVi:
      'Chào người bạn trẻ! Gió biển hôm nay rất đẹp. Nhớ đọc kỹ thủy triều và đừng giật cần quá vội khi cá mới rỉa mồi nhé.',
    dialogues: [
      {
        id: 'kenji_intro',
        textVi:
          'Ở Cảng Xanh, Cá Nục Aji thích mồi nhẹ gần đèn cảng lúc chạng vạng, còn Cá Tráp Đen Chinu thường nấp sát chân kè đá.',
      },
      {
        id: 'kenji_drag',
        textVi:
          'Khi thấy thanh lực căng dây chuyển đỏ, hãy nới nhẹ phanh máy (Drag) để dây không đứt. Đấu cá là nghệ thuật của sự kiên nhẫn!',
        minLevel: 3,
      },
      {
        id: 'kenji_island',
        textVi:
          'Ngoài Vực Thẳm Hải Lưu của Đảo Ngọc có Cá Ngừ Vây Xanh và cả truyền thuyết về Thần Ngư Long Vương. Đừng quên trang bị Vợt Đại Dương!',
        minLevel: 20,
      },
    ],
    appearance: {
      coatColor: '#2B4C6F',
      hatColor: '#D9A441',
      accentColor: '#F2E8D5',
    },
  },
  {
    id: 'npc_haruka',
    nameVi: 'Chị Haruka',
    roleTitleVi: 'Chủ Tiệm Ngư Cụ Kansai Tackle',
    role: 'tackle_shop',
    locationId: 'blue_harbor',
    greetingVi:
      'Chào mừng đến Kansai Tackle! Cần chọn cần UL câu nhẹ hay cần Heavy đánh Jig ngoài Đảo Ngọc, cứ để mình tư vấn nhé.',
    dialogues: [
      {
        id: 'haruka_lure_weight',
        textVi:
          'Mỗi cây cần đều có khoảng tải mồi tối ưu (g). Quăng mồi quá nặng dễ hại cần và giảm độ chuẩn xác đấy.',
      },
      {
        id: 'haruka_leader',
        textVi:
          'Nếu định câu Cá Hố Tachiuo hoặc Cá Thu Vạch Sawara, nhớ gắn thêm dây ngọn Fluorocarbon Leader để khỏi bị răng cá cắt đứt dây!',
        minLevel: 10,
      },
    ],
    appearance: {
      coatColor: '#D96B43',
      hatColor: '#F4F1EA',
      accentColor: '#2F4858',
    },
  },
  {
    id: 'npc_takahashi',
    nameVi: 'Ông Takahashi',
    roleTitleVi: 'Thương Lái Chợ Cá Cảng Xanh',
    role: 'fish_market',
    locationId: 'blue_harbor',
    greetingVi:
      'Cá tươi mới lên bờ hả? Giá chợ thay đổi mỗi ngày — hãy xem loài nào đang "Nhu Cầu Cao" để bán được giá hời nhất!',
    dialogues: [
      {
        id: 'takahashi_quality',
        textVi:
          'Cá càng nặng, độ tươi càng cao thì giá mỗi ký càng đắt. Sắm thêm Thùng Giữ Lạnh sẽ giúp giữ độ tươi rất lâu!',
      },
    ],
    appearance: {
      coatColor: '#3B6E5C',
      hatColor: '#354F52',
      accentColor: '#E9C46A',
    },
  },
  {
    id: 'npc_mei',
    nameVi: 'Đầu Bếp Mei',
    roleTitleVi: 'Chủ Nhà Hàng Bếp Biển Seto',
    role: 'restaurant',
    locationId: 'blue_harbor',
    greetingVi:
      'Bếp nhà hàng lúc nào cũng cần nguyên liệu tươi sống! Giao cá đúng đơn đặt hàng cho tôi sẽ được trả giá cao hơn chợ cá đấy.',
    dialogues: [
      {
        id: 'mei_orders',
        textVi:
          'Khách du lịch cuối tuần rất thích Sashimi Cá Thu Saba, Tempura Cá Đục Kisu và lẩu Cá Tráp Đỏ Madai!',
      },
    ],
    appearance: {
      coatColor: '#F7F4EE',
      hatColor: '#FFFFFF',
      accentColor: '#C84B31',
    },
  },
];

export const RESTAURANT_ORDERS: OrderDef[] = [
  {
    id: 'ord_izakaya_aji',
    npcId: 'npc_mei',
    titleVi: 'Đĩa Sashimi Aji Chiều Cảng',
    descriptionVi: 'Quán nhậu ven cảng cần 3 con Cá Nục Nhật tươi ngon để làm Tataki.',
    unlockLevel: 1,
    requirements: [{ speciesId: 'aji', minWeightKg: 0.25, quantity: 3 }],
    rewardJpy: 2100,
    rewardExp: 130,
    isRepeatable: true,
  },
  {
    id: 'ord_saba_shioyaki',
    npcId: 'npc_mei',
    titleVi: 'Suất Cá Thu Nướng Muối',
    descriptionVi: 'Cần 2 con Cá Thu Nhật (Saba) cỡ đẹp cho thực đơn trưa.',
    unlockLevel: 2,
    requirements: [{ speciesId: 'saba', minWeightKg: 0.55, quantity: 2 }],
    rewardJpy: 3200,
    rewardExp: 175,
    isRepeatable: true,
  },
  {
    id: 'ord_tempura_kisu',
    npcId: 'npc_mei',
    titleVi: 'Set Tempura Cá Đục Giòn Rụm',
    descriptionVi: 'Cần 3 con Cá Đục Nhật (Kisu) hoặc Cá Bống Nhật (Haze) kích cỡ chuẩn.',
    unlockLevel: 3,
    requirements: [
      { speciesId: 'kisu', minWeightKg: 0.14, quantity: 2 },
      { speciesId: 'iwashi', quantity: 2 },
    ],
    rewardJpy: 2600,
    rewardExp: 155,
    isRepeatable: true,
  },
  {
    id: 'ord_chinu_seabass_feast',
    npcId: 'npc_mei',
    titleVi: 'Tiệc Hải Sản Vịnh Seto',
    descriptionVi: 'Đơn hàng lớn từ đoàn khách Osaka: 2 Cá Tráp Đen & 1 Cá Vược Nhật cỡ lớn.',
    unlockLevel: 6,
    requirements: [
      { speciesId: 'chinu', minWeightKg: 1.2, quantity: 2 },
      { speciesId: 'seabass', minWeightKg: 2.5, quantity: 1 },
    ],
    rewardJpy: 23500,
    rewardExp: 720,
    isRepeatable: true,
  },
  {
    id: 'ord_silver_river_ayu',
    npcId: 'npc_mei',
    titleVi: 'Cá Hương Nướng Than Sông Bạc',
    descriptionVi: 'Món đặc sản mùa hè từ Sông Bạc: 4 con Cá Hương Ayu tươi.',
    unlockLevel: 9,
    requirements: [{ speciesId: 'ayu', minWeightKg: 0.18, quantity: 4 }],
    rewardJpy: 6800,
    rewardExp: 340,
    isRepeatable: true,
  },
  {
    id: 'ord_flounder_carpaccio',
    npcId: 'npc_mei',
    titleVi: 'Sashimi Cá Bơn Vĩ Thượng Hạng',
    descriptionVi: 'Khách VIP đặt món Sashimi từ Cá Bơn Vĩ (Hirame) và Cá Bơn Karei.',
    unlockLevel: 14,
    requirements: [
      { speciesId: 'hirame', minWeightKg: 2.2, quantity: 1 },
      { speciesId: 'karei', minWeightKg: 0.8, quantity: 2 },
    ],
    rewardJpy: 19500,
    rewardExp: 650,
    isRepeatable: true,
  },
  {
    id: 'ord_madai_celebration',
    npcId: 'npc_mei',
    titleVi: 'Mâm Cỗ Cá Tráp Đỏ Chúc Mừng',
    descriptionVi: 'Lễ hội cảng biển cần Cá Tráp Đỏ (Madai) và Cá Cam Nhỏ (Hamachi) tươi rói.',
    unlockLevel: 22,
    requirements: [
      { speciesId: 'madai', minWeightKg: 3.0, quantity: 1 },
      { speciesId: 'hamachi', minWeightKg: 3.0, quantity: 1 },
    ],
    rewardJpy: 38000,
    rewardExp: 1150,
    isRepeatable: true,
  },
  {
    id: 'ord_bluefin_banquet',
    npcId: 'npc_mei',
    titleVi: 'Đại Tiệc Otoro Cá Ngừ Vây Xanh',
    descriptionVi: 'Đơn đặt hàng đỉnh cao dành cho bậc thầy đại dương: 1 con Cá Ngừ Vây Xanh từ 30 kg trở lên.',
    unlockLevel: 40,
    requirements: [{ speciesId: 'tuna', minWeightKg: 30.0, quantity: 1 }],
    rewardJpy: 420000,
    rewardExp: 5200,
    isRepeatable: true,
  },
];

export const NPCS_BY_ID: Record<string, NpcDef> = NPCS.reduce(
  (acc, npc) => {
    acc[npc.id] = npc;
    return acc;
  },
  {} as Record<string, NpcDef>,
);

export const ORDERS_BY_ID: Record<string, OrderDef> = RESTAURANT_ORDERS.reduce(
  (acc, ord) => {
    acc[ord.id] = ord;
    return acc;
  },
  {} as Record<string, OrderDef>,
);

export function getNpcById(id: string): NpcDef | undefined {
  return NPCS_BY_ID[id];
}

export function getOrderById(id: string): OrderDef | undefined {
  return ORDERS_BY_ID[id];
}
