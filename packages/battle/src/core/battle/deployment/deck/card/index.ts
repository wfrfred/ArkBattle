export type { UnitDefinition, Card, Owner, Policy } from "./card.js";

export type { Definition, DeploymentBehavior } from "./definition.js";

export type {
    DeploymentContext,
    SelectionContext,
    DeploymentRestriction,
    SelectionRestriction,
    Restrictions,
} from "./restriction.js";

export type { Quote, DeployRequest } from "./request.js";

export {
    ref,
    setDeploymentContribution,
    removeDeploymentContribution,
    setDeploymentRestriction,
    removeDeploymentRestriction,
    setSelectionRestriction,
    removeSelectionRestriction,
} from "./card.js";

export { initialize, type Input } from "./initialize.js";

export { all } from "../deck.js";

export { add } from "../operations.js";

export {
    activeOwner,
    isEligible,
    isListed,
    isInHand,
    resolveDeployment,
    canDeploy,
    positions,
    directions,
} from "./query.js";

export { deploy, draw, standardDeployment, unitDeployment, setState } from "./operations.js";

export {
    tick,
    beforeDeploy,
    unitInitHooks,
    setHook,
    removeHook,
    type TickHook,
    type BeforeDeployHook,
    type UnitInitHook,
} from "./hook.js";

export { queryUnit } from "./unit.js";

export * as supply from "./supply/index.js";

export * as dp from "./dp/index.js";
