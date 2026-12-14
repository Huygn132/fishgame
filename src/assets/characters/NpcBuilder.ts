import { ART_PALETTE } from '../../world/lightingAndStyle';
import {
  buildCharacterRig,
  type CharacterBuildOptions,
  type CharacterRig,
} from './AnglerBuilder';

export type NpcArchetype =
  | 'tackle_shopkeeper'
  | 'fish_market_chef'
  | 'harbor_elder'
  | 'tourist_angler'
  | 'restaurant_owner';

const NPC_PRESETS: Record<NpcArchetype, CharacterBuildOptions> = {
  tackle_shopkeeper: {
    name: 'NPC_TackleShopkeeper',
    scale: 1.0,
    hat: 'cap',
    hasBackpack: false,
    hasVest: true,
    hasApron: false,
    colors: {
      skin: 0xefc29d,
      hair: 0x3b2f2f,
      shirt: 0x2c6e78,
      vest: 0xd9b382,
      pants: 0x2f3b48,
      hat: ART_PALETTE.accentVermilion,
      hatBand: ART_PALETTE.plasterCream,
    },
  },
  fish_market_chef: {
    name: 'NPC_FishMarketChef',
    scale: 1.02,
    hat: 'headband',
    hasBackpack: false,
    hasVest: false,
    hasApron: true,
    colors: {
      skin: 0xebb995,
      hair: 0x202024,
      shirt: 0x25486c,
      pants: 0x1d2633,
      boots: 0x22262b,
      hatBand: ART_PALETTE.accentVermilion,
    },
  },
  harbor_elder: {
    name: 'NPC_HarborElder',
    scale: 0.94,
    hat: 'straw',
    hasBackpack: false,
    hasVest: true,
    hasApron: false,
    colors: {
      skin: 0xe6b48e,
      hair: 0xcfd4d8,
      shirt: 0x7b8c6b,
      vest: 0x6f5946,
      pants: 0x453d36,
      hat: 0xd9c28b,
      hatBand: 0x2c3e55,
    },
  },
  tourist_angler: {
    name: 'NPC_TouristAngler',
    scale: 0.97,
    hat: 'bucket',
    hasBackpack: true,
    hasVest: false,
    hasApron: false,
    colors: {
      skin: 0xf4cfb0,
      hair: 0x5c3c28,
      shirt: 0xe08d58,
      pants: 0x58718c,
      hat: 0xf3ebd8,
      hatBand: 0x2fa8b8,
      accent: ART_PALETTE.accentAmber,
    },
  },
  restaurant_owner: {
    name: 'NPC_RestaurantOwner',
    scale: 0.96,
    hat: 'none',
    hasBackpack: false,
    hasVest: false,
    hasApron: true,
    colors: {
      skin: 0xf2c9a8,
      hair: 0x2a1f24,
      shirt: 0xc85a48,
      pants: 0x2b3440,
      boots: 0x3a2a21,
    },
  },
};

export function buildNpcRig(archetype: NpcArchetype, customName?: string): CharacterRig {
  const preset = NPC_PRESETS[archetype];
  return buildCharacterRig({
    ...preset,
    name: customName ?? preset.name,
  });
}

/**
 * Lightweight idle animation for coastal NPCs (gentle breathing & head glance).
 */
export function animateNpcIdle(rig: CharacterRig, elapsedSec: number, phaseOffset = 0): void {
  const t = elapsedSec + phaseOffset;
  rig.pelvis.position.y = 0.82 + Math.sin(t * 1.9) * 0.007;
  rig.torso.rotation.x = Math.sin(t * 1.9) * 0.015;
  rig.head.rotation.y = Math.sin(t * 0.75) * 0.18;
  rig.head.rotation.x = Math.sin(t * 1.1) * 0.04;
  rig.upperArmL.rotation.x = 0.1 + Math.sin(t * 1.9) * 0.02;
  rig.upperArmR.rotation.x = 0.1 - Math.sin(t * 1.9) * 0.02;
}
