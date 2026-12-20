import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { Host } from "../../common/attack.js";

interface Barrage {
    readonly source: Ref<Unit & Host>;
    readonly nextAt: number;
    readonly expiresAt: number;
    readonly remaining: number;
}

const interval = secondsToTicks(0.5);

export function createBarrage(scale: number) {
    // The delayed hit belongs to the selected unit and can outlive the final selector pulse.
    const mark: effects.Definition<object, Unit & Vitality> = {
        id: "londinium-artillery/impact",
        group: null,
        initialize: () => ({}),
        onEnd(battle, mark, reason) {
            const source = mark.source;
            if (source === null) {
                return battle;
            }

            const owner = source.get(battle);
            const victim = mark.ref.host;
            if (
                reason !== "EXPIRED" ||
                owner?.lifecycle !== "ACTIVE" ||
                !hasOffense(owner) ||
                !canReceiveHp(battle, victim)
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source,
                    target: victim,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, owner), multiplier: scale },
                    },
                }),
            ).state;
        },
    };

    const volley: projectiles.Definition<Barrage> = {
        id: "projectile_enemy_stmgun_s",
        onTick(battle, self) {
            const { source, nextAt, expiresAt, remaining } = self.state;
            const live = source.get(battle);
            if (live?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }
            if (battle.tick >= expiresAt) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (battle.tick < nextAt) {
                return battle;
            }

            const candidates = all(battle)
                .filter(targeting.damage(live)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                    ]),
                );
            const target = topK(candidates, 1, (a, b) => targeting.hpRatio(b, a))[0];
            const left = remaining - Number(target !== undefined);
            battle = projectiles.update(battle, ref(self), {
                state: { ...self.state, nextAt: nextAt + interval, remaining: left },
            });

            if (target === undefined) {
                return battle;
            }

            battle = effects.install(battle, ref(target), mark, {
                source,
                scopes: [],
                expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.2) },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;

            return left === 0 ? projectiles.remove(battle, ref(self), "ARRIVED") : battle;
        },
    };

    return (battle: BattleState, source: Unit & Host, position: WorldPosition) => {
        const created = projectiles.initialize(battle, {
            definition: volley,
            side: source.side.value,
            position,
            state: {
                source: ref(source),
                nextAt: battle.tick + interval,
                expiresAt: battle.tick + secondsToTicks(6),
                remaining: 10,
            },
        });

        return projectiles.add(created.state, created.value);
    };
}
