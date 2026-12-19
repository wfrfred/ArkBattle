import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { duration, install, type Definition } from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { directionalPush } from "../../../../common/effects/directional-push.js";
import * as distance from "../../../../common/effects/distance.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import type { Skill } from "./parameters.js";

export type Launcher = Unit & Sided & Occupancy & Shifter & Offense;

export type Target = Unit & Vitality;

type Nitrogen = Extract<Skill, { type: "S3" }>["remote"];

interface Snapshot {
    readonly source: Launcher;
    readonly attacker: Ref<Unit & Offense>;
    readonly power: number;
    readonly attackHit: AttackHit;
}

type Shot = tracking.Shot<Launcher, Target, Snapshot>;

export function snapshot(
    battle: BattleState,
    source: Launcher,
    attacker: Unit & Offense,
    attackHit: AttackHit,
): Snapshot {
    return { source, attacker: ref(attacker), power: resolveAttack(battle, attacker), attackHit };
}

function rupture(
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Target>,
    { powerPerTile, durationTicks }: Nitrogen,
) {
    const id = "weedy/rupture";
    const definition: Definition<distance.Sample, Target> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: (battle) => distance.start(battle, target),
        onTick: (battle, self) => distance.advance(battle, self, "TRUE", powerPerTile),
        onEnd: (battle, self) => distance.finish(battle, self, "TRUE", powerPerTile),
    };

    return install(battle, target, definition, {
        source,
        scopes: [],
        expiration: duration(durationTicks),
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

function impact(battle: BattleState, shot: Shot, target: Ref<Target>, nitrogen: Nitrogen | null) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const { source, snapshot } = shot.state;
    battle = directionalPush(battle, source, target, nitrogen?.force ?? 0);

    if (nitrogen !== null && canReceiveHp(battle, target)) {
        battle = rupture(battle, source, target, nitrogen);
    }

    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const attacker = snapshot.attacker.get(battle);
    const power = attacker === undefined ? snapshot.power : resolveAttack(battle, attacker);

    return deal(
        battle,
        createRequest({
            source: source.get(battle) === undefined ? null : source,
            target,
            attackHit: snapshot.attackHit,
            applyWay: "RANGED",
            parameters: {
                type: nitrogen === null ? "PHYSICAL" : "ARTS",
                attack: { power, multiplier: nitrogen?.scale ?? 1 },
            },
        }),
    ).state;
}

const lifetimeTicks = secondsToTicks(10);

export const cannonShot = tracking.standard<Launcher, Target, Snapshot>(
    { id: "projectile_weedy_cannon", speedPerSecond: 10, lifetimeTicks },
    (battle, shot, reason) => {
        const { target } = shot.state;
        if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
            return battle;
        }

        battle = projectileEvents.impact(battle, shot, target);

        return impact(battle, shot, target, null);
    },
);

export function splash(nitrogen: Nitrogen | null) {
    const parameters =
        nitrogen === null
            ? { id: "projectile_weedy_s2", speedPerSecond: 10, lifetimeTicks }
            : { id: "projectile_weedy_s3", speedPerSecond: 8, lifetimeTicks };
    const radius = nitrogen === null ? 0.9 : 1.2;
    const layers = targeting.inLayers(nitrogen === null ? ["GROUND"] : ["GROUND", "AIR"]);

    return tracking.standard<Launcher, Target, Snapshot>(parameters, (battle, shot, reason) => {
        if (reason === "ELIMINATED") {
            return battle;
        }

        const { target, source, snapshot } = shot.state;
        if (canReceiveHp(battle, target)) {
            battle = projectileEvents.impact(battle, shot, target);
        } else if (reason === "ARRIVED") {
            battle = projectileEvents.impact(battle, shot, null);
        }

        if (reason !== "ARRIVED") {
            return impact(battle, shot, target, nitrogen);
        }

        const selector = source.get(battle) ?? snapshot.source;
        const nearby = all(battle)
            .filter(targeting.damage(selector, (r) => r === camouflageRestriction)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(layers)
            .filter(targeting.inRange(shot.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
            .map(ref)
            .filter((other) => other !== target)
            .toArray();

        for (const victim of [target, ...nearby]) {
            battle = impact(battle, shot, victim, nitrogen);
        }

        return battle;
    });
}
