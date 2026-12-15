export {
    hasOffense,
    initialize,
    setAttackContribution,
    removeAttackContribution,
    setAttackRange,
    clearAttackRange,
    setHitRateContribution,
    removeHitRateContribution,
    setPenetrationContribution,
    removePenetrationContribution,
    setPenetrationRange,
    clearPenetrationRange,
} from "./capability.js";

export type {
    Definition,
    Input,
    State,
    Offense,
    HitRateType,
    PenetrationKind,
    PenetrationType,
    Penetration,
} from "./capability.js";

export { resolveAttack, resolveHitRate, resolvePenetration } from "./query.js";

export { sampleHit } from "./operations.js";
