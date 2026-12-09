import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
    resolveAttack,
} from "../../../../../core/unit/capability/offense/index.js";
import { all, update } from "../../../../../core/unit/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Podenco } from "./unit.js";

const heal = singleTarget.create<Podenco, { readonly power: number }>(
    { id: "projectile_chr_podego_s1", speedPerSecond: 5, lifetimeTicks: secondsToTicks(10) },
    (battle, host, target, data) => {
        const source = host.get(battle);
        const request = {
            source: source === undefined ? null : host,
            target,
            parameters: {
                power: source === undefined ? data.power : resolveAttack(battle, source),
                multiplier: 1,
            },
        };

        return healing.applyHealing(request, healing.calculateHealing(battle, request, null), null)
            .state;
    },
);

function createHeal() {
    return attack<Podenco>({
        id: "normal-heal",
        normalAttack: true,
        hitType: null,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 33,
            triggers: [{ type: "RELEASE", offsetTicks: 21 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: topK(
                    all(battle)
                        .filter(targeting.healing(self)(battle))
                        .filter(targeting.inCategories(["DEFAULT"]))
                        .filter(hasLayer)
                        .filter(
                            targeting.inRange(
                                self.position,
                                fromTiles(self.range.tiles, self.occupancy.direction),
                            ),
                        ),
                    1,
                    chain(targeting.hpRatio, hatred(battle)),
                ).map(ref),
            };
        },
        onStart: faceTarget,
        output: (battle, host, shot) =>
            heal(battle, host, shot.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
}

function clear(battle: BattleState, host: Ref<Podenco>, definition: { readonly id: string }) {
    return actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));
}

function healSkill(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    normal: { readonly id: string },
    restore: ReturnType<typeof createHeal>,
) {
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL" as const,
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
        },
    };

    return {
        ...base,
        activation: {
            ...base.activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier.create({ multiplier: s.attackBonus })],
                    }),
                );

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, restore)
                    : battle;
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = update(battle, host, removeAttackContribution(s.id));

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, normal)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Podenco>;
}

export function createS1(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    normal: { readonly id: string },
) {
    const action = createHeal();

    return { action, skill: healSkill(s, normal, action) };
}
