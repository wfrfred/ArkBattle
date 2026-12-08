import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    duration,
    install,
    type Definition as EffectDefinition,
} from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { hpRatio, canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { optional, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { createShot, impact, type Shot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Andreana } from "./unit.js";

const openingTicks = 10;

function slow(scale: number): EffectDefinition<object, Unit> {
    const id = "andreana/slow";

    return {
        id,
        group: { id, type: "DEFAULT", priority: 1 - scale },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/${id}`,
                        group: null,
                        value: [modifier({ finalScaler: scale })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/${id}`),
                ),
            ),
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: Pick<ActionDefinition, "id">,
) {
    const debuff = slow(skill.slowScale);
    const launch = singleTarget.create<Andreana, Shot>(
        { id: "projectile_chr_cuttle_s2", speedPerSecond: 15, lifetimeTicks: secondsToTicks(7) },
        (battle, host, target, shot) => {
            battle = install(battle, target, debuff, {
                source: host.get(battle) === undefined ? null : host,
                scopes: [],
                enabled: true,
                resistable: false,
                expiration: duration(skill.slowTicks),
            }).state;

            return canReceiveHp(battle, target) ? impact(battle, host, target, shot) : battle;
        },
    );
    const attack = createShot(
        "andreana/restricting-shots",
        (target) => hpRatio(target) >= 0.5,
        launch,
    );
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks + openingTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onTick: (battle, host, active) =>
                battle.tick === active.startedAtTick + openingTicks
                    ? update(battle, host, bonus)
                    : battle,
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    } satisfies SkillDefinition<object, object, Andreana>;

    const select: NonNullable<Andreana["definition"]["action"]["select"]> = (battle, self) => {
        const active = self.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return { state: battle, value: [normal.id] };
        }

        return {
            state: battle,
            value: battle.tick < active.startedAtTick + openingTicks ? [] : [attack.id],
        };
    };

    return { attack, skill: definition, select };
}
