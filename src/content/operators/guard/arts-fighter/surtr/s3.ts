import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { create as startup } from "../../../../common/actions/startup.js";
import { createAttack } from "../attack.js";
import { extension, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Surtr } from "./unit.js";

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, cost, sp, intervalTicks } = skill;
    const opening = startup("surtr/twilight-opening", 18);
    const attack = createAttack(
        "surtr/twilight",
        {
            ...normalTiming,
            maxScale: 1,
            durationTicks: 40 / 1.3,
            triggers: [{ type: "RELEASE", offsetTicks: 12 / 1.3 }],
        },
        () => skill.targets,
    );
    const { bonus, clear } = extension(skill);
    const start = compose(
        bonus,
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.maxHp })],
        }),
    );
    const end = compose(clear, vitality.removeMaxHpContribution(id));

    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, start), host, attack);
                const unit = host.get(battle);
                if (
                    unit?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const power = vitality.resolveMaxHp(unit.definition.vitality, unit.vitality);

                return healing.heal(battle, {
                    source: host,
                    target: host,
                    parameters: { power, multiplier: 1 },
                }).state;
            },
            onTick(battle, host, active) {
                const elapsed = battle.tick - active.startedAtTick;
                if (elapsed === 0 || elapsed % intervalTicks !== 0) {
                    return battle;
                }

                const unit = host.get(battle)!;
                const maximum = vitality.resolveMaxHp(unit.definition.vitality, unit.vitality);
                const amount =
                    maximum *
                    intervalTicks *
                    skill.lossPerTick *
                    Math.min(1, elapsed / skill.rampTicks);
                const request = damage.createRequest({
                    source: host,
                    target: host,
                    killer: null,
                    attackHit: null,
                    applyWay: "NONE",
                    nature: "LOSS",
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power: amount } },
                });

                return damage.apply({
                    state: battle,
                    request,
                    value: {
                        basis: { type: "TRUE", power: amount },
                        initial: { type: "NORMAL", amount },
                    },
                }).state;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    } satisfies Definition<object, object, Surtr>;

    return { opening, attack, skill: definition };
}
