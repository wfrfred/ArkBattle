import { Hooks } from "../../../core/hook.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import { createWalker, type WalkingEnemy } from "../common/walking.js";
import type { Parameters } from "./parameters.js";

export type GhostLeader = WalkingEnemy & Blockable;

export type Definition = GhostLeader["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...createWalker(parameters, Hooks.empty()),
        blockable: {
            volume: 1,
            restrictions: [
                { id: "ghost-leader/no-combat", group: null, value: { allows: () => false } },
            ],
        },
    };
}
