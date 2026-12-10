import { dp } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Flametail } from "./unit.js";

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    counter: Parameters["counter"],
    normal: string,
) {
    const opening = startup.create("flametail/s3-startup", 6);
    const action = createAttack("flametail/s3-attack", 16, 6, counter);
    const evasion = dodge(skill.dodgeChance, ["PHYSICAL", "ARTS"]);
    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ finalScaler: skill.intervalScale })],
        }),
        blocker.setCapacityContribution({
            id: skill.id,
            group: null,
            value: [{ type: "ADD", value: skill.blockCapacity }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeIntervalContribution(skill.id),
        blocker.removeCapacityContribution(skill.id),
    );

    const definition: Definition<object, object, Flametail> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = update(battle, host, bonus);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = effects.install(battle, host, evasion, {
                    source: host,
                    scopes: [ref(active)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onTick(battle, _host, active) {
                const elapsed = battle.tick - active.startedAtTick;

                return elapsed > 0 && elapsed % TICKS_PER_SECOND === 0
                    ? dp.modify(battle, skill.dp)
                    : battle;
            },
            onEnd(battle, host, active, _skill, end) {
                if (
                    end.type === "FINISHED" &&
                    (battle.tick - active.startedAtTick) % TICKS_PER_SECOND === 0 &&
                    battle.tick > active.startedAtTick
                ) {
                    battle = dp.modify(battle, skill.dp);
                }

                return resetAttack(update(battle, host, clear), host, normal);
            },
        },
    };

    return { action, opening, skill: definition };
}
