import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import {
    duration,
    install,
    composeEffect,
    type Definition,
} from "../../../../../core/effect/index.js";
import {
    stun,
    stunImmunity,
    frozenImmunity,
    silenceImmunity,
} from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Eunectes } from "./unit.js";

const transformationTicks = 45;
const transformation: Definition<object, Unit> = {
    id: "eunectes/transformation",
    group: null,
    initialize: () => ({}),
};
const protection = composeEffect(transformation, [stunImmunity, frozenImmunity, silenceImmunity]);

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, cost, sp } = skill;
    const attack = createAttack("eunectes/s3-attack", 45, 17);
    const bonus = (amount: number) => ({
        id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });
    const start = compose(
        offense.setAttackContribution(bonus(skill.attack)),
        vitality.setContribution("defense", bonus(skill.defense)),
        vitality.setContribution("recoveryRatio", {
            id,
            group: null,
            value: [modifier({ addition: skill.recovery })],
        }),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        vitality.removeContribution("recoveryRatio", id),
        blocker.removeCapacityContribution(id),
    );

    const transform: actions.Definition<object, skills.ActivationRef, Eunectes> = {
        id: "eunectes/transform",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;

            return { state: battle, value: active?.lifecycle === "ACTIVE" ? ref(active) : null };
        },
        onStart: (battle, host, self) =>
            install(battle, host, protection, {
                source: host,
                scopes: [ref(self)],
                resistable: false,
                durable: false,
                enabled: true,
                expiration: { type: "INFINITE" },
            }).state,
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + transformationTicks
                ? actions.finish(battle, ref(self))
                : battle,
        onEnd(battle, _host, self) {
            const elapsed = battle.tick - self.startedAtTick;

            return elapsed === transformationTicks
                ? battle
                : skills.extendTime(battle, self.state, elapsed - transformationTicks);
        },
    };
    const definition: skills.Definition<object, object, Eunectes> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: {
                    type: "TIME",
                    durationTicks: skill.durationTicks + transformationTicks,
                },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, start);
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE" || active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const started = actions.start(battle, ref(source.action.actions.get(transform)!));

                return started.value === null
                    ? skills.extendTime(started.state, active, -transformationTicks)
                    : started.state;
            },
            onEnd(battle, host, self, _skill, end) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    transform,
                    (active) => active,
                    "MODE_CHANGED",
                );
                battle = resetAttack(battle, host, normal);

                if (end.type === "FINISHED" && host.get(battle)?.lifecycle === "ACTIVE") {
                    battle = install(battle, host, stun, {
                        source: host,
                        scopes: [],
                        resistable: true,
                        durable: false,
                        enabled: true,
                        expiration: duration(skill.stunTicks),
                    }).state;
                }

                return update(battle, host, clear);
            },
        },
    };

    return { transform, attack, skill: definition };
}
