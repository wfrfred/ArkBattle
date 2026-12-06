import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import * as modifier from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import {
    install,
    type Definition as EffectDefinition,
} from "../../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import type { Lifetime } from "../../../../../../core/lifetime/index.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import { hasLayer } from "../../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../../core/unit/index.js";
import * as hits from "../../../../../common/projectiles/hit.js";
import type * as tracking from "../../../../../common/projectiles/tracking.js";
import type { Ignition } from "../parameters.js";
import { move } from "../../../../../common/projectiles/bolt.js";
import type { Eyjafjalla } from "../unit.js";

type Target = Unit & vitality.Vitality;

interface State extends tracking.State, hits.State {
    readonly target: Ref<Target>;
    readonly source: Ref<Eyjafjalla>;
    readonly selectionSource: Eyjafjalla;
    readonly cachedAttack: number;
    readonly elapsedTicks: number;
    readonly reached: boolean;
    readonly sourcePartition: Ref<Lifetime>;
}

type Projectile = tracking.Definition<State, projectiles.Slowable> & {
    readonly eliminatable: true;
};

function resistanceReduction(
    ratio: number,
    sourcePartition: Ref<Lifetime>,
): EffectDefinition<object, Target> {
    return {
        id: "amgoat_s_2",
        group: {
            id: "amgoat_s_2",
            type: "DEFAULT",
            priority: -1,
            partition: () => sourcePartition,
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("resistance", {
                    id: `effect/${self.id}/resistance`,
                    group: null,
                    value: [modifier.create({ finalScaler: 1 + ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("resistance", `effect/${self.id}/resistance`),
            ),
    };
}

export function createProjectile(skill: Ignition, penetration: number): Projectile {
    function deal(
        battle: BattleState,
        self: projectiles.Projectile<State>,
        target: Target,
        extra: boolean,
    ) {
        const { source: sourceRef, cachedAttack } = self.state;
        const attacker = sourceRef.get(battle);
        if (extra && attacker === undefined) {
            return battle;
        }

        const request = damage.createRequest({
            source: attacker === undefined ? null : sourceRef,
            target: ref(target),
            applyWay: "RANGED",
            parameters: {
                type: "ARTS",
                attack: {
                    power: attacker === undefined ? cachedAttack : resolveAttack(battle, attacker),
                    multiplier: extra ? skill.secondaryAttackScale : skill.attackScale,
                },
                penetration: { fixed: attacker === undefined ? 0 : penetration },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    }

    function hitMain(battle: BattleState, self: projectiles.Projectile<State>) {
        return hits.traceTargetOnce(battle, self, (state, current, target) => {
            const targetRef = ref(target);
            const source = current.state.source;
            const reduction = resistanceReduction(
                skill.resistanceMultiplier,
                current.state.sourcePartition,
            );
            state = install(state, targetRef, reduction, {
                source: source.get(state) === undefined ? null : source,
                scopes: [],
                resistable: false,
                expiration: { type: "DEADLINE", tick: state.tick + skill.debuffTicks },
                enabled: true,
            }).state;
            const receiver = targetRef.get(state);

            return receiver?.lifecycle === "ACTIVE" && vitality.isAlive(receiver)
                ? deal(state, current, receiver, false)
                : state;
        });
    }

    function splash(battle: BattleState, self: projectiles.Projectile<State>) {
        if (self.state.reached) {
            return battle;
        }

        const position = self.state.target.get(battle)?.position ?? self.position;
        battle = projectiles.update(battle, ref(self), {
            position,
            state: { ...self.state, reached: true },
        });
        const arrived = ref(self).get(battle)!;
        const source = arrived.state.source.get(battle) ?? arrived.state.selectionSource;
        const nearby = all(battle)
            .filter(hasTargetable)
            .filter(
                targeting.damage(
                    source,
                    (restriction) => restriction === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(
                targeting.inRange(arrived.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: 1.5 },
                ]),
            )
            .map(ref)
            .toArray();

        for (const targetRef of nearby) {
            const current = ref(self).get(battle);
            if (current?.lifecycle !== self.lifecycle) {
                return battle;
            }

            const target = targetRef.get(battle);
            if (target?.lifecycle !== "ACTIVE" || !vitality.isAlive(target)) {
                continue;
            }

            battle =
                targetRef === current.state.target
                    ? hitMain(battle, current)
                    : deal(battle, current, target, false);
        }

        return battle;
    }

    return {
        id: "projectile_amgoat_s2",
        tracking: true,
        eliminatable: true,
        onTick(battle, self) {
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= secondsToTicks(10)) {
                battle = projectiles.update(battle, ref(self), {
                    state: { ...self.state, elapsedTicks },
                });

                return projectiles.remove(battle, ref(self), "EXPIRED");
            }

            const moved = move(battle, self, perSecondToPerTick(10), delta);
            battle = projectiles.update(battle, ref(self), {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            if (!moved.reached) {
                return battle;
            }

            battle = splash(battle, ref(self).get(battle)!);

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? projectiles.remove(battle, ref(self), "ARRIVED")
                : battle;
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED") {
                return battle;
            }

            battle = hitMain(battle, self);
            const target = self.state.target.get(battle);
            if (target?.lifecycle === "ACTIVE" && vitality.isAlive(target)) {
                battle = deal(battle, self, target, true);
            }

            return splash(battle, ref(self).get(battle)!);
        },
    };
}

export function launch(
    battle: BattleState,
    host: Ref<Eyjafjalla>,
    targetRef: Ref<Unit>,
    projectile: Projectile,
) {
    const source = host.get(battle);
    const target = targetRef.get(battle);
    if (
        source === undefined ||
        target?.lifecycle !== "ACTIVE" ||
        !vitality.hasVitality(target) ||
        !vitality.isAlive(target)
    ) {
        return battle;
    }

    const initialized = projectiles.initialize<State, projectiles.Slowable, Projectile>(battle, {
        move: { contributions: [] },
        definition: projectile,
        side: source.definition.classification.side,
        position: source.position,
        state: {
            source: host,
            target: ref(target),
            destination: target.position,
            selectionSource: source,
            cachedAttack: resolveAttack(battle, source),
            elapsedTicks: 0,
            reached: false,
            sourcePartition: cardForUnit(battle, host) ?? host,
            hitAttempted: false,
            launchedAtTick: battle.tick,
        },
    });

    return projectiles.add(initialized.state, initialized.value);
}
