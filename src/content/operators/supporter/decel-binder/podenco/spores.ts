import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, remove, type Effect } from "../../../../../core/effect/index.js";
import { silence, sluggish } from "../../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import type { Range } from "../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import * as units from "../../../../../core/unit/index.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { move } from "../../../../common/projectiles/bolt.js";
import type { Parameters } from "./parameters.js";
import type { Podenco } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Contacts = ReadonlyMap<Ref<units.Unit>, readonly Ref<Effect>[]>;

interface Cloud extends tracking.State {
    readonly owner: Podenco;
    readonly source: Ref<Podenco>;
    readonly power: number;
    readonly expires: number | null;
    readonly contacts: Contacts;
    readonly nextHit: ReadonlyMap<Ref<units.Unit>, number>;
}

const radius: Range = [{ type: "CIRCLE", offset: [0, 0], radius: 0.9 }];
const interval = secondsToTicks(1);

export function spores(skill: Skill) {
    type Definition = tracking.Definition<Cloud, projectiles.Slowable> & {
        readonly eliminatable: true;
    };

    function affect(battle: BattleState, self: projectiles.Projectile<Cloud>) {
        const identity = ref(self);
        const source = self.state.source.get(battle) ?? self.state.owner;
        const candidates = units
            .all(battle)
            .filter(hasTargetable)
            .filter(
                targeting.damage(
                    source,
                    (restriction) => restriction === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(targeting.inRange(self.position, radius))
            .toArray();
        const active = new Set<Ref<units.Unit>>(candidates.map(ref));
        const contacts = new Map(self.state.contacts);
        const nextHit = new Map(self.state.nextHit);

        function commit(state: BattleState): BattleState {
            const current = identity.get(state);

            return current?.lifecycle !== "ACTIVE"
                ? state
                : projectiles.update(state, identity, {
                      state: {
                          ...current.state,
                          contacts: new Map(contacts),
                          nextHit: new Map(nextHit),
                      },
                  });
        }

        for (const [target, effects] of contacts) {
            if (active.has(target)) {
                continue;
            }

            contacts.delete(target);
            battle = commit(battle);

            for (const effect of effects) {
                battle = remove(battle, effect, "LEFT_AREA");
            }
        }

        // Retain the per-target hit cooldown across a brief exit/re-entry.
        for (const [target, tick] of nextHit) {
            if (tick <= battle.tick && !active.has(target)) {
                nextHit.delete(target);
            }
        }
        for (const candidate of candidates) {
            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const target = ref(candidate);
            const initial = target.get(battle);
            if (initial?.lifecycle !== "ACTIVE" || !isAlive(initial)) {
                continue;
            }

            if (!contacts.has(target)) {
                contacts.set(target, []);
                battle = commit(battle);

                for (const definition of [silence, sluggish]) {
                    const receiver = target.get(battle);
                    if (
                        identity.get(battle)?.lifecycle !== "ACTIVE" ||
                        receiver?.lifecycle !== "ACTIVE" ||
                        !isAlive(receiver)
                    ) {
                        break;
                    }

                    const source =
                        self.state.source.get(battle) === undefined ? null : self.state.source;
                    const applied = install(battle, target, definition, {
                        source,
                        scopes: [identity],
                        enabled: true,
                        resistable: false,
                        expiration: { type: "INFINITE" },
                    });
                    battle = applied.state;

                    if (applied.value !== null) {
                        contacts.set(target, [...contacts.get(target)!, applied.value]);
                        battle = commit(battle);
                    }
                }
            }

            const receiver = target.get(battle);
            if (
                (nextHit.get(target) ?? battle.tick) > battle.tick ||
                identity.get(battle)?.lifecycle !== "ACTIVE" ||
                receiver?.lifecycle !== "ACTIVE" ||
                !isAlive(receiver)
            ) {
                continue;
            }

            const liveSource = self.state.source.get(battle);
            const owner = liveSource === undefined ? null : self.state.source;
            nextHit.set(target, battle.tick + interval);
            // Commit recipient accounting before damage can re-enter lifetime teardown.
            battle = commit(battle);
            const request: damage.Request = {
                source: owner,
                killer: owner,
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
                                ? self.state.power
                                : resolveAttack(battle, liveSource),
                        multiplier: skill.attackScale,
                        addition: 0,
                    },
                    penetration: { fixed: 0, proportional: 0 },
                },
            };
            battle = damage.applyDamage(
                request,
                damage.calculateDamage(battle, request, null),
                null,
            ).state;
        }

        return commit(battle);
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
        const owner = source.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const initialized = projectiles.initialize<Cloud, projectiles.Slowable, Definition>(
            battle,
            {
                definition,
                side: owner.definition.classification.side,
                position: owner.position,
                move: { contributions: [] },
                state: {
                    owner,
                    source,
                    target,
                    destination: target.get(battle)?.position ?? fallback,
                    launchedAtTick: battle.tick,
                    power: resolveAttack(battle, owner),
                    expires: null,
                    contacts: new Map(),
                    nextHit: new Map(),
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}
