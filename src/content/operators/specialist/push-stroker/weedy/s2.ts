import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import { shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { melee } from "../../../../common/targeting.js";
import type { Skill } from "./parameters.js";
import { snapshot, splash } from "./projectile.js";
import type { Weedy } from "./unit.js";

export function createS2(skill: Extract<Skill, { type: "S2" }>) {
    const { id, cost, sp } = skill;
    const opening = startup.create("weedy/water-cannon-opening", 7);
    const launch = splash(null);
    const attack = create<Weedy>({
        id: "weedy/water-cannon",
        hitType: "PHYSICAL",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 6 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: melee(battle, self, range.resolveRange(self), 1) };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;

            return launch(
                battle,
                host,
                round.targets[0],
                snapshot(battle, source, source, roundHit(round)),
            ).state;
        },
    });
    const boost = compose(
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
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.extend })],
        }),
        shifter.setBaseForceLevelContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.force })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        range.removeForwardExtendContribution(id),
        shifter.removeBaseForceLevelContribution(id),
    );
    const definition: Definition<object, object, Weedy> = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => resetAttack(update(battle, host, boost), host, attack),
            onEnd: (battle, host) =>
                resetAttack(update(battle, host, clear), host, "normal-attack"),
        },
    };

    return { opening, attack, definition };
}
