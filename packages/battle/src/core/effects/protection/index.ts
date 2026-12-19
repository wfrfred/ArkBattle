export type { Event } from "./event.js";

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
    setShelterRatio,
    damageReduction,
    type DodgeDefinition,
    type DamageBlockOnceDefinition,
    type ShelterDefinition,
    type ShelterEffect,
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
