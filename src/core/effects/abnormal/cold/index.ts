export { isCold, isFrozen } from "./query.js";

export {
    frozenRestriction,
    frozenDefinitions,
    frozenForEnemy,
    frozenHolder,
    frozenForAlly,
    type FrozenDefinition,
} from "./frozen.js";

export {
    coldForEnemy,
    applyColdForEnemy,
    type ColdForEnemyState,
    type ColdForEnemyEffect,
    type ColdForEnemyDefinition,
} from "./for-enemy.js";

export { coldForAlly, applyColdForAlly, type ColdForAllyDefinition } from "./for-ally.js";

export {
    coldImmunity,
    frozenImmunity,
    coldAnti,
    frozenAnti,
    type ColdImmunityDefinition,
    type FrozenImmunityDefinition,
} from "./immunity.js";
