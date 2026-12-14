import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as abnormal from "../../../../../../core/effects/abnormal/index.js";
import { Tile, World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { disappeared, hasPresence } from "../../../../../../core/unit/capability/presence/index.js";
import { pull, shiftable } from "../../../../../../core/unit/capability/shifting/index.js";
import {
    optional,
    removeHook,
    setHook,
    setPosition,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";

const markImmunity: abnormal.ImmunityDefinition = {
    id: "shu/blink-mark-immunity",
    group: null,
    initialize: () => ({}),
};

export const blinkImmunity = effects.composeEffect(markImmunity, [abnormal.teleportImmunity]);

function blink(battle: BattleState, target: Ref<Unit>, origin: TilePosition) {
    battle = update(battle, target, setPosition(Tile.center(origin)));
    const current = target.get(battle);
    if (
        current !== undefined &&
        shiftable.hasShiftable(current) &&
        current.shiftable.unbalance !== null
    ) {
        // End only pulls present at the jump. Removing one can start another.
        for (const reference of current.shiftable.unbalance.pulls.keys()) {
            battle = pull.remove(battle, reference);
        }
    }

    return battle;
}

export function markEnemy(
    battle: BattleState,
    listener: Ref<effects.Effect<object, Unit>>,
    target: Ref<Unit>,
    origin: TilePosition,
    distance: number,
) {
    if (abnormal.hasImmunity(battle, target, markImmunity)) {
        return battle;
    }

    const mark: effects.Definition<
        { readonly origin: TilePosition; readonly previous: TilePosition },
        Unit
    > = {
        id: "shu/blink-mark",
        group: { type: "UNIQUE", id: "shu/blink-mark", partition: (_battle, source) => source },
        initialize: () => ({ origin, previous: origin }),
        onInstall(battle, self) {
            const reference = ref(self);
            const forget = setHook(disappeared, {
                id: `@effect/${self.id}/blink`,
                priority: 0,
                invoke: (current) => ({
                    state: effects.remove(current, reference),
                    value: undefined,
                }),
            });

            return update(battle, target, optional(hasPresence, forget));
        },
        onEnd: (battle, self) =>
            update(
                battle,
                target,
                optional(hasPresence, removeHook(disappeared, `@effect/${self.id}/blink`)),
            ),
        onTick(battle, self) {
            const position = World.toTile(target.get(battle)!.position);
            const { origin, previous } = self.state;
            if (Vec2.equal(previous, position)) {
                return battle;
            }

            const [x, y] = Vec2.sub(position, origin);
            const returns =
                Math.abs(x) + Math.abs(y) >= distance &&
                !abnormal.isTeleportImmune(battle, target) &&
                !abnormal.isIsolated(battle, target);
            battle = effects.setState(battle, ref(self), {
                origin,
                previous: returns ? origin : position,
            });

            return returns ? blink(battle, target, origin) : battle;
        },
    };

    return effects.install(battle, target, mark, {
        source: listener.host,
        scopes: [listener],
        expiration: { type: "INFINITE" },
        enabled: true,
        durable: false,
        resistable: false,
    }).state;
}
