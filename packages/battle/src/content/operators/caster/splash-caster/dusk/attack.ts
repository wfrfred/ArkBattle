import { ref } from "../../../../../core/common/ref.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import type {
    PreparedAttackDefinition,
    ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { artsHit, directAttack, type Round } from "../attack.js";
import { NORMAL_SPLASH_RADIUS, selectPrimary } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { firstRelease } from "./summons/deployment.js";
import type { Dusk } from "./unit.js";

export type Attack = PreparedAttackDefinition<object, Round, Dusk>;

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 86,
    triggers: [{ type: "RELEASE", offsetTicks: 31 }],
    minScale: 0.1,
    maxScale: 1,
};

export function withFinishingTouch(attack: Attack, token: Parameters["freeling"]): Attack {
    if (token === null) {
        return attack;
    }

    return {
        ...attack,
        output(battle, host, self, action, index) {
            const { targets, data } = self.state.round;
            const tile = World.toTile(targets[0].get(battle)?.position ?? data.origin);
            battle = firstRelease(battle, host, tile, token);

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? attack.output(battle, host, self, action, index)
                : battle;
        },
    };
}

export function createNormal(token: Parameters["freeling"]) {
    return withFinishingTouch(
        directAttack<Dusk>(
            timing,
            NORMAL_SPLASH_RADIUS,
            selectPrimary,
            "PRIMARY_FIRST",
            (battle, host, execution, target, hit) =>
                artsHit(battle, host, execution, target, 1, hit),
        ),
        token,
    );
}
