import type { State } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { contains } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { stun } from "../../../../../../core/effects/abnormal/index.js";
import { Tile, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { defer } from "../../../../../../core/lifetime/index.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import { all } from "../../../../../../core/unit/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import type { ActivationRef } from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import { towards } from "../../../../../common/projectiles/motion.js";
import type { S3 } from "../parameters.js";
import type { Bloodline } from "../talent.js";
import type { Ulpianus } from "../unit.js";
import { outbound } from "./movement.js";

export interface Cast {
    readonly activation: ActivationRef;
    readonly landing: TilePosition;
}

interface Anchor extends Cast {
    readonly source: Ref<Ulpianus>;
    readonly attackHit: damage.AttackHit;
    readonly elapsed: number;
}

function ground(battle: State, source: Ulpianus) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

function choose(battle: State, source: Ulpianus, skill: S3) {
    const { tile, direction } = source.occupancy;
    if (source.blocker.relations.length > 0 || direction === null) {
        return tile;
    }

    const tiles = skill.range
        .map((offset) => Vec2.add(tile, Tile.rotate(offset, direction)))
        .filter((pos) => contains(battle.battlefield.map, pos))
        .sort((a, b) => Vec2.distanceSquared(a, tile) - Vec2.distanceSquared(b, tile));
    const targets = ground(battle, source).toArray();

    return (
        tiles.find((pos) =>
            targets.some(
                targeting.inRange(pos, [{ type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] }]),
            ),
        ) ?? tiles.at(-1)!
    );
}

function impact(battle: State, shot: Anchor, skill: S3, bloodline: Bloodline) {
    const { source, activation, landing, attackHit } = shot;
    const owner = source.get(battle);
    if (owner?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const targets = ground(battle, owner)
        .filter(
            targeting.inRange(landing, [{ type: "CIRCLE", offset: [0, 0], radius: skill.radius }]),
        )
        .map(ref)
        .toArray();

    for (const target of targets) {
        if (source.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = effects.install(battle, target, stun, {
            source,
            scopes: [],
            enabled: true,
            resistable: true,
            durable: false,
            expiration: effects.duration(skill.stunTicks),
        }).state;
        const current = source.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source,
                target,
                attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, current), multiplier: skill.scale },
                },
            }),
        ).state;
    }

    return defer(battle, (battle) => outbound(battle, source, activation, landing, bloodline));
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Anchor, Capabilities> &
    projectiles.Eliminatable["definition"];

export function createAnchor(skill: S3, bloodline: Bloodline) {
    const definition: Definition = {
        id: "projectile_chr_ulpia_s3",
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.source.get(battle)?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }

            const delta = projectiles.resolveMoveScale(self);
            const elapsed = self.state.elapsed + delta;
            if (elapsed >= secondsToTicks(5)) {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const moved = towards(
                self.position,
                self.state.landing,
                perSecondToPerTick(15),
                delta,
                0,
            );
            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: { ...self.state, elapsed },
            });

            if (!moved.reached) {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, null, moved.position);

            return projectiles.remove(battle, identity, "ARRIVED");
        },
        onEnd: (battle, self, reason) =>
            reason === "ARRIVED" ? impact(battle, self.state, skill, bloodline) : battle,
    };

    return createRelease<object, Cast, Ulpianus>({
        id: "ulpianus/s3-anchor",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            const active = owner.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: 30,
                        triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    },
                    data: { activation: ref(active), landing: choose(battle, owner, skill) },
                },
            };
        },
        output(battle, host, self) {
            const owner = host.get(battle)!;
            const { round } = self.state;
            const created = projectiles.initialize<Anchor, Capabilities, Definition>(battle, {
                definition,
                position: owner.position,
                side: owner.side.value,
                move: { contributions: [] },
                state: { ...round.data, source: host, attackHit: roundHit(round), elapsed: 0 },
            });

            return projectileEvents.launch(created.state, created.value, host);
        },
    });
}
