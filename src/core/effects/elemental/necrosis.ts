import { TICKS_PER_SECOND } from "../../tick.js";
import * as timer from "../../common/timer.js";
import { assertPositiveSafeInteger } from "../../common/assert.js";
import type { State as BattleState } from "../../battle/state.js";
import { blockSkillActivation, blockSpRecovery } from "../abnormal/skill-restrictions.js";
import * as effects from "../../effect/operations.js";
import * as units from "../../unit/query.js";
import { modify } from "../../unit/capability/skill/sp.js";
import { hasOffense } from "../../unit/capability/offense/capability.js";
import { weaken } from "../attribute.js";
import type { Ref } from "../../common/ref.js";
import type { Effect } from "../../effect/effect.js";
import { hasSkill } from "../../unit/capability/skill/capability.js";
import { Type } from "../../unit/capability/elemental/capability.js";
import { hurt } from "./damage.js";
import {
    create,
    availableHost,
    ref,
    type Definition,
    type Burst,
    type State,
} from "../../unit/capability/elemental/burst.js";

export interface SpDrainParameters {
    readonly durationTicks: number;
    readonly damagePerSecond: number;
    readonly spDrainPerSecond: number;
}

export interface AttackReductionParameters {
    readonly durationTicks: number;
    readonly damagePerSecond: number;
    readonly attackReductionRatio: number;
    readonly attackReductionDurationTicks: number;
}

export interface NecrosisClockState extends State {
    readonly timer: timer.PeriodicTimer;
}

export type SpDrainDefinition = Definition<NecrosisClockState>;

export type SpDrainEffect = Burst<NecrosisClockState>;

export function createSpDrain(parameters: SpDrainParameters): SpDrainDefinition {
    return create<NecrosisClockState>({
        id: "elemental/necrosis/sp-drain",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NECROSIS, timer: timer.periodic(TICKS_PER_SECOND) }),
        onInstall(battle, self) {
            const reference = ref(self);
            const scopes = [reference];

            for (const control of [blockSkillActivation, blockSpRecovery]) {
                if (availableHost(battle, reference) === undefined) {
                    return battle;
                }

                battle = effects.install(battle, self.ref.host, control, {
                    source: null,
                    scopes,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return battle;
        },
        onTick(battle, self) {
            const reference = ref(self);
            const next = timer.advance(self.state.timer, 1);
            battle = effects.setState(battle, reference, { ...self.state, timer: next.timer });

            if (!next.triggered) {
                return battle;
            }

            const host = self.ref.host.get(battle)!;
            if (hasSkill(host)) {
                battle = modify(battle, units.ref(host), -parameters.spDrainPerSecond, false).state;
            }

            const unit = availableHost(battle, reference);

            return unit === undefined
                ? battle
                : hurt(battle, unit, "ARTS", parameters.damagePerSecond, "BUFF", false);
        },
    });
}

export interface AttackReductionState extends NecrosisClockState {
    readonly elapsedTicks: number;
    readonly reduction: Ref<Effect> | null;
}

export type AttackReductionDefinition = Definition<AttackReductionState>;

export type AttackReductionEffect = Burst<AttackReductionState>;

export function createAttackReduction(
    parameters: AttackReductionParameters,
): AttackReductionDefinition {
    assertPositiveSafeInteger(
        parameters.attackReductionDurationTicks,
        "necrosis attack reduction duration",
    );
    const initialReduction = weaken(parameters.attackReductionRatio);

    function updateAttack(
        battle: BattleState,
        reference: Ref<AttackReductionEffect>,
        elapsedTicks: number | null,
    ): BattleState {
        const self = reference.get(battle);
        if (self === undefined) {
            return battle;
        }

        const previous = self.state.reduction;
        if (previous !== null) {
            battle = effects.setState(battle, reference, { ...self.state, reduction: null });
            battle = effects.remove(battle, previous);
        }
        if (elapsedTicks === null || elapsedTicks >= parameters.attackReductionDurationTicks) {
            return battle;
        }

        const unit = availableHost(battle, reference);
        const current = reference.get(battle);
        if (unit === undefined || !hasOffense(unit) || current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const definition =
            elapsedTicks === 0
                ? initialReduction
                : weaken(
                      parameters.attackReductionRatio *
                          (1 - elapsedTicks / parameters.attackReductionDurationTicks),
                  );
        const installed = effects.install(battle, units.ref(unit), definition, {
            source: self.source,
            scopes: [reference],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        });
        battle = installed.state;
        const latest = reference.get(battle);
        if (latest?.lifecycle !== "ACTIVE") {
            return installed.value === null ? battle : effects.remove(battle, installed.value);
        }

        return effects.setState(battle, reference, { ...latest.state, reduction: installed.value });
    }

    return create<AttackReductionState>({
        id: "elemental/necrosis/attack-reduction",
        durationTicks: parameters.durationTicks,
        initialize: () => ({
            type: Type.NECROSIS,
            timer: timer.periodic(TICKS_PER_SECOND),
            elapsedTicks: 0,
            reduction: null,
        }),
        onEnable: (battle, self) =>
            updateAttack(
                battle,
                ref(self),
                self.state.elapsedTicks >= parameters.attackReductionDurationTicks
                    ? null
                    : Math.floor(self.state.elapsedTicks / TICKS_PER_SECOND) * TICKS_PER_SECOND,
            ),
        onDisable: (battle, self) => updateAttack(battle, ref(self), null),
        onTick(battle, self) {
            const reference = ref(self);
            const next = timer.advance(self.state.timer, 1);
            const elapsedTicks = self.state.elapsedTicks + 1;
            battle = effects.setState(battle, reference, {
                ...self.state,
                timer: next.timer,
                elapsedTicks,
            });

            if (next.triggered) {
                battle = hurt(
                    battle,
                    self.ref.host.get(battle)!,
                    "ELEMENTAL",
                    parameters.damagePerSecond,
                    "BUFF",
                    false,
                );
            }

            const wasReducingAttack =
                self.state.elapsedTicks < parameters.attackReductionDurationTicks;
            const reachedReductionEnd = elapsedTicks >= parameters.attackReductionDurationTicks;
            if (!wasReducingAttack || (!next.triggered && !reachedReductionEnd)) {
                return battle;
            }
            if (next.triggered && availableHost(battle, reference) === undefined) {
                return battle;
            }

            return updateAttack(battle, reference, elapsedTicks);
        },
    });
}
