import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { install } from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { revealed } from "../../mechanics/revealed-mode.js";
import { combat } from "./invisibility.js";

const launch = singleTarget.create<
    Unit & Host,
    { readonly power: number; readonly attackHit: damage.AttackHit }
>(
    { id: "projectile_enemy_acbunn", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
    (battle, host, target, shot) => {
        const source = host.get(battle);

        return damage.deal(
            battle,
            damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                applyWay: "RANGED",
                attackHit: shot.attackHit,
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            }),
        ).state;
    },
);

export function createNormal(radius: number) {
    return createPrepared<object, object, Host>({
        id: "normal-attack",
        normalAttack: true,
        initialize: (state) => ({ state, value: {} }),
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        onStart(battle, host, self) {
            if (host.get(battle)?.blockable.relation) {
                battle = install(battle, host, combat, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state;
            }

            return faceTarget(battle, host, self);
        },
        prepare(battle, host) {
            const self = host.get(battle)!;
            const single = revealed(battle, host);
            const targets =
                single && self.blockable.relation !== null
                    ? selectBlocker(battle, self)
                    : topK(
                          all(battle)
                              .filter(targeting.damage(self)(battle))
                              .filter(targeting.inLayers(["GROUND"]))
                              .filter(targeting.inCategories(["DEFAULT"]))
                              .filter(
                                  targeting.inRange(self.position, [
                                      { type: "CIRCLE", offset: [0, 0], radius },
                                  ]),
                              ),
                          single ? 1 : 3,
                          hatred(battle),
                      ).map(ref);

            return {
                state: battle,
                value: {
                    targets,
                    hitType: "ARTS",
                    data: {},
                    variant: single ? "SINGLE_TARGET" : "MULTI_TARGET",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 45,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: single ? 22 : 16 }],
                    },
                },
            };
        },
        output(battle, host, self) {
            const source = host.get(battle);
            if (!source) {
                return battle;
            }

            const { round } = self.state;
            const shot = { power: resolveAttack(battle, source), attackHit: roundHit(round) };

            for (const target of round.targets) {
                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
}
