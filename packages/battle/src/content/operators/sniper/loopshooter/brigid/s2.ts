import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { behavior, slot, timing } from "../attack.js";
import * as flight from "../projectile.js";
import { eligible } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Brigid } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function valid(battle: BattleState, snapshot: flight.Snapshot, target: Ref<flight.Target>) {
    const owner = snapshot.source.get(battle) ?? snapshot.selectionSource;

    return eligible(battle, owner).some((candidate) => ref(candidate) === target);
}

interface Cut {
    readonly snapshot: flight.Snapshot | null;
    readonly nextPulse: number;
}

function cutting(skill: Skill) {
    const definition: effects.Definition<Cut, flight.Target> = {
        id: "brigid/cut",
        group: null,
        initialize: () => ({ snapshot: null, nextPulse: 0 }),
        onTick(battle, self) {
            const { snapshot, nextPulse } = self.state;
            if (snapshot === null || battle.tick < nextPulse) {
                return battle;
            }

            if (!valid(battle, snapshot, self.ref.host)) {
                return effects.remove(battle, ref(self), "EXPLICIT");
            }

            // Keep the fractional phase, rather than rounding each interval to eight ticks.
            battle = effects.setState(battle, ref(self), {
                snapshot,
                nextPulse: nextPulse + skill.cutInterval,
            });

            return flight.output(battle, snapshot, self.ref.host, skill.cutScale, null);
        },
    };

    return (battle: BattleState, snapshot: flight.Snapshot, target: Ref<flight.Target>) => {
        const installed = effects.install(battle, target, definition, {
            source: snapshot.source,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + skill.cutTicks },
        });
        const effect =
            installed.value === null
                ? undefined
                : effects.get(installed.state, installed.value, definition);

        return effect === undefined || effect.lifecycle === "ENDING"
            ? installed.state
            : effects.setState(installed.state, ref(effect), {
                  snapshot,
                  nextPulse: battle.tick + skill.cutInterval,
              });
    };
}

interface Pausing extends flight.Flight {
    readonly phase: "OUTBOUND" | "PAUSE" | "RETURN";
    readonly pauseUntil: number;
}

function launcher(skill: Skill) {
    const attachCut = cutting(skill);
    const definition: flight.Definition<Pausing> = {
        id: "projectile_chr_brigid_s2",
        eliminatable: true,
        target: (_battle, { state }) => (state.phase === "RETURN" ? state.source : state.target),
        onTick(battle, self) {
            const identity = ref(self);
            battle = flight.advanceAge(battle, self, secondsToTicks(10));
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const { state } = current;
            if (state.phase === "RETURN") {
                return flight.returnToSource(battle, current);
            }
            if (state.phase === "PAUSE") {
                if (!valid(battle, state, state.target) || battle.tick >= state.pauseUntil) {
                    return projectiles.update(battle, identity, {
                        state: { ...state, phase: "RETURN" },
                    });
                }

                return projectiles.update(battle, identity, {
                    position: state.target.get(battle)!.position,
                });
            }

            const progress = flight.fly(battle, current, flight.outboundSpeed);
            battle = progress.state;

            if (!progress.reached) {
                return battle;
            }

            const arrived = identity.get(battle)!;
            const validTarget = valid(battle, state, state.target);
            battle = projectiles.update(battle, identity, {
                state: {
                    ...arrived.state,
                    phase: validTarget ? "PAUSE" : "RETURN",
                    pauseUntil: battle.tick + skill.pauseTicks,
                },
            });

            if (!validTarget) {
                return battle;
            }

            battle = projectileEvent.impact(battle, arrived, state.target);
            battle = attachCut(battle, state, state.target);

            if (!valid(battle, state, state.target)) {
                return battle;
            }

            battle = effects.install(battle, state.target, sluggish, {
                source: state.source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: effects.duration(skill.sluggishTicks),
            }).state;

            return flight.output(battle, state, state.target, 1, state.attackHit);
        },
        onEnd: flight.release,
    };

    return flight.launch<Pausing>(definition, (base) => ({
        ...base,
        phase: "OUTBOUND",
        pauseUntil: 0,
    }));
}

export function createS2(skill: Skill) {
    const normal = createPrepared<object, object, Brigid>({
        ...slot,
        ...behavior<Brigid>(timing(12), flight.normalProjectile("projectile_chr_brigid"), "LOCKED"),
    });
    const special = createPrepared<object, object, Brigid>({
        ...slot,
        id: "brigid/s2-attack",
        ...behavior<Brigid>(timing(10), launcher(skill), "RESELECT"),
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) =>
                resetAttack(
                    update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id: skill.id,
                            group: null,
                            value: [modifier({ multiplier: skill.attack })],
                        }),
                    ),
                    host,
                    special,
                ),
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    } satisfies SkillDefinition<object, object, Brigid>;

    const select: NonNullable<Brigid["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? special.id : normal.id],
    });

    return { action: { definitions: [normal, special], select }, skill: definition };
}
