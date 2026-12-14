import { getGearById } from '@/data';
import type { EquipmentSlot } from '@/data/types';
import { resolveSlotForGearDef } from '@/equipment/EquipmentManager';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import {
  createPill,
  formatGearSpecsVi,
  ModalFrame,
} from './ModalFrame';

export interface EquipmentModalHandlers {
  onStoreChanged: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onClose: () => void;
}

const SLOT_LABELS: Array<{ slot: EquipmentSlot; labelVi: string; optional?: boolean }> = [
  { slot: 'rod', labelVi: 'Cần câu (Rod)' },
  { slot: 'reel', labelVi: 'Máy câu (Reel)' },
  { slot: 'line', labelVi: 'Dây chính (Main Line)' },
  { slot: 'leader', labelVi: 'Dây ngọn (Fluorocarbon Leader)', optional: true },
  { slot: 'lure', labelVi: 'Mồi câu (Lure / Bait)' },
  { slot: 'landing_net', labelVi: 'Vợt cá (Landing Net)', optional: true },
  { slot: 'cooler', labelVi: 'Thùng giữ tươi (Cooler)', optional: true },
  { slot: 'sonar', labelVi: 'Máy dò cá (Sonar)', optional: true },
  { slot: 'hook_sharpener', labelVi: 'Đá mài lưỡi', optional: true },
  { slot: 'tackle_box', labelVi: 'Hộp mồi mở rộng', optional: true },
];

/**
 * Equipment Loadout Screen (`equipment`): displays all 10 slots, live
 * compatibility validation report, and instant slot swapping from inventory.
 */
export class EquipmentModal {
  private readonly frame: ModalFrame;
  private selectedSlot: EquipmentSlot = 'rod';

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: EquipmentModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'equipment',
      titleText: '🧰 Trang Bị & Độ Tương Thích Ngư Cụ',
      onClose: () => handlers.onClose(),
    });
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  open(): void {
    this.render();
    this.frame.open();
  }

  close(): void {
    this.frame.close();
  }

  render(): void {
    this.frame.bodyEl.replaceChildren();

    // Compatibility Report
    const report = this.store.equipment.validateCompatibility(this.store.inventory);
    const alertsWrap = document.createElement('div');
    alertsWrap.style.marginBottom = '14px';

    if (report.issues.length === 0) {
      const okBox = document.createElement('div');
      okBox.className = 'fw-alert-box fw-alert-info';
      okBox.textContent = `✔ Bộ cần câu hoàn toàn tương thích! Tải mồi khuyên dùng: ${report.minCastWeightG}–${report.maxCastWeightG}g • Sức bền dây hiệu dụng: ${report.weakestLinkKg.toFixed(2)} kg.`;
      alertsWrap.appendChild(okBox);
    } else {
      for (const issue of report.issues) {
        const box = document.createElement('div');
        box.className = `fw-alert-box fw-alert-${issue.level}`;
        box.textContent = issue.messageVi;
        alertsWrap.appendChild(box);
      }
    }
    this.frame.bodyEl.appendChild(alertsWrap);

    const split = document.createElement('div');
    split.className = 'fw-split-2';

    // Left: 10 Equipment Slots
    const slotsCol = document.createElement('div');
    slotsCol.style.display = 'flex';
    slotsCol.style.flexDirection = 'column';
    slotsCol.style.gap = '8px';

    for (const entry of SLOT_LABELS) {
      const inst = this.store.equipment.getEquippedInstance(entry.slot, this.store.inventory);
      const def = inst ? getGearById(inst.defId) : undefined;
      const isSelected = this.selectedSlot === entry.slot;

      const card = document.createElement('div');
      card.className = isSelected ? 'fw-card is-equipped' : 'fw-card';
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        this.selectedSlot = entry.slot;
        this.render();
      });

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = entry.labelVi;

      const status = createPill(
        def ? def.nameVi : entry.optional ? 'Trống (Tùy chọn)' : 'Chưa lắp!',
        def ? 'fw-pill-ok' : entry.optional ? '' : 'fw-pill-danger',
      );
      head.append(title, status);
      card.appendChild(head);

      if (def && inst) {
        const spec = document.createElement('div');
        spec.className = 'fw-card-sub';
        spec.textContent = formatGearSpecsVi(def);
        card.appendChild(spec);
      }
      slotsCol.appendChild(card);
    }

    // Right: Available items for selectedSlot
    const pickerCol = document.createElement('div');
    pickerCol.className = 'parchment-inset';
    pickerCol.style.padding = '14px';

    const slotMeta = SLOT_LABELS.find((s) => s.slot === this.selectedSlot);
    const pickerTitle = document.createElement('h3');
    pickerTitle.className = 'settings-section-title';
    pickerTitle.textContent = `Chọn đồ cho: ${slotMeta?.labelVi ?? this.selectedSlot}`;
    pickerCol.appendChild(pickerTitle);

    const equippedInst = this.store.equipment.getEquippedInstance(
      this.selectedSlot,
      this.store.inventory,
    );
    if (equippedInst && slotMeta?.optional) {
      const unequipBtn = document.createElement('button');
      unequipBtn.type = 'button';
      unequipBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
      unequipBtn.style.marginBottom = '10px';
      unequipBtn.textContent = 'Tháo khỏi ô này';
      unequipBtn.addEventListener('click', () => {
        this.store.equipment.unequip(this.selectedSlot);
        this.handlers.onStoreChanged();
        this.render();
      });
      pickerCol.appendChild(unequipBtn);
    }

    const candidates = this.store.inventory.getGearBag().filter((inst) => {
      const def = getGearById(inst.defId);
      return def ? resolveSlotForGearDef(def) === this.selectedSlot : false;
    });

    if (candidates.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'fw-card-desc';
      empty.textContent = 'Bạn chưa có món nào phù hợp trong túi. Hãy ghé Tiệm Ngư Cụ Kansai Tackle để mua thêm!';
      pickerCol.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.style.display = 'flex';
      list.style.flexDirection = 'column';
      list.style.gap = '8px';

      for (const inst of candidates) {
        const def = getGearById(inst.defId);
        if (!def) continue;
        const isEq = equippedInst?.uid === inst.uid;

        const row = document.createElement('div');
        row.className = isEq ? 'fw-card is-equipped' : 'fw-card';
        const rowHead = document.createElement('div');
        rowHead.className = 'fw-card-head';
        const name = document.createElement('strong');
        name.textContent = `${def.nameVi}${inst.quantity > 1 ? ` (×${inst.quantity})` : ''}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isEq
          ? 'fw-btn fw-btn-parchment fw-btn-sm'
          : 'fw-btn fw-btn-primary fw-btn-sm';
        btn.textContent = isEq ? 'Đang dùng' : 'Lắp vào';
        btn.disabled = isEq;
        btn.addEventListener('click', () => {
          const res = this.store.equipGear(inst.uid);
          if (!res.ok) {
            this.handlers.onNotify(res.errorVi ?? 'Không thể trang bị.', 'error');
            return;
          }
          this.handlers.onStoreChanged();
          this.render();
        });
        rowHead.append(name, btn);

        const desc = document.createElement('div');
        desc.className = 'fw-card-sub';
        desc.textContent = formatGearSpecsVi(def);
        row.append(rowHead, desc);
        list.appendChild(row);
      }
      pickerCol.appendChild(list);
    }

    split.append(slotsCol, pickerCol);
    this.frame.bodyEl.appendChild(split);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
