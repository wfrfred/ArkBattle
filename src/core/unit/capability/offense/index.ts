export {
    hasOffense,
    initialize,
    setAttackContribution,
    removeAttackContribution,
    setAttackRange,
    clearAttackRange,
    setHitRateContribution,
    removeHitRateContribution,
} from "./capability.js";

export type { Definition, Input, State, Offense, HitRateType } from "./capability.js";

export { resolveAttack, resolveHitRate } from "./query.js";

export { sampleHit } from "./operations.js";
