import type { Placement } from "../../../../core/placement.js";
import { value } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";

export function resolvePlacement(position: Exclude<Placement, "NONE">, talents: readonly Talent[]) {
    const permission = talents.find(({ blackboard }) =>
        blackboard.some(({ key }) => key === "buildable_type"),
    );
    if (permission === undefined) {
        return position;
    }
    if (value(permission.blackboard, "buildable_type") !== 2) {
        throw new TypeError("INS-Y requires additional ranged placement");
    }

    return "ALL";
}
