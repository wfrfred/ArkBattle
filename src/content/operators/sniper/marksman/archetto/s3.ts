import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { retainPrimary } from "../../../../common/targeting.js";
import { targets } from "../targeting.js";
import { arrow, prepare, slot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Archetto } from "./unit.js";

const launch = arrow("projectile_chr_archet_s3", 15);

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const { id, cost, sp } = skill;
    const timing: ScaledAttackTiming = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 37,
        minScale: 0.1,
        maxScale: null,
        triggers: [
            { type: "RELEASE", offsetTicks: 16 },
            ...Array.from({ length: skill.times - 1 }, (_, i) => ({
                type: "RELEASE" as const,
                offsetTicks: 16 + (i + 1) * 0.18 * TICKS_PER_SECOND,
            })),
        ],
    };
    const attack = createPrepared<object, object, Archetto>({
        ...slot,
        id: "archetto/s3-attack",
        prepare: (battle, host) => prepare(battle, host, timing),
        onStart: faceTarget,
        onRelease(battle, host, self, action) {
            if (self.state.clock.nextTrigger !== 1) {
                return battle;
            }

            const { round } = self.state;
            const selected = targets(battle, host.get(battle)!, skill.targets);
            const [first, ...rest] = retainPrimary(battle, selected, round.targets[0]);
            if (!first) {
                return actions.cancel(
                    actions.clearCooldown(battle, action),
                    ref(self),
                    "NO_TARGET",
                );
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, targets: [first, ...rest] },
            });
        },
        output(battle, host, self) {
            const shot = {
                power: offense.resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            };

            for (const target of self.state.round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.forward })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        range.removeForwardExtendContribution(id),
    );
    const definition: Definition<object, object, Archetto> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, slot),
        },
    };

    return { attack, skill: definition };
}
