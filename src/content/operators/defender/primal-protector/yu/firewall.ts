import type { State as BattleState } from "../../../../../core/battle/index.js";
import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { hasSide, side } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { burn } from "./hospitality.js";

export function cooperation(host: Ref<Unit>, origin: TilePosition, forward: Vec2, ratio: number) {
    const ahead = (unit: Unit) =>
        Vec2.dot(Vec2.sub(World.toTile(unit.position), origin), forward) > 0;

    function crossfire(id: string): ReceivingHook {
        return {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                if (
                    context.type !== "DAMAGE" ||
                    context.basis.type !== "ARTS" ||
                    context.request.nature === "LOSS"
                ) {
                    return { state: battle, value: pending };
                }

                const { source, target } = context.request;
                const attacker = source?.get(battle);
                const victim = target.get(battle);
                if (
                    attacker !== undefined &&
                    source !== host &&
                    hasSide(attacker) &&
                    attacker.side.value !== "ENEMY" &&
                    victim !== undefined &&
                    side("ENEMY")(victim) &&
                    isPresent(victim) &&
                    ahead(attacker) !== ahead(victim)
                ) {
                    battle = burn(battle, host, victim, ratio);
                }

                return { state: battle, value: pending };
            },
        };
    }

    const child: effects.Definition<object, Unit & Vitality> = {
        id: "yu/crossfire",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(receiving, crossfire(`@effect/${self.id}/crossfire`)),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(receiving, `@effect/${self.id}/crossfire`)),
    };

    return contactAura(
        "yu/cooperation",
        child,
        (battle) =>
            all(battle)
                .filter(side("ENEMY"))
                .filter(living)
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inCategories(["DEFAULT", "DEVICE", "OBSTACLE"])),
        (_battle, _source, target): target is Unit & Vitality =>
            living(target) && side("ENEMY")(target),
    );
}

type Contacts = ReadonlySet<Ref<projectiles.Projectile & projectiles.Eliminatable>>;

export function firewall(
    origin: TilePosition,
    forward: Vec2,
    probability: number,
): effects.Definition<Contacts, Unit> {
    const center = Vec2.add(origin, Vec2.scale(forward, 0.5));

    function sample(battle: BattleState, self: effects.Effect<Contacts, Unit>) {
        const contacts = new Set(
            projectiles
                .all(battle)
                .filter(projectiles.hasEliminatable)
                .filter(
                    (shot) =>
                        shot.lifecycle === "ACTIVE" &&
                        shot.side === "ENEMY" &&
                        Math.abs(Vec2.dot(Vec2.sub(shot.position, center), forward)) <= 0.15,
                )
                .map(ref),
        );
        const wall = ref(self);
        battle = effects.setState(battle, wall, contacts);

        for (const shot of contacts) {
            if (wall.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (self.state.has(shot) || shot.get(battle)?.lifecycle !== "ACTIVE") {
                continue;
            }

            const roll = chance(battle, probability);
            battle = roll.value ? projectiles.remove(roll.state, shot, "ELIMINATED") : roll.state;
        }

        return battle;
    }

    return {
        id: "yu/firewall",
        group: null,
        initialize: () => new Set(),
        onEnable: sample,
        onTick: sample,
    };
}
