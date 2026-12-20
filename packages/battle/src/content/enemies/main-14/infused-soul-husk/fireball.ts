import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { sign, type Facing } from "../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../common/actions/attack.js";
import { reportStart } from "../../../common/actions/timed.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { consumeSouls, soulCount } from "../../mechanics/soul.js";
import type { Parameters } from "./parameters.js";

interface Orbit {
    readonly host: Ref<Unit & Host>;
    readonly angle: number;
    readonly scale: number;
    readonly attackHit: damage.AttackHit;
}

const slot: effects.Definition<object, Unit> = {
    id: "infused-soul-husk/fireball",
    group: null,
    initialize: () => ({}),
};

function collide(battle: BattleState, self: projectiles.Projectile<Orbit>) {
    const { host, scale, attackHit } = self.state;
    const owner = host.get(battle);
    if (owner?.lifecycle !== "ACTIVE") {
        return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
    }

    const candidates = all(battle)
        .filter(targeting.damage(owner, (rule) => rule === camouflageRestriction)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius: 0.45 }]),
        );
    const [target] = topK(candidates, 1, hatred(battle));
    if (target === undefined) {
        return battle;
    }

    battle = projectileEvent.impact(battle, self, ref(target));
    const request = damage.createRequest({
        source: host,
        target: ref(target),
        attackHit,
        applyWay: "RANGED",
        parameters: {
            type: "ARTS",
            attack: { power: resolveAttack(battle, owner), multiplier: scale },
        },
    });
    battle = projectiles.remove(battle, ref(self), "ARRIVED");

    return damage.deal(battle, request).state;
}

const fireball: projectiles.Definition<Orbit> = {
    id: "projectile_enemy_lrmzrd",
    onEnter(battle, self) {
        battle = effects.install(battle, self.state.host, slot, {
            source: self.state.host,
            scopes: [ref(self)],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;

        return collide(battle, self);
    },
    onTick(battle, self) {
        const owner = self.state.host.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
        }

        const angle = self.state.angle + (50 * Math.PI) / 180 / TICKS_PER_SECOND;
        const position = Vec2.add(owner.position, [0.9 * Math.cos(angle), 0.9 * Math.sin(angle)]);
        battle = projectiles.update(battle, ref(self), {
            position,
            state: { ...self.state, angle },
        });

        return collide(battle, ref(self).get(battle)!);
    },
};

export function createSummon({ limit, scale, cooldownTicks }: Parameters) {
    const summon = createRelease<object, object, Host & Facing>({
        id: "summonFireball",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            if (soulCount(battle, host) === 0) {
                return { state: battle, value: null };
            }

            const count = effects
                .forHost(battle, host)
                .filter((e) => e.definition === slot && e.lifecycle === "ACTIVE")
                .reduce((n) => n + 1, 0);

            return {
                state: battle,
                value:
                    count >= limit
                        ? null
                        : {
                              hitType: "ARTS",
                              data: {},
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 45,
                                  triggers: [{ type: "RELEASE", offsetTicks: 14 }],
                              },
                          },
            };
        },
        onStart: reportStart,
        onRelease: (battle, host) => consumeSouls(battle, host, 1),
        output(battle, host, self) {
            const source = host.get(battle)!;
            const direction = sign(source.facing.direction);
            const orb = projectiles.initialize(battle, {
                definition: fireball,
                side: source.side.value,
                position: Vec2.add(source.position, [0.65 * direction, 0]),
                state: {
                    host,
                    angle: direction === 1 ? 0 : Math.PI,
                    scale,
                    attackHit: roundHit(self.state.round),
                },
            });

            return projectileEvent.launch(orb.state, orb.value, host);
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(summon, "BLOCK_START");
}
