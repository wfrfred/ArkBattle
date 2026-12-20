import { releaseFromWave } from "../../../../core/battle/schedule/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { stunImmunity } from "../../../../core/effects/abnormal/index.js";
import {
    invincible,
    shelter,
    unbalanceImmunity,
} from "../../../../core/effects/protection/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { compose, optional, ref, update } from "../../../../core/unit/index.js";
import { mode } from "../../../common/mode.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { selectBlocker, selectRangedTarget } from "../../common/targeting.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { installPhase, rebirth } from "../../mechanics/rebirth.js";
import { canCall, passive, passiveId, wildCalling } from "./calling.js";
import { candidates, fearAura, fearCage } from "./fear.js";
import type { Parameters } from "./parameters.js";

export type Zaaro = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<Zaaro> &
    actions.ActionCapability<Zaaro>;

export type Definition = Zaaro["definition"];

const attack = createPrepared<{ second: boolean }, object, Zaaro>({
    id: "normal-attack",
    normalAttack: true,
    applyWay: "MELEE",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: { second: false } }),
    prepare(battle, host, self) {
        const source = host.get(battle)!;
        const { second } = self.state;
        const targets =
            second && source.blockable.relation === null
                ? selectRangedTarget(battle, source, 1.25, ["GROUND"])
                : selectBlocker(battle, source);

        return {
            state: battle,
            value: {
                targets,
                data: {},
                hitType: "PHYSICAL",
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    minScale: 0.1,
                    maxScale: second ? null : 1,
                    durationTicks: second ? 60 : 43,
                    triggers: second
                        ? [
                              { type: "RELEASE", offsetTicks: 19 },
                              { type: "OUTPUT", offsetTicks: 28 },
                          ]
                        : [{ type: "RELEASE", offsetTicks: 14 }],
                },
            },
        };
    },
    onStart: faceTarget,
    output: meleeOutput("PHYSICAL"),
});

export function create(p: Parameters): Definition {
    const cage = fearCage(p);
    const calling = wildCalling(p.calling);
    const form: effects.Definition<object, Zaaro> = {
        id: "zaaro/first-form",
        group: null,
        initialize: () => ({}),
    };
    const first = effects.composeEffect(form, [stunImmunity, shelter(p.damageResistanceRatio)]);
    const transition = rebirth({
        ticks: p.rebirthTicks,
        ratio: 1,
        rechargeRatio: 1,
        retain: (effect) => effect.definition.id === passiveId,
        onStart(battle, host, scope) {
            for (const unit of battle.schedule.waiting.wave) {
                battle = releaseFromWave(battle, unit);
            }

            return effects.install(battle, host, fearAura, {
                source: host,
                scopes: [scope],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
        onReturn(battle, host) {
            const programs = host.get(battle)!.action.actions;
            battle = actions.setState(battle, ref(programs.get(attack)!), { second: true });
            const periodTicks = p.calling.initialTicks;
            battle = actions.setCooldown(battle, ref(programs.get(calling)!), {
                periodTicks,
                readyAtTick: battle.tick + periodTicks,
            });
            const id = "zaaro/second-form";
            battle = update(
                battle,
                host,
                compose(
                    optional(
                        hasOffense,
                        setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: p.attackBonus })],
                        }),
                    ),
                    actions.setIntervalContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: p.intervalChange * TICKS_PER_SECOND })],
                    }),
                ),
            );
            battle = installPhase(battle, host, invincible, p.invincibleTicks).state;

            return passive(battle, host, p.passiveSp);
        },
    });

    return {
        ...baseUnit(p),
        ...mode<Zaaro>((_battle, self) =>
            self.action.actions.get(attack)!.state.second ? "M2" : "M1",
        ),
        hooks: innateImmunities(p.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(transition),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(p.moveSpeedPerSecond),
        shiftable: standardShiftable(p.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "FearCage",
                initialize: (state) => ({ state, value: {} }),
                activation: null,
                sp: {
                    initial: p.initial,
                    capacity: p.capacity,
                    recovery: { type: "TIME" },
                    recoverySpeed: { default: p.increment, min: 0, max: null },
                    recoveryMultiplier: { default: 1, min: 0, max: null },
                },
                onEnter(battle, host) {
                    const initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    } as const;
                    battle = effects.install(battle, host, first, initial).state;
                    battle = effects.install(battle, host, unbalanceImmunity, {
                        ...initial,
                        durable: true,
                    }).state;

                    return passive(battle, host, p.passiveSp);
                },
            },
        },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(p.attackSpeed, p.baseAttackTime),
            definitions: [attack, cage, calling],
            select(battle, self) {
                const host = ref(self);
                if (actions.hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                const programs = self.action.actions;
                if (programs.get(attack)!.state.second) {
                    if (
                        actions.canStart(battle, ref(programs.get(calling)!)) &&
                        canCall(battle, host)
                    ) {
                        return { state: battle, value: [calling.id] };
                    }
                } else if (
                    self.skill.sp!.value >= p.capacity &&
                    actions.canStart(battle, ref(programs.get(cage)!)) &&
                    candidates(battle, self).some(() => true)
                ) {
                    return { state: battle, value: [cage.id] };
                }

                return { state: battle, value: [attack.id] };
            },
        },
    };
}
