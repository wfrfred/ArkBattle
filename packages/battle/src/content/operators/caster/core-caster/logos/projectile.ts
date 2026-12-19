import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import type { Side } from "../../../../../core/side.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { getRecovery, hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { candidates } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Logos } from "./unit.js";

type Evolution = NonNullable<Parameters["evolution"]>;

interface Flight extends tracking.FlightState {
    readonly source: Ref<Logos>;
    readonly target: Ref<Unit & Vitality>;
    readonly payload:
        | { readonly type: "TRANSFER"; readonly hp: number }
        | { readonly type: "EVOLUTION"; readonly power: number; readonly talent: Evolution };
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

function hit(battle: BattleState, shot: Flight, type: "ARTS" | "ELEMENTAL", multiplier: number) {
    const { source, target, payload } = shot;
    const unit = source.get(battle);

    const snapshot = payload.type === "TRANSFER" ? payload.hp : payload.power;
    const power =
        payload.type === "EVOLUTION" && unit !== undefined ? resolveAttack(battle, unit) : snapshot;

    return damage.deal(
        battle,
        damage.createRequest({
            source: unit === undefined ? null : source,
            target,
            attackHit: null,
            applyWay: "NONE",
            parameters: {
                type,
                attack: { power, multiplier },
            },
        }),
    ).state;
}

function projectile(id: string, speed: number) {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id,
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(speed),
                projectiles.resolveMoveScale(self),
                secondsToTicks(10),
            );
            battle = projectiles.update(battle, ref(self), {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                },
            });

            return progress.reason === null
                ? battle
                : projectiles.remove(battle, ref(self), progress.reason);
        },
        onEnd(battle, self, reason) {
            const { state } = self;
            const { source, target, payload } = state;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target);

            if (payload.type === "TRANSFER") {
                return hit(battle, state, "ARTS", 1);
            }

            const evolution = payload.talent;
            if (evolution.sluggishTicks > 0) {
                battle = effects.install(battle, target, sluggish, {
                    source,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: effects.duration(evolution.sluggishTicks),
                }).state;
            }

            battle = hit(battle, state, "ARTS", evolution.scale);
            const victim = target.get(battle);

            return evolution.elementalScale > 0 &&
                victim !== undefined &&
                hasElemental(victim) &&
                getRecovery(victim)?.type === "NECROSIS" &&
                canReceiveHp(battle, target)
                ? hit(battle, state, "ELEMENTAL", evolution.elementalScale)
                : battle;
        },
    };

    return definition;
}

const talentShot = projectile("projectile_chr_logos_t", 8);
const transferShot = projectile("projectile_chr_logos_s1_2", 3);

function launch(battle: BattleState, position: WorldPosition, side: Side, state: Flight) {
    const definition = state.payload.type === "TRANSFER" ? transferShot : talentShot;
    const shot = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
        definition,
        move: { contributions: [] },
        position,
        side,
        state,
    });

    return projectileEvent.launch(shot.state, shot.value, state.source);
}

export function transfer(
    battle: BattleState,
    source: Ref<Logos>,
    position: WorldPosition,
    power: number,
) {
    const unit = source.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const selected = rng.sample(battle, candidates(battle, unit), 1);
    const target = selected.value[0];

    return target === undefined
        ? selected.state
        : launch(selected.state, position, unit.side.value, {
              source,
              target: ref(target),
              payload: { type: "TRANSFER", hp: power },
              destination: target.position,
              elapsedTicks: 0,
          });
}

export function trigger(battle: BattleState, source: Ref<Logos>, evolution: Evolution | null) {
    if (evolution === null) {
        return battle;
    }

    const rolled = rng.chance(battle, evolution.probability);
    if (!rolled.value) {
        return rolled.state;
    }

    battle = rolled.state;

    for (let i = 0; i < evolution.count; i++) {
        const unit = source.get(battle);
        if (unit?.lifecycle !== "ACTIVE") {
            break;
        }

        const selected = rng.sample(battle, candidates(battle, unit), 1);
        battle = selected.state;
        const target = selected.value[0];
        if (target === undefined) {
            break;
        }

        const { position, side } = unit;
        const shot: Flight = {
            source,
            target: ref(target),
            payload: { type: "EVOLUTION", power: resolveAttack(battle, unit), talent: evolution },
            destination: target.position,
            elapsedTicks: 0,
        };
        const delay = rng.next(battle);
        const ticks = secondsToTicks(delay.value * 0.3);
        const pending: effects.Definition<Flight, null> = {
            id: "logos/pending-projectile",
            group: null,
            initialize: () => shot,
            onEnd: (state, self, reason) =>
                reason === "EXPIRED" ? launch(state, position, side.value, self.state) : state,
        };
        battle =
            ticks === 0
                ? launch(delay.state, position, side.value, shot)
                : effects.install(delay.state, null, pending, {
                      source,
                      scopes: [],
                      enabled: true,
                      durable: true,
                      resistable: false,
                      expiration: { type: "DEADLINE", tick: battle.tick + ticks },
                  }).state;
    }

    return battle;
}
