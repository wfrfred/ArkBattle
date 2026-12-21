import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasProfession } from "../../../../core/unit/capability/classification/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { launch } from "../../../common/projectiles/event.js";
import type { Enhanced } from "./parameters.js";
import type { SimulatedHunter } from "./unit.js";

function boundary(start: Vec2, end: Vec2) {
    const [x, y] = Vec2.sub(end, start);
    const length = Math.hypot(x, y);
    if (length === 0) {
        return [];
    }

    const normal = Vec2.scale([-y, x], 0.25 / length);

    return [
        Vec2.add(start, normal),
        Vec2.add(end, normal),
        Vec2.sub(end, normal),
        Vec2.sub(start, normal),
    ];
}

interface Ray {
    readonly boundary: readonly Vec2[];
    readonly updateAt: number;
}

export function link(
    battle: BattleState,
    owner: SimulatedHunter,
    spring: Ref<Unit>,
    skill: Enhanced["line"],
) {
    const host = ref(owner);
    const anchor = spring.get(battle)!;
    const interval = secondsToTicks(0.3);
    const ray: projectiles.Definition<Ray> = {
        id: "projectile_enemy_achunt_ray",
        target: () => spring,
        onTick(battle, self) {
            const hunter = host.get(battle);
            const target = spring.get(battle);
            if (!hunter || !target) {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }
            if (battle.tick < self.state.updateAt) {
                return battle;
            }

            return projectiles.update(battle, ref(self), {
                position: hunter.position,
                state: {
                    boundary: boundary(hunter.position, target.position),
                    updateAt: battle.tick + interval,
                },
            });
        },
    };
    const created = projectiles.initialize(battle, {
        definition: ray,
        side: owner.side.value,
        position: owner.position,
        state: {
            boundary: boundary(owner.position, anchor.position),
            updateAt: battle.tick + interval,
        },
    });
    const projectile = ref(created.value);
    battle = launch(created.state, created.value, host);

    const hit: effects.Definition<{ startedAt: number }, Unit & Vitality> = {
        id: "simulated-hunter/line-damage",
        group: { id: "achunt_line_damage", type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({ startedAt: battle.tick }),
        onInstall(battle, self) {
            const previous = effects
                .forHost(battle, self.ref.host)
                .find(
                    (other) =>
                        other.definition.id === self.definition.id && other.lifecycle === "ACTIVE",
                );
            const state = previous?.state;

            return state && "startedAt" in state && typeof state.startedAt === "number"
                ? effects.setState(battle, ref(self), { startedAt: state.startedAt })
                : battle;
        },
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.startedAt;
            if (elapsed === 0 || elapsed % skill.intervalTicks !== 0) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: { type: "PHYSICAL", attack: { power: skill.power } },
                }),
            ).state;
        },
    };

    const aura = contactAura(
        "simulated-hunter/line",
        hit,
        (battle) =>
            all(battle).filter(targeting.inConvexRegion(projectile.get(battle)!.state.boundary)),
        (battle, source: SimulatedHunter, target): target is Unit & Vitality =>
            targeting.damage(source, () => true)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TRAP",
    );

    return effects.install(
        battle,
        host,
        {
            ...aura,
            onEnd: (battle) =>
                projectile.get(battle)?.lifecycle === "ACTIVE"
                    ? projectiles.remove(battle, projectile, "EXPLICIT")
                    : battle,
        },
        {
            source: host,
            scopes: [spring, projectile],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        },
    ).state;
}
