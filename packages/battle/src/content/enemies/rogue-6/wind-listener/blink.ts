import type { State as BattleState } from "../../../../core/battle/index.js";
import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import { distance, effectiveMap } from "../../../../core/battlefield/navigation/query.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { Tile, World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import {
    appear,
    hasPresence,
    type Presence,
} from "../../../../core/unit/capability/presence/index.js";
import {
    activeContext,
    hasRoute,
    type Route,
} from "../../../../core/unit/capability/route/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";

const cooldown: effects.Definition<object, Unit> = {
    id: "wind-listener/blink-cooldown",
    group: null,
    initialize: () => ({}),
};

function destination(battle: BattleState, self: Unit & Route, attacker: Unit) {
    const [x, y] = World.toTile(attacker.position);
    const { navigation, map } = battle.battlefield;
    const mode = self.locomotion.mode;
    const grid = effectiveMap(navigation, mode);
    const { current, plan } = activeContext(self);
    const goal =
        current?.type === "MOVE" || current?.type === "TRACE"
            ? current.position
            : plan.destination?.position;
    let nearest: TilePosition | null = null;
    let best = Infinity;

    for (let row = y - 1; row <= y + 1; row++) {
        for (let col = x - 1; col <= x + 1; col++) {
            const tile: TilePosition = [col, row];
            const squared = Vec2.distanceSquared(self.position, Tile.center(tile));
            if (
                squared >= best ||
                !grid.get(tile)?.passable ||
                map.markers.some((m) => m.type === "END" && Vec2.equal(m.position, tile))
            ) {
                continue;
            }
            if (goal !== undefined && distance(navigation, mode, tile, goal) === null) {
                continue;
            }

            best = squared;
            nearest = tile;
        }
    }

    return nearest !== null && !Vec2.equal(nearest, World.toTile(self.position)) ? nearest : null;
}

interface Selection {
    readonly source: Ref<Unit> | null;
}

export function createBlink(
    ticks: number,
): action.Definition<Selection, { source: Ref<Unit> }, Route & Presence> {
    return {
        id: "blink",
        normalAttack: false,
        applyWay: "NONE",
        // Holder 8687 checks the marker and forces Blink without checking the skill timer.
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: { source: null } }),
        prepare(state, _host, skill) {
            const { source } = skill.state;

            return { state, value: source === null ? null : { source } };
        },
        onStart(battle, host, self) {
            battle = action.cancelForUnit(
                battle,
                host,
                "BLINK",
                (_state, context) => context.definition.normalAttack,
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = effects.install(battle, host, cooldown, {
                source: host,
                scopes: [],
                expiration: effects.duration(ticks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
            const current = host.get(battle);
            const source = self.state.source.get(battle);
            if (current !== undefined && source !== undefined) {
                const tile = destination(battle, current, source);
                if (tile !== null) {
                    battle = update(battle, host, appear(Tile.center(tile)));
                }
            }

            return battle;
        },
        onTick: (battle, _host, self) => action.finish(battle, ref(self)),
        onEnd(battle, host) {
            const attack = host.get(battle)?.action.actions.get("normal-attack");

            return attack === undefined ? battle : action.clearCooldown(battle, ref(attack));
        },
    };
}

export function blinkOnHit(skill: ReturnType<typeof createBlink>) {
    return Hooks.empty().set(beforeReceive, {
        id: "wind-listener/blink",
        priority: 0,
        invoke(battle, { request }, pending) {
            const self = request.target.get(battle);
            const attacker = request.source?.get(battle);
            if (
                self === undefined ||
                attacker === undefined ||
                !hasRoute(self) ||
                !hasPresence(self) ||
                !action.hasAction(self) ||
                !blockable.hasBlockable(self) ||
                self.blockable.relation !== null ||
                effects.forHost(battle, request.target).some((e) => e.definition === cooldown) ||
                destination(battle, self, attacker) === null
            ) {
                return { state: battle, value: pending };
            }

            const ability = ref(self.action.actions.get(skill)!);
            battle = action.setState(battle, ability, { source: request.source });
            const started = action.start(battle, ability);
            battle = started.state;

            if (ability.get(battle) !== undefined) {
                battle = action.setState(battle, ability, { source: null });
            }
            if (started.value !== null) {
                battle = action.advance(battle, started.value);
            }

            return { state: battle, value: pending };
        },
    });
}
