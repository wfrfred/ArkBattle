import type { Deployment } from "../../../../../core/battle/deployment/index.js";
import {
    initialDeploymentEffect,
    type InitialDeploymentEffect,
    type State,
} from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { silence } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { alliedGroup, removeRosterBonus, setRosterBonus } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

const leader: effects.Definition<{ readonly deployed: number }, units.Unit> = {
    id: "lappland-the-decadenza/pack-leader",
    group: null,
    initialize: (battle) => ({ deployed: battle.tick }),
};

export function talentHooks(parameters: Parameters) {
    if (parameters.leader === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(units.entered, {
        id: leader.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);

            return {
                state: effects.install(battle, host, leader, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state,
                value: undefined,
            };
        },
    });
}

function stage(battle: State, host: Ref<units.Unit>, talent: Parameters["leader"]) {
    if (talent === null) {
        return 0;
    }

    const current = effects
        .forHost(battle, host)
        .find((e) => e.definition === leader && e.lifecycle === "ACTIVE");
    if (!current) {
        return 0;
    }

    const { deployed } = effects.get(battle, ref(current), leader)!.state;

    return Math.min(3, Math.floor((battle.tick - deployed) / talent.interval));
}

export function stacks(battle: State, host: Ref<units.Unit>, parameters: Parameters) {
    const { leader } = parameters;

    return leader !== null && stage(battle, host, leader) >= 1 ? leader.boosted : parameters.stacks;
}

export function extraSlot(battle: State, host: Ref<units.Unit>, parameters: Parameters) {
    return stage(battle, host, parameters.leader) === 3 ? 1 : 0;
}

export function silenceTarget(
    battle: State,
    host: Ref<units.Unit>,
    target: Ref<units.Unit>,
    parameters: Parameters,
) {
    const { leader } = parameters;
    const victim = target.get(battle);
    if (!leader || !victim || !living(victim) || stage(battle, host, leader) < 2) {
        return battle;
    }

    return effects.install(battle, target, silence, {
        source: host,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: effects.duration(leader.silenceTicks),
    }).state;
}

function honor({
    sp,
    speed,
}: NonNullable<Parameters["honor"]>): effects.Definition<object, Deployment> {
    const id = "lappland-the-decadenza/siracusa";
    const accepts = alliedGroup("siracusa");

    function bonus(key: string) {
        const born = units.setHook(units.entered, {
            id: key,
            priority: 2,
            invoke(battle, unit) {
                return {
                    state: skills.hasSkill(unit)
                        ? skills.modify(battle, ref(unit), sp, false).state
                        : battle,
                    value: undefined,
                };
            },
        });
        if (speed === 0) {
            return born;
        }

        const afterSkill = units.setHook(skills.activationStarted, {
            id: key,
            priority: 0,
            invoke(battle, { host }) {
                const grant = units.compose(
                    units.removeHook(skills.activationStarted, key),
                    units.optional(
                        actions.hasAction,
                        actions.setSpeedContribution({
                            id: key,
                            group: { id, priority: speed },
                            value: [modifier({ addition: speed })],
                        }),
                    ),
                );

                return { state: units.update(battle, host, grant), value: undefined };
            },
        });

        return units.compose(born, units.optional(skills.hasSkill, afterSkill));
    }

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            setRosterBonus(battle, self.ref.host, `@effect/${self.id}/siracusa`, accepts, bonus),
        onDisable: (battle, self) =>
            removeRosterBonus(battle, self.ref.host, `@effect/${self.id}/siracusa`, (key) =>
                units.compose(
                    units.removeHook(units.entered, key),
                    units.optional(
                        skills.hasSkill,
                        units.removeHook(skills.activationStarted, key),
                    ),
                    units.optional(actions.hasAction, actions.removeSpeedContribution(key)),
                ),
            ),
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialDeploymentEffect[] {
    return parameters.honor === null
        ? []
        : [
              initialDeploymentEffect({
                  definition: honor(parameters.honor),
                  resistable: false,
                  durable: false,
                  expiration: { type: "INFINITE" },
                  enabled: true,
              }),
          ];
}
