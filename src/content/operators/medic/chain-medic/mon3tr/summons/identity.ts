import { hasDeployable } from "../../../../../../core/unit/capability/deployable/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { tokenId } from "../parameters.js";

export function ownsReconstruction(source: Unit, target: Unit) {
    return (
        target.definition.id === tokenId &&
        "reconstructionOwner" in target.definition &&
        target.definition.reconstructionOwner ===
            ((hasDeployable(source) ? source.deployable.card : null) ?? source.ref)
    );
}
