export {
    BARRIER,
    barrier,
    isBarrier,
    setBarrierAmount,
    type BarrierState,
    type BarrierEffect,
    type BarrierDefinition,
} from "./barrier.js";

export {
    dodge,
    damageBlockOnce,
    shelter,
    damageReduction,
    type DodgeDefinition,
    type DamageBlockOnceDefinition,
    type ShelterDefinition,
    type DamageReductionDefinition,
} from "./mitigation.js";

export {
    invincible,
    isInvincible,
    invincibleRestriction,
    invincibleHpDamageRestriction,
    invincibleEpDamageRestriction,
    unbalanceImmunity,
    undead,
    isUndead,
    healFree,
    type InvincibleDefinition,
    type UnbalanceImmunityDefinition,
    type UndeadDefinition,
    type HealFreeDefinition,
} from "./status.js";

export type { DamageReceivingHost } from "../damage-receiving.js";
