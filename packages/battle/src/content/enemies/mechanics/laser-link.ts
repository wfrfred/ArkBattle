import type { Result, State as BattleState } from "../../../core/battle/index.js";
import { inConvexRegion } from "../../../core/battle/targeting/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import * as effects from "../../../core/effect/index.js";
import * as projectiles from "../../../core/projectile/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../core/unit/capability/presence/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";
import { contactAura } from "../../common/aura.js";
import { launch } from "../../common/projectiles/event.js";

function boundary(start: Vec2, end: Vec2, width: number) {
    const [x, y] = Vec2.sub(end, start);
    const length = Math.hypot(x, y);
    if (length === 0) {
        return [];
    }

    const normal = Vec2.scale([-y, x], width / (2 * length));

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

interface Link {
    readonly id: string;
    readonly projectileId: string;
    readonly width: number;
    readonly updateTicks: number;
}

export function connect<S extends object, T extends object>(
    battle: BattleState,
    owner: Unit & Sided,
    endpoint: Ref<Unit>,
    link: Link,
    contact: effects.Definition<S, Unit & T>,
    eligible: (battle: BattleState, source: Unit & Sided, target: Unit) => target is Unit & T,
): Result<Ref<effects.Effect> | null> {
    const host = ref(owner);
    const source = host.get(battle);
    const anchor = endpoint.get(battle);
    if (source?.lifecycle !== "ACTIVE" || anchor?.lifecycle !== "ACTIVE" || !isPresent(anchor)) {
        return { state: battle, value: null };
    }

    const { width, updateTicks } = link;
    const ray: projectiles.Definition<Ray> = {
        id: link.projectileId,
        target: () => endpoint,
        onTick(battle, self) {
            const source = host.get(battle);
            const target = endpoint.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                target?.lifecycle !== "ACTIVE" ||
                !isPresent(target)
            ) {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }
            if (battle.tick < self.state.updateAt) {
                return battle;
            }

            return projectiles.update(battle, ref(self), {
                position: source.position,
                state: {
                    boundary: boundary(source.position, target.position, width),
                    updateAt: battle.tick + updateTicks,
                },
            });
        },
    };
    const created = projectiles.initialize(battle, {
        definition: ray,
        side: source.side.value,
        position: source.position,
        state: {
            boundary: boundary(source.position, anchor.position, width),
            updateAt: battle.tick + updateTicks,
        },
    });
    const projectile = ref(created.value);
    const aura = contactAura(
        link.id,
        contact,
        (battle) => {
            const current = projectile.get(battle);

            return current?.lifecycle === "ACTIVE"
                ? all(battle).filter(inConvexRegion(current.state.boundary))
                : [];
        },
        eligible,
    );

    const installed = effects.install(
        launch(created.state, created.value, host),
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
            scopes: [endpoint, projectile],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        },
    );

    return installed.value === null ? { state: battle, value: null } : installed;
}
