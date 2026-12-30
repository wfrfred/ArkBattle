export type { Definition, DeploymentRecord, Deployment } from "./deployment.js";

export { ref } from "../../ref.js";

export { initialize } from "./deployment.js";

export { cardForUnit } from "./query.js";

export { canRedeploy, redeploy, restoreHp } from "./redeploy.js";

export { retreat, type DeploymentCommand } from "./operations.js";

export * as dp from "./dp/index.js";

export * as slot from "./slot/index.js";
