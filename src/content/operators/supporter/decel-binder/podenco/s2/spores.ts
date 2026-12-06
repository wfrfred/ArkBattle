import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { diff } from "../../../../../../core/common/collection/diff.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { install, remove, type Effect } from "../../../../../../core/effect/index.js";
import { silence, sluggish } from "../../../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import type { Range } from "../../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import { hasLayer } from "../../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { isAlive, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { hasTargetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import * as units from "../../../../../../core/unit/index.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import { move } from "../../../../../common/projectiles/bolt.js";
import type { Parameters } from "../parameters.js";
import type { Podenco } from "../unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = units.Unit & Vitality;

type Contacts = ReadonlyMap<Ref<Target>, readonly Ref<Effect>[]>;

interface Cloud extends tracking.State {
    readonly launchSource: Podenco;
    readonly source: Ref<Podenco>;
    readonly launchAttack: number;
    readonly expires: number | null;
    readonly contacts: Contacts;
    readonly nextHit: ReadonlyMap<Ref<Target>, number>;
}

const radius: Range = [{ type: "CIRCLE", offset: [0, 0], radius: 0.9 }];
const interval = secondsToTicks(1);

export function spores(skill: Skill) {
    type Definition = tracking.Definition<Cloud, projectiles.Slowable> & {
        readonly eliminatable: true;
    };

    function installContact(
        battle: BattleState,
        self: projectiles.Projectile<Cloud>,
        target: Ref<Target>,
    ): BattleState {
        const identity = ref(self);
        let effects: readonly Ref<Effect>[] = [];
        battle = projectiles.update(battle, identity, {
            state: { ...self.state, contacts: new Map(self.state.contacts).set(target, effects) },
        });

        for (const definition of [silence, sluggish]) {
            const receiver = target.get(battle);
            if (
                identity.get(battle)?.lifecycle !== "ACTIVE" ||
                receiver?.lifecycle !== "ACTIVE" ||
                !isAlive(receiver)
            ) {
                break;
            }

            const effectSource =
                self.state.source.get(battle) === undefined ? null : self.state.source;
            const applied = install(battle, target, definition, {
                source: effectSource,
                scopes: [identity],
                enabled: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });
            battle = applied.state;
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            if (applied.value !== null) {
                effects = [...effects, applied.value];
                battle = projectiles.update(battle, identity, {
                    state: {
                        ...current.state,
                        contacts: new Map(current.state.contacts).set(target, effects),
                    },
                });
            }
        }

        return battle;
    }

    function hit(
        battle: BattleState,
        identity: Ref<projectiles.Projectile<Cloud>>,
        target: Ref<Target>,
    ): BattleState {
        const current = identity.get(battle);
        const receiver = target.get(battle);
        if (
            current?.lifecycle !== "ACTIVE" ||
            (current.state.nextHit.get(target) ?? battle.tick) > battle.tick ||
            receiver?.lifecycle !== "ACTIVE" ||
            !isAlive(receiver)
        ) {
            return battle;
        }

        const liveSource = current.state.source.get(battle);
        const damageSource = liveSource === undefined ? null : current.state.source;
        // Commit recipient accounting before damage can re-enter lifetime teardown.
        battle = projectiles.update(battle, identity, {
            state: {
                ...current.state,
                nextHit: new Map(current.state.nextHit).set(target, battle.tick + interval),
            },
        });
        const request: damage.Request = {
            source: damageSource,
            killer: damageSource,
            target,
            attackType: "BUFF",
            applyWay: "RANGED",
            hitRecovery: true,
            nature: "DAMAGE",
            parameters: {
                type: "ARTS",
                attack: {
                    power:
                        liveSource === undefined
                            ? current.state.launchAttack
                            : resolveAttack(battle, liveSource),
                    multiplier: skill.attackScale,
                    addition: 0,
                },
                penetration: { fixed: 0, proportional: 0 },
            },
        };

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    }

    function affect(battle: BattleState, self: projectiles.Projectile<Cloud>) {
        const identity = ref(self);
        const targetingSource = self.state.source.get(battle) ?? self.state.launchSource;
        const candidates = units
            .all(battle)
            .filter(hasTargetable)
            .filter(
                targeting.damage(
                    targetingSource,
                    (restriction) => restriction === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(targeting.inRange(self.position, radius))
            .map(ref)
            .toArray();
        const { removed, added } = diff(self.state.contacts.keys(), candidates);

        for (const target of removed) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const effects = current.state.contacts.get(target);
            if (effects === undefined) {
                continue;
            }

            const contacts = new Map(current.state.contacts);
            contacts.delete(target);
            battle = projectiles.update(battle, identity, {
                state: { ...current.state, contacts },
            });

            for (const effect of effects) {
                battle = remove(battle, effect, "LEFT_AREA");
            }
        }

        const current = identity.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        // Retain the per-target hit cooldown across a brief exit/re-entry.
        const active = new Set<Ref<Target>>(candidates);
        const nextHit = new Map(current.state.nextHit);

        for (const [target, tick] of nextHit) {
            if (tick <= battle.tick && !active.has(target)) {
                nextHit.delete(target);
            }
        }
        if (nextHit.size !== current.state.nextHit.size) {
            battle = projectiles.update(battle, identity, {
                state: { ...current.state, nextHit },
            });
        }

        const entering = new Set(added);

        // Install and damage in candidate order: earlier hits can affect later contacts.
        for (const target of candidates) {
            const cloud = identity.get(battle);
            if (cloud?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !isAlive(receiver)) {
                continue;
            }

            if (entering.has(target)) {
                battle = installContact(battle, cloud, target);
            }

            battle = hit(battle, identity, target);
        }

        return battle;
    }

    const definition: Definition = {
        id: "projectile_chr_podego_s2",
        tracking: true,
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.expires !== null) {
                return battle.tick >= self.state.expires
                    ? projectiles.remove(battle, identity, "EXPIRED")
                    : affect(battle, self);
            }

            const moved = move(
                battle,
                self,
                perSecondToPerTick(10),
                projectiles.resolveMoveScale(self),
            );
            if (!moved.reached && battle.tick < self.state.launchedAtTick + secondsToTicks(10)) {
                return projectiles.update(battle, identity, {
                    position: moved.position,
                    state: { ...self.state, destination: moved.destination },
                });
            }

            battle = projectiles.update(battle, identity, {
                position: moved.destination,
                state: {
                    ...self.state,
                    destination: moved.destination,
                    expires: battle.tick + skill.durationTicks,
                },
            });

            return affect(battle, identity.get(battle)!);
        },
    };

    return (
        battle: BattleState,
        source: Ref<Podenco>,
        target: Ref<units.Unit>,
        fallback: WorldPosition,
    ) => {
        const launchSource = source.get(battle);
        if (launchSource?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const initialized = projectiles.initialize<Cloud, projectiles.Slowable, Definition>(
            battle,
            {
                definition,
                side: launchSource.definition.classification.side,
                position: launchSource.position,
                move: { contributions: [] },
                state: {
                    launchSource,
                    source,
                    target,
                    destination: target.get(battle)?.position ?? fallback,
                    launchedAtTick: battle.tick,
                    launchAttack: resolveAttack(battle, launchSource),
                    expires: null,
                    contacts: new Map(),
                    nextHit: new Map(),
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}
