import type { State as BattleState } from "../../../../core/battle/index.js";
import type { AttackHit } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { attenuate, path, selectUnvisited } from "../../../common/chain.js";
import { impact } from "../../../common/projectiles/event.js";
import { strike, type Target } from "./hit.js";
import type { Enhanced, Parameters } from "./parameters.js";
import type { SimulatedFin } from "./unit.js";

export interface Bolt {
    readonly host: Ref<SimulatedFin>;
    readonly main: Ref<Target>;
    readonly attackHit: AttackHit;
    readonly scale: number;
}

export function lightning(enhanced: Enhanced, { normal, power }: Parameters) {
    const mark: effects.StackDefinition<object, Unit> = {
        id: "simulated-fin/atk-stack",
        group: {
            id: "aceel[atk-stack]",
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: enhanced.limit,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "END",
            partition: (_battle, source) => source,
        },
        initialize: () => ({}),
    };

    function charge(battle: BattleState, host: Ref<SimulatedFin>, main: Ref<Target>) {
        const previous = effects
            .all(battle)
            .find(
                (effect) =>
                    effect.definition === mark &&
                    effect.source === host &&
                    effect.ref.host !== main,
            );
        if (previous) {
            battle = effects.remove(battle, ref(previous), "TARGET_CHANGED");
        }
        if (host.get(battle)?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, main)) {
            return battle;
        }

        return effects.install(battle, main, mark, {
            stackCount: 1,
            source: host,
            scopes: [host],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    function bolt(
        id: string,
        hit: Parameters["normal"],
        chain: Enhanced["attack"],
    ): projectiles.Definition<Bolt> {
        return {
            id,
            target: (_battle, self) => self.state.main,
            onEnter: (battle, self) => projectiles.remove(battle, ref(self), "ARRIVED"),
            onEnd(battle, self, reason) {
                const { host, main, scale, attackHit } = self.state;
                const source = host.get(battle);
                const first = main.get(battle);
                if (reason !== "ARRIVED" || !source || !first || !canReceiveHp(battle, main)) {
                    return battle;
                }

                const active = effects
                    .forHost(battle, main)
                    .find(
                        (effect) =>
                            effect.definition === mark &&
                            effect.source === host &&
                            effect.lifecycle === "ACTIVE",
                    );
                const stacks = active && effects.hasStack(active) ? effects.stacks(active) : 0;
                const candidates = all(battle)
                    .filter(targeting.damage(source)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]));
                const targets = path(
                    first,
                    (previous, history) =>
                        selectUnvisited(
                            candidates.filter(
                                targeting.inRange(previous.position, [
                                    { type: "CIRCLE", offset: [0, 0], radius: chain.radius },
                                ]),
                            ),
                            targeting.distance(previous.position),
                            history,
                        ),
                    chain.count + stacks,
                );

                for (const { target, multiplier } of attenuate(targets, chain.attenuation)) {
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = impact(battle, self, target, target.get(battle)!.position);
                    battle = strike(
                        battle,
                        host,
                        target,
                        attackHit,
                        "RANGED",
                        {
                            multiplier: hit.multiplier * (1 + stacks * enhanced.bonus) * multiplier,
                            epRatio: hit.epRatio,
                        },
                        scale,
                    );

                    if (target === main) {
                        battle = charge(battle, host, main);
                    }
                }

                return battle;
            },
        };
    }

    return {
        normal: bolt("projectile_enemy_aceel", normal, enhanced.attack),
        power: bolt("projectile_enemy_aceel_pwratk", power, enhanced.power),
    };
}
