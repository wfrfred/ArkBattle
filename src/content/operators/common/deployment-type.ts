import { filterTag } from "../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../core/unit/index.js";
import type { Placement } from "./card.js";

export function deploymentTypeTag(placement: Placement): string {
    return `deployment-type/${placement.toLowerCase()}`;
}

const melee = filterTag(deploymentTypeTag("MELEE"));
const all = filterTag(deploymentTypeTag("ALL"));

export function meleeDeploymentType(unit: Unit): boolean {
    return melee(unit) || all(unit);
}
