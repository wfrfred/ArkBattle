import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { behavior, type Round } from "../attack.js";
import { projectile, slot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Passenger } from "./unit.js";

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const attack = createPrepared<object, Round, Passenger>({
        ...slot,
        id: "passenger/s2",
        ...behavior<Passenger, Round>({
            ...projectile(skill.chain, parameters.analysis),
            projectileId: "projectile_chr_pasngr_s2",
            attackScale: 1,
            timing: {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 40,
                triggers: [{ type: "RELEASE", offsetTicks: 3 }],
                minScale: 0.1,
                maxScale: 1,
            },
        }),
    });
    const { id } = skill;
    const enable = compose(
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
            value: [modifier({ addition: skill.forward })],
        }),
    );
    const disable = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        range.removeForwardExtendContribution(id),
    );
    const definition = {
        id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, enable)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, slot);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, disable)
                    : battle;
            },
        },
    } satisfies Definition<object, object, Passenger>;

    return { attack, skill: definition };
}
