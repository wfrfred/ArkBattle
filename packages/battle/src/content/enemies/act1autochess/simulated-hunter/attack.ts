import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    resolveDefense,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { create, type AttackDefinition } from "../../../common/actions/attack.js";
import { blockerStrike } from "../../common/attack.js";
import { deal } from "../../common/elemental-damage.js";
import { trackingOutput } from "../../common/projectile.js";
import type { Parameters } from "./parameters.js";
import type { SimulatedHunter } from "./unit.js";

export function erosion(ratio: number) {
    return Hooks.empty().set(sourceOutput, {
        id: "simulated-hunter/erosion",
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            if (source && hasOffense(source) && request.nature !== "LOSS") {
                battle = deal(
                    battle,
                    ref(source),
                    request.target,
                    "EROSION",
                    resolveAttack(battle, source) * ratio,
                );
            }

            return { state: battle, value: amount };
        },
    });
}

export function targets(battle: BattleState, source: SimulatedHunter) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function highestDefense(battle: BattleState, candidates: Iterable<Unit & Vitality>) {
    return topK(
        candidates,
        1,
        (a, b) => resolveDefense(battle, b) - resolveDefense(battle, a) || a.ref.id - b.ref.id,
    ).map(ref);
}

export function attacks({ radius, speedBonus, limit }: Parameters) {
    const id = "simulated-hunter/focus";

    function apply(battle: BattleState, self: effects.StackEffect<object, SimulatedHunter>) {
        return update(
            battle,
            self.ref.host,
            actions.setSpeedContribution({
                id: `@effect/${self.id}/speed`,
                group: null,
                value: [modifier({ addition: self.stackCount * speedBonus })],
            }),
        );
    }

    function focus(battle: BattleState, host: Ref<SimulatedHunter>, target: Ref<Unit & Vitality>) {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const previous = effects
            .forHost(battle, host)
            .find((effect) => effect.definition.group?.id === id);
        if (previous && previous.partition !== target) {
            battle = effects.remove(battle, ref(previous), "TARGET_CHANGED");
        }

        const stacks: effects.StackDefinition<object, SimulatedHunter> = {
            id,
            group: {
                id,
                type: "STACK",
                merge: (current) => current + 1,
                partition: () => target,
                maxCount: limit,
                maxEffectiveCount: null,
                expirationPolicy: "END",
                refreshAtMax: false,
            },
            initialize: () => ({}),
            onEnable: apply,
            onStackChange: (battle, self) =>
                self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
        };

        return effects.install(battle, host, stacks, {
            stackCount: 1,
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    const combat: AttackDefinition<SimulatedHunter> = {
        ...blockerStrike("combat", "PHYSICAL", {
            durationTicks: 75,
            releaseTicks: 33,
            maxScale: 1,
        }),
        applyWay: "RANGED",
        onRelease: (battle, host, self) => focus(battle, host, self.state.round.targets[0]),
        output: trackingOutput(
            {
                id: "projectile_enemy_achunt",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(10),
            },
            "PHYSICAL",
        ),
    };

    return {
        combat: create<SimulatedHunter>(combat),
        attack: create<SimulatedHunter>({
            ...combat,
            id: "normal-attack",
            select(battle, host) {
                const owner = host.get(battle)!;
                const inRange = targeting.inRange(owner.position, [
                    { type: "CIRCLE", offset: [0, 0], radius },
                ]);

                return {
                    state: battle,
                    value: highestDefense(battle, targets(battle, owner).filter(inRange)),
                };
            },
        }),
    };
}
