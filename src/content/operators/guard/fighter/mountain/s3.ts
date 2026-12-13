import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import { push, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { createNormal, punch } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Round } from "./talent.js";
import type { Mountain } from "./unit.js";

export function createS3(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
) {
    const normal = createNormal(parameters);
    const begin = startup.create("mountain/s3-begin", 5);
    const attack = createPrepared<object, Round, Mountain>({
        ...normalMeleeSlot,
        id: "mountain/quake",
        ...punch(parameters, {
            duration: (unit) => (unit.occupancy.direction === "UP" ? 37 : 38),
            triggers: [
                { type: "RELEASE", offsetTicks: 9 },
                { type: "RELEASE", offsetTicks: 14 },
            ],
            count: () => skill.targets,
            scale: 1,
            chanceOverride: skill.chance,
            beforeHit(battle, host, target, segment) {
                const unit = target.get(battle)!;
                if (segment !== 1 || !shiftable.hasShiftable(unit)) {
                    return battle;
                }

                return push(battle, host, ref(unit), {
                    direction: Vec2.sub(unit.position, host.get(battle)!.position),
                    forceLevel: skill.force,
                }).state;
            },
        }),
    });
    const id = "mountain/quake";
    const apply = compose(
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
        range.setTiles(skill.range),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        range.setTiles(parameters.range),
    );
    const definition: Definition<object, object, Mountain> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: begin.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, apply);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin, attack],
            select: (battle: State, self: Mountain) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
