import type { AttackHit } from "../../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as projectile from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../../common/projectiles/event.js";
import * as arrivalPulse from "../../../../../common/projectiles/arrival-pulse.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import { areaTargets } from "../../targeting.js";
import type { Parameters } from "../parameters.js";
import { sluggishAttachment } from "../talent.js";
import type { Greyy2 } from "../unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = Unit & Vitality;

interface ShotState extends tracking.FlightState {
    readonly target: Ref<Target>;
    readonly source: Ref<Greyy2>;
    readonly selectionSource: Greyy2;
    readonly attack: number;
    readonly attackHit: AttackHit;
    readonly window: arrivalPulse.Window | null;
}

type Definition = projectile.Definition<ShotState, projectile.Slowable> &
    projectile.Eliminatable["definition"];

const speed = perSecondToPerTick(8);
const flightTicks = secondsToTicks(20);
const radius = 1;

export function launcher(skill: Skill) {
    const attach = sluggishAttachment(skill);

    function pulse(battle: BattleState, self: projectile.Projectile<ShotState>) {
        const { source, selectionSource, attack } = self.state;
        const targets = areaTargets(
            battle,
            source.get(battle) ?? selectionSource,
            self.position,
            radius,
            false,
        );

        for (const target of targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            battle = attach(battle, source, target, self.state.attackHit);

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            const owner = source.get(battle);
            const request = damage.createRequest({
                attackHit: self.state.attackHit,
                source: owner === undefined ? null : source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: owner === undefined ? attack : resolveAttack(battle, owner),
                        multiplier: skill.scale,
                    },
                },
            });
            battle = damage.deal(battle, request).state;
        }

        return battle;
    }

    const definition: Definition = {
        id: "projectile_chr_greyy2_s2",
        eliminatable: true,
        target: (_battle, self) => (self.state.window === null ? self.state.target : null),
        onTick(battle, self) {
            const identity = ref(self);
            let position = self.position;
            let state = self.state;
            if (state.window === null) {
                const progress = tracking.advance(
                    battle,
                    self,
                    speed,
                    projectile.resolveMoveScale(self),
                    flightTicks,
                );
                if (progress.reason === "EXPIRED") {
                    return projectile.remove(battle, identity, "EXPIRED");
                }

                position = progress.position;
                const window =
                    progress.reason === "ARRIVED"
                        ? arrivalPulse.begin(battle.tick, skill.durationTicks)
                        : null;
                state = {
                    ...state,
                    elapsedTicks: progress.elapsedTicks,
                    destination: progress.destination,
                    window,
                };

                if (window === null) {
                    return projectile.update(battle, identity, { position, state });
                }

                battle = projectileEvent.impact(battle, self, null, position);
            }

            const progress = arrivalPulse.advance(state.window!, battle.tick, skill.intervalTicks);

            switch (progress.type) {
                case "EXPIRED":
                    return projectile.remove(battle, identity, "EXPIRED");

                case "WAIT":
                    return battle;

                case "PULSE":
                    battle = projectile.update(battle, identity, {
                        position,
                        state: { ...state, window: progress.window },
                    });

                    return pulse(battle, identity.get(battle)!);
            }
        },
    };

    return (battle: BattleState, host: Ref<Greyy2>, target: Ref<Target>, attackHit: AttackHit) => {
        const source = host.get(battle);
        const victim = target.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            victim?.lifecycle !== "ACTIVE" ||
            !canReceiveHp(battle, target)
        ) {
            return battle;
        }

        const result = projectile.initialize<ShotState, projectile.Slowable, Definition>(battle, {
            definition,
            move: { contributions: [] },
            side: source.side.value,
            position: source.position,
            state: {
                target,
                source: host,
                selectionSource: source,
                attackHit,
                attack: resolveAttack(battle, source),
                destination: victim.position,
                elapsedTicks: 0,
                window: null,
            },
        });

        return projectileEvent.launch(result.state, result.value, host);
    };
}
