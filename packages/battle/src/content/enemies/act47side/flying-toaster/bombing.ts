import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense } from "../../../../core/unit/capability/offense/index.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";
import { createBomb } from "./projectile.js";

export function bombing(parameters: Parameters) {
    const drop = createBomb(parameters);

    return periodicPassive("flying-toaster/bombing", parameters.intervalTicks, (battle, self) => {
        if (
            !blockable.hasBlockable(self) ||
            self.blockable.relation !== null ||
            !hasSide(self) ||
            !hasOffense(self)
        ) {
            return battle;
        }

        return drop(battle, self);
    });
}
