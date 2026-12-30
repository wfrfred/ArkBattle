import { key, type Hook, type Hooks } from "../../../hook.js";
import type { Unit } from "../../unit.js";
import type { Initial } from "../occupancy/capability.js";
import type { Deployable } from "./capability.js";

export interface BeforeRedeployContext {
    readonly self: Unit & Deployable;
    readonly destination: Initial;
    readonly kind: "SELF" | "EXTERNAL";
}

export type BeforeRedeployHook = Hook<BeforeRedeployContext, Hooks>;

export const beforeRedeploy = key<BeforeRedeployHook, Unit & Deployable>(
    "deployable.beforeRedeploy",
);
