import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { Range } from "../../../../core/geometry/range.js";
import { impact } from "../../../common/projectiles/event.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import type { ExecutionRef } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import type { Host } from "../../common/attack.js";

interface Beam {
    readonly nextHit: ReadonlyMap<Ref<Unit>, number>;
}

export function launch(
    battle: BattleState,
    source: Unit & Host,
    execution: ExecutionRef,
    target: Vec2,
    attackHit: damage.AttackHit,
    scale: number,
) {
    const host = ref(source);
    const [dx, dy] = Vec2.sub(target, source.position);
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const xDirection = dx < 0 ? "left" : "right";
    const yDirection = dy < 0 ? "down" : "up";
    const direction = horizontal ? xDirection : yDirection;
    const { rows, columns } = battle.battlefield.map;
    const [x, y] = source.position;
    const end: Vec2 = horizontal ? [dx < 0 ? 0 : columns - 1, y] : [x, dy < 0 ? 0 : rows - 1];
    const half = Vec2.length(Vec2.sub(end, source.position)) / 2;
    const range: Range = [
        { type: "BOX", offset: [0, 0], halfExtents: horizontal ? [half, 0.325] : [0.325, half] },
    ];
    const center = Vec2.lerp(source.position, end, 0.5);

    function scan(battle: BattleState, self: projectiles.Projectile<Beam>) {
        const owner = host.get(battle);
        if (owner === undefined || execution.get(battle)?.lifecycle !== "ACTIVE") {
            return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
        }

        const targets = all(battle)
            .filter(targeting.damage(owner, (rule) => rule === camouflageRestriction)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(center, range))
            .map(ref)
            .toArray();
        const nextHit = new Map(self.state.nextHit);

        for (const target of targets) {
            if ((nextHit.get(target) ?? 0) > battle.tick) {
                continue;
            }

            const current = host.get(battle);
            if (current?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            nextHit.set(target, battle.tick + TICKS_PER_SECOND);
            const receiver = target.get(battle);
            if (receiver?.lifecycle === "ACTIVE") {
                battle = impact(battle, self, target, receiver.position);
            }

            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, current), multiplier: scale },
                    },
                }),
            ).state;
        }

        return ref(self).get(battle)?.lifecycle === "ACTIVE"
            ? projectiles.update(battle, ref(self), { state: { nextHit } })
            : battle;
    }

    const definition: projectiles.Definition<Beam> = {
        id: "projectile_enemy_lrwzrd_" + direction,
        onEnter: scan,
        onTick: scan,
    };
    const beam = projectiles.initialize(battle, {
        definition,
        side: source.side.value,
        position: end,
        state: { nextHit: new Map() },
    });
    const identity = ref(beam.value);
    const channel: effects.Definition<object, Unit> = {
        id: "focusing-soul-remnant/channel",
        group: null,
        initialize: () => ({}),
        onEnd: (battle) =>
            identity.get(battle) === undefined
                ? battle
                : projectiles.remove(battle, identity, "EXPLICIT"),
    };
    battle = effects.install(beam.state, host, channel, {
        source: host,
        scopes: [execution],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;

    return projectiles.add(battle, beam.value);
}
