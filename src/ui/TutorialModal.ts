type TutorialTabId = 'controls' | 'casting' | 'fighting' | 'environment';

interface TutorialCardData {
  title: string;
  body: string;
}

const TUTORIAL_TABS: Array<{ id: TutorialTabId; label: string; cards: TutorialCardData[] }> = [
  {
    id: 'controls',
    label: 'Điều khiển cơ bản',
    cards: [
      {
        title: 'Di chuyển trên cảng & bờ sông',
        body: 'Dùng phím W / A / S / D để đi bộ, giữ Shift để chạy nhanh. Di chuột hoặc kéo chuột để xoay góc nhìn 3D.',
      },
      {
        title: 'Tương tác & Bắt đầu câu',
        body: 'Đứng gần NPC hoặc biển hiệu và nhấn [E] để nói chuyện/mua bán. Đứng tại cầu cảng hoặc đê chắn sóng hướng ra mặt nước, nhấn [F] để vào tư thế câu.',
      },
      {
        title: 'Phím tắt nhanh',
        body: '[I] Túi đồ • [C] Trang bị • [J] Nhiệm vụ • [B] Bách khoa cá • [M] Bản đồ • [H] Hướng dẫn • [Esc] Tạm dừng.',
      },
    ],
  },
  {
    id: 'casting',
    label: 'Quăng cần & Thu dây',
    cards: [
      {
        title: 'Nạp lực quăng cần',
        body: 'Nhấn giữ Chuột trái hoặc [Space] để nạp thanh lực. Thả nút ở vùng vàng (82–96%) để đạt cú quăng xa và chuẩn xác nhất.',
      },
      {
        title: 'Các kỹ thuật thu dây',
        body: 'Giữ Chuột trái để thu dây đều; dừng ngắt quãng để tạo nhịp Stop & Go; nhấn Chuột phải để nhấp cần (Jigging / Twitching) thu hút cá săn mồi.',
      },
      {
        title: 'Đóng lưỡi khi cá cắn',
        body: 'Khi hiện cảnh báo "CÁ TÁP MỒI!", nhấn [Space] hoặc Click ngay trong thanh thời gian vàng. Giật quá sớm hoặc quá muộn sẽ làm tuột cá!',
      },
    ],
  },
  {
    id: 'fighting',
    label: 'Đấu cá & Phanh Drag',
    cards: [
      {
        title: 'Kiểm soát Lực căng dây (Tension)',
        body: 'Giữ thanh Lực căng ở vùng xanh/vàng. Khi cá quẫy mạnh hoặc nhảy lên mặt nước (>82% màu đỏ), hãy tạm ngưng cuốn dây!',
      },
      {
        title: 'Điều chỉnh Phanh máy (Drag)',
        body: 'Nhấn [Q] để giảm phanh (dây xả ra khi cá chạy mạnh, tránh đứt dây) và [E] để tăng phanh giúp cá nhanh kiệt sức.',
      },
      {
        title: 'Đưa cá lên bờ (Landing)',
        body: 'Khi thể lực cá cạn và khoảng cách về gần bờ (<3.5m), cá nhỏ sẽ được nhấc lên tự động; cá lớn cần trang bị Vợt cá (Landing Net).',
      },
    ],
  },
  {
    id: 'environment',
    label: 'Mồi, Thời tiết & Thủy triều',
    cards: [
      {
        title: 'Chọn đúng mồi & tầng nước',
        body: 'Cá đáy (Chinu, Kasago, Bơn) thích Soft Lure / Bottom Bait. Cá săn tầng giữa-mặt (Seabass, Saba, Sagoshi) ưa Minnow, Metal Jig & Popper.',
      },
      {
        title: 'Thủy triều & Thời gian',
        body: 'Triều lên và Triều xuống làm luồng cá hoạt động mạnh hơn (+15–25% tỉ lệ cắn câu). Bình minh và Hoàng hôn là giờ vàng săn cá hiếm!',
      },
      {
        title: 'Cảnh báo cá răng sắc',
        body: 'Các loài như Cá Thu Vạch (Sawara) hoặc Cá Hố (Tachiuo) làm mòn dây nhanh — hãy trang bị Fluorocarbon Leader trước khi săn!',
      },
    ],
  },
];

/**
 * Interactive tabbed Vietnamese Tutorial & Controls modal.
 */
export class TutorialModal {
  private readonly backdrop: HTMLDivElement;
  private readonly tabsRow: HTMLDivElement;
  private readonly cardsGrid: HTMLDivElement;
  private activeTab: TutorialTabId = 'controls';

  constructor(root: HTMLElement, private readonly onClose: () => void) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop ui-hidden';
    this.backdrop.dataset.screen = 'tutorial';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('section');
    card.className = 'fw-modal-card parchment-panel';
    card.style.maxWidth = '860px';

    const header = document.createElement('div');
    header.className = 'fw-modal-header';
    const title = document.createElement('h2');
    title.className = 'fw-modal-title';
    title.textContent = '📖 Cẩm Nang Cần Thủ & Điều Khiển';
    const closeTop = document.createElement('button');
    closeTop.type = 'button';
    closeTop.className = 'fw-btn fw-btn-navy fw-btn-sm';
    closeTop.textContent = 'Đóng';
    closeTop.addEventListener('click', () => this.close());
    header.append(title, closeTop);

    const body = document.createElement('div');
    body.className = 'fw-modal-body fw-scroll';

    this.tabsRow = document.createElement('div');
    this.tabsRow.className = 'tutorial-tabs';

    this.cardsGrid = document.createElement('div');
    this.cardsGrid.className = 'tutorial-list';

    body.append(this.tabsRow, this.cardsGrid);

    const footer = document.createElement('div');
    footer.className = 'fw-modal-footer';
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'fw-btn fw-btn-primary';
    okBtn.textContent = 'Đã hiểu, ra khơi thôi!';
    okBtn.addEventListener('click', () => this.close());
    footer.appendChild(okBtn);

    card.append(header, body, footer);
    this.backdrop.appendChild(card);
    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });

    this.render();
  }

  private render(): void {
    this.tabsRow.replaceChildren();
    this.cardsGrid.replaceChildren();

    for (const tab of TUTORIAL_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        tab.id === this.activeTab
          ? 'fw-btn fw-btn-secondary fw-btn-sm'
          : 'fw-btn fw-btn-parchment fw-btn-sm';
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.activeTab = tab.id;
        this.render();
      });
      this.tabsRow.appendChild(btn);
    }

    const active = TUTORIAL_TABS.find((t) => t.id === this.activeTab) ?? TUTORIAL_TABS[0];
    if (!active) return;

    for (const item of active.cards) {
      const card = document.createElement('article');
      card.className = 'tutorial-card parchment-inset';

      const h3 = document.createElement('h3');
      h3.className = 'tutorial-card-title';
      h3.textContent = item.title;

      const p = document.createElement('p');
      p.className = 'tutorial-card-desc';
      p.textContent = item.body;

      card.append(h3, p);
      this.cardsGrid.appendChild(card);
    }
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(tab?: TutorialTabId): void {
    if (tab) {
      this.activeTab = tab;
      this.render();
    }
    this.backdrop.classList.remove('ui-hidden');
  }

  close(): void {
    this.backdrop.classList.add('ui-hidden');
    this.onClose();
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
