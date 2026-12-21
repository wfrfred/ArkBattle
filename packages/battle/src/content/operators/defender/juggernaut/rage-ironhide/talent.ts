import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    hasRange,
    setForwardExtendContribution,
} from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    ref,
    removing,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import type { Parameters } from "./parameters.js";

export function chief(talent: Parameters["chief"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "rage-ironhide/chief";
    const bonus = compose(
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: talent.block }],
        }),
        setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: talent.forward })],
        }),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state:
                blocker.hasBlocker(self) && hasRange(self)
                    ? update(battle, ref(self), bonus)
                    : battle,
            value: undefined,
        }),
    });
}

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

const lifetime = secondsToTicks(0.7);

export function blast(talent: Parameters["blast"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const { radius, attackScale, stunTicks } = talent;
    const definition: projectiles.Definition<Blast> = {
        id: "projectile_chr_acrbot_t2",
        onTick: (battle, self) =>
            battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, null);
            const { selector, power } = self.state;
            const host = ref(selector);
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle) ?? selector,
                        (restriction) => restriction === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;
                const request = damage.createRequest({
                    source: host.get(battle) === undefined ? null : host,
                    killer: host,
                    target,
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power, multiplier: attackScale } },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    };

    return Hooks.empty().set(removing, {
        id: "rage-ironhide/wild-heart",
        priority: 0,
        invoke(battle, { reason, unit }) {
            if (reason !== "DEATH" || !hasOffense(unit) || !hasSide(unit)) {
                return { state: battle, value: undefined };
            }

            const created = projectiles.initialize(battle, {
                definition,
                position: Tile.center(World.toTile(unit.position)),
                side: unit.side.value,
                state: {
                    selector: unit,
                    power: resolveAttack(battle, unit),
                    expiresAt: battle.tick + lifetime,
                },
            });

            return {
                state: projectileEvents.launch(created.state, created.value, null),
                value: undefined,
            };
        },
    });
}
