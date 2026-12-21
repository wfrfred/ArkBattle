import type { State as BattleState } from "../../../core/battle/index.js";
import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { install } from "../../../core/effect/index.js";
import { silenceable } from "../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../core/effects/visibility.js";
import { Hooks } from "../../../core/hook.js";
import * as projectiles from "../../../core/projectile/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import { hasSide, type Sided } from "../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    removeHook,
    removing,
    setHook,
    update,
    type RemovingHook,
    type Unit,
} from "../../../core/unit/index.js";
import * as projectileEvent from "../../common/projectiles/event.js";

type Source = Unit & Sided & Offense;

type Launch = (battle: BattleState, source: Source, killer: Ref<Unit> | null) => BattleState;

export function deathProjectile(id: string, launch: Launch): Hooks {
    const onDeath: RemovingHook["invoke"] = (battle, departure) => {
        const { unit } = departure;
        if (departure.reason === "DEATH" && hasSide(unit) && hasOffense(unit)) {
            battle = launch(battle, unit, departure.killer);
        }

        return { state: battle, value: undefined };
    };

    const passive = silenceable({
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/launch`,
                    priority: 0,
                    invoke: onDeath,
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/launch`)),
    });

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const { state } = install(battle, host, passive, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            });

            return { state, value: undefined };
        },
    });
}

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

const lifetime = secondsToTicks(1);

export interface BlastParameters {
    readonly id: string;
    readonly projectileId: string;
    readonly radius: number;
    readonly hit: (
        battle: BattleState,
        source: Ref<Unit>,
        target: Ref<Unit & Vitality>,
        power: number,
    ) => BattleState;
}

export function physicalSplash(attackScale: number): BlastParameters["hit"] {
    return (battle, source, target, power) => {
        const request = createRequest({
            source: null,
            killer: source,
            target,
            attackType: "SPLASH",
            applyWay: "NONE",
            attackHit: null,
            parameters: { type: "PHYSICAL", attack: { power, multiplier: attackScale } },
        });

        return deal(battle, request).state;
    };
}

export function deathBlast({ id, projectileId, radius, hit }: BlastParameters): Hooks {
    const definition: projectiles.Definition<Blast> = {
        id: projectileId,
        onTick: (battle, self) =>
            battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { selector, power } = self.state;
            const eligible = targeting.damage(selector, (rule) => rule === camouflageRestriction);
            const targets = all(battle)
                .filter(eligible(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = hit(battle, ref(selector), target, power);
            }

            return battle;
        },
    };

    return deathProjectile(id, (battle, source) => {
        const created = projectiles.initialize(battle, {
            definition,
            position: source.position,
            side: source.side.value,
            state: {
                selector: source,
                power: resolveAttack(battle, source),
                expiresAt: battle.tick + lifetime,
            },
        });

        return projectileEvent.launch(created.state, created.value, null);
    });
}
