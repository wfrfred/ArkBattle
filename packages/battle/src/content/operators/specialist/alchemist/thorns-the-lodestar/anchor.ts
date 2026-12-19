import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";

export const flightTicks = secondsToTicks(0.5);

const special = Symbol("thorns-the-lodestar/anchor");

interface State {
    readonly source: Ref<Unit>;
    readonly destination: WorldPosition;
    readonly origin: WorldPosition;
    readonly arrives: number;
    readonly links: ReadonlySet<Ref<projectiles.Projectile>>;
}

export type Anchor = projectiles.Projectile<State>;

function isAnchor(projectile: projectiles.Projectile): projectile is Anchor {
    return special in projectile.definition;
}

export function anchorFor(battle: BattleState, source: Ref<Unit>) {
    return projectiles
        .all(battle)
        .filter(isAnchor)
        .find((p) => p.lifecycle === "ACTIVE" && p.state.source === source);
}

export function placeAnchor(
    battle: BattleState,
    source: Unit & Sided,
    destination: WorldPosition,
    id: string,
) {
    const definition: projectiles.Definition<State> & {
        readonly [special]: true;
        readonly alchemyUnit: true;
        readonly eliminatable: true;
    } = {
        id,
        [special]: true,
        alchemyUnit: true,
        eliminatable: true,
        onTick(state, self) {
            const { arrives, origin, destination } = self.state;
            if (state.tick > arrives) {
                return state;
            }

            if (state.tick === arrives) {
                state = projectileEvents.impact(state, self, null, destination);
            }

            return projectiles.update(state, ref(self), {
                position: Vec2.lerp(origin, destination, 1 - (arrives - state.tick) / flightTicks),
            });
        },
    };
    const created = projectiles.initialize<State, object, typeof definition>(battle, {
        definition,
        side: source.side.value,
        position: source.position,
        state: {
            source: ref(source),
            origin: source.position,
            destination,
            arrives: battle.tick + flightTicks,
            links: new Set(),
        },
    });

    return projectileEvents.launch(created.state, created.value, ref(source));
}

export function retire(battle: BattleState, source: Ref<Unit>) {
    const anchor = anchorFor(battle, source);

    return anchor?.state.links.size === 0
        ? projectiles.remove(battle, ref(anchor), "SOURCE_UNAVAILABLE")
        : battle;
}

export function link(battle: BattleState, anchor: Anchor, region: Ref<projectiles.Projectile>) {
    return projectiles.update(battle, ref(anchor), {
        state: { ...anchor.state, links: new Set(anchor.state.links).add(region) },
    });
}

export function unlink(
    battle: BattleState,
    reference: Ref<Anchor>,
    region: Ref<projectiles.Projectile>,
) {
    const anchor = reference.get(battle);
    if (anchor?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const links = new Set(anchor.state.links);
    links.delete(region);

    if (links.size === 0 && anchor.state.source.get(battle)?.lifecycle !== "ACTIVE") {
        return projectiles.remove(battle, reference, "SOURCE_UNAVAILABLE");
    }

    return projectiles.update(battle, reference, { state: { ...anchor.state, links } });
}
