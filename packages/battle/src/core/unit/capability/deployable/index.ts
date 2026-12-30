export { initialize, hasDeployable, setRestriction, removeRestriction } from "./capability.js";

export type {
    Definition,
    State,
    Deployable,
    PlacementContext,
    PlacementRestriction,
    RetreatContext,
    RetreatRestriction,
    Restrictions,
} from "./capability.js";

export { canPlace, canRetreat, resolveRefund, resolvePlacement, placement } from "./query.js";

export { beforeRedeploy, type BeforeRedeployHook, type BeforeRedeployContext } from "./hook.js";

export { setDeployment } from "./operations.js";
