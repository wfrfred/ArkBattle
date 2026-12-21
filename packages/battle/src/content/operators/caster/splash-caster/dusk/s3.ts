import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { compose, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { artsHit, directAttack } from "../attack.js";
import { attackMode } from "../mode.js";
import { primaryCandidates, type selectPrimary } from "../targeting.js";
import type { Attack } from "./attack.js";
import type { Freeling, Parameters } from "./parameters.js";
import { firstRelease, paint } from "./summons/deployment.js";
import type { Dusk } from "./unit.js";

const unblockedFirst: typeof selectPrimary = (battle, self) => {
    const compare = hatred(battle);
    const blocked = (unit: Unit) =>
        Number(blockable.hasBlockable(unit) && unit.blockable.relation !== null);

    return topK(
        primaryCandidates(battle, self),
        1,
        (a, b) => blocked(a) - blocked(b) || compare(a, b),
    ).map(ref);
};

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: string,
    token: Freeling,
) {
    const { id } = skill;
    const splash = directAttack<Dusk>(
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 103,
            triggers: [{ type: "RELEASE", offsetTicks: 35 }],
            minScale: 0.1,
            maxScale: 1,
        },
        1.7,
        unblockedFirst,
        "PRIMARY_FIRST",
        (battle, host, execution, target, hit) => artsHit(battle, host, execution, target, 1, hit),
    );
    const attack: Attack = {
        ...splash,
        id: "dusk/s3-attack",
        output(battle, host, self, action, index) {
            const { targets, data } = self.state.round;
            const tile = World.toTile(targets[0].get(battle)?.position ?? data.origin);
            battle = firstRelease(battle, host, tile, token);

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = paint(battle, host, tile, token);

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? splash.output(battle, host, self, action, index)
                : battle;
        },
    };
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.interval })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
    );

    return {
        action: createPrepared(attack),
        definition: attackMode<Dusk>(skill, normal, attack.id, start, end),
    };
}
