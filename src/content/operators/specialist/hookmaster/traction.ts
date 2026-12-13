import type { State, Result } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { Direction } from "../../../../core/geometry/direction.js";
import type { Unit } from "../../../../core/unit/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import {
    pull,
    shiftable,
    type Pull,
    type PullInput,
    type Shifter,
} from "../../../../core/unit/capability/shifting/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import * as distance from "../../../common/effects/distance.js";
import type { Operator } from "../../common/unit.js";

export type Module =
    | { readonly type: "X"; readonly powerPerTile: number }
    | { readonly type: "Y"; readonly radius: number; readonly delta: number }
    | null;

type Source = Operator & Shifter;

type Target = Unit & Vitality;

const rupture = "hookmaster/rupture";

export function forceOnHit(module: Module, force: number, source: Unit, target: Unit) {
    return module?.type === "Y" &&
        Vec2.distanceSquared(source.position, target.position) > module.radius ** 2
        ? force + module.delta
        : force;
}

export function front(source: Source) {
    return Vec2.add(
        source.position,
        Vec2.scale(Direction.vector(source.occupancy.direction ?? source.facing.direction), 0.5),
    );
}

export function near(source: Source, target: Unit, point: Vec2) {
    return (
        Vec2.distanceSquared(target.position, point) <= 0.05 ** 2 ||
        Vec2.distanceSquared(target.position, source.position) <=
            blocker.resolveRadius(source.blocker) ** 2 - 0.05
    );
}

export function nearSource(source: Ref<Source>, target: Ref<Target>, point: Vec2) {
    return (battle: State) => {
        const owner = source.get(battle);
        const victim = target.get(battle);

        return !!owner && !!victim && near(owner, victim, point);
    };
}

function wound(
    target: Ref<Target>,
    powerPerTile: number,
): effects.Definition<distance.Sample, Target> {
    function unbalanced(battle: State) {
        const victim = target.get(battle);

        return !!victim && shiftable.isUnbalanced(victim);
    }

    return {
        id: rupture,
        group: { id: rupture, type: "UNIQUE" },
        initialize: (battle) => distance.start(battle, target),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            return unbalanced(battle)
                ? distance.advance(battle, self, "ARTS", powerPerTile)
                : effects.remove(battle, ref(self), "BALANCED");
        },
        onEnd: (battle, self) =>
            unbalanced(battle) ? distance.finish(battle, self, "ARTS", powerPerTile) : battle,
    };
}

export function apply(
    battle: State,
    source: Ref<Source>,
    target: Ref<Target>,
    module: Module,
    input: PullInput,
): Result<Ref<Pull> | null> {
    const victim = target.get(battle);
    if (!victim || !shiftable.hasShiftable(victim) || source.get(battle)?.lifecycle !== "ACTIVE") {
        return { state: battle, value: null };
    }

    const linked = pull.apply(battle, source, ref(victim), input);
    battle = linked.state;
    const link = linked.value;
    if (
        link?.get(battle)?.lifecycle !== "ACTIVE" ||
        link.unbalance.get(battle)?.lifecycle !== "ACTIVE"
    ) {
        return { state: battle, value: null };
    }
    if (module?.type === "X" && source.get(battle)?.lifecycle === "ACTIVE") {
        battle = effects.install(battle, target, wound(target, module.powerPerTile), {
            source,
            scopes: [source, link],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    return { state: battle, value: link.get(battle)?.lifecycle === "ACTIVE" ? link : null };
}

export function stop(battle: State, link: Ref<Pull>, module: Module) {
    if (module?.type === "X") {
        battle = effects.removeMatching(
            battle,
            link.unbalance.host,
            (e) => e.definition.id === rupture,
            "PULL_ENDED",
        );
    }

    return pull.remove(battle, link);
}
