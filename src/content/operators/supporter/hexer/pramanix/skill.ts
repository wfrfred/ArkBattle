import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    install,
    ref,
    type Definition as EffectDefinition,
    type Group,
} from "../../../../../core/effect/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { enemyAura } from "./aura.js";
import type { Parameters } from "./parameters.js";
import type { Pramanix } from "./unit.js";

const partition: NonNullable<Group["partition"]> = (battle, source) =>
    source === null ? null : (cardForUnit(battle, source) ?? source);

function speedDebuff(
    speed: number,
): EffectDefinition<object, Unit & action.ActionCapability & vitality.Vitality> {
    return {
        id: "pramanix/speed-debuff",
        group: { id: "pramanix/speed-debuff", type: "DEFAULT", priority: 0, partition },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/pramanix/debuff`,
                    group: null,
                    value: [modifier({ addition: speed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/pramanix/debuff`),
            ),
    };
}

function defenseDebuff(
    defense: number,
    resistance: number,
): EffectDefinition<object, Unit & vitality.Vitality> {
    return {
        id: "pramanix/defense-debuff",
        group: { id: "pramanix/defense-debuff", type: "DEFAULT", priority: 0, partition },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/pramanix/debuff`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: 1 + defense })],
                    }),
                    vitality.setContribution("resistance", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: 1 + resistance })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/pramanix/debuff`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            );
        },
    };
}

export function createSkill(skill: Parameters["skill"], normal: string, special: string) {
    const field =
        skill.type === "S1"
            ? enemyAura(
                  "pramanix/speed-field",
                  speedDebuff(skill.speed),
                  (target): target is Unit & action.ActionCapability & vitality.Vitality =>
                      vitality.living(target) && action.hasAction(target),
              )
            : enemyAura(
                  "pramanix/defense-field",
                  defenseDebuff(skill.defense, skill.resistance),
                  vitality.living,
              );

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = install(battle, host, field, {
                    source: host,
                    scopes: [ref(active)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                return resetAttack(battle, host, special);
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    } satisfies Definition<object, object, Pramanix & Sided>;
}
