import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as abnormal from "../../../../../../core/effects/abnormal/index.js";
import { Tile, World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { isPresent } from "../../../../../../core/unit/capability/presence/index.js";
import { pull, shiftable } from "../../../../../../core/unit/capability/shifting/index.js";
import { setPosition, update, type Unit } from "../../../../../../core/unit/index.js";
import { shuBlinkImmunity } from "../../../../../common/effects/blink.js";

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
    if (abnormal.hasImmunity(battle, target, shuBlinkImmunity)) {
        return battle;
    }

    const mark: effects.Definition<
        { readonly origin: TilePosition; readonly previous: TilePosition },
        Unit
    > = {
        id: "shu/blink-mark",
        group: { type: "UNIQUE", id: "shu/blink-mark", partition: (_battle, source) => source },
        initialize: () => ({ origin, previous: origin }),
        onTick(battle, self) {
            const target = self.ref.host;
            const unit = target.get(battle)!;
            if (!isPresent(unit)) {
                return effects.remove(battle, ref(self));
            }

            const position = World.toTile(unit.position);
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
