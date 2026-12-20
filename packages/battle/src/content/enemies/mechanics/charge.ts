import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../core/common/modifier.js";
import * as effects from "../../../core/effect/index.js";
import { isStunned, isFrozen, isLevitated, isBound } from "../../../core/effects/abnormal/index.js";
import { TICKS_PER_SECOND } from "../../../core/tick.js";
import * as attribute from "../../../core/unit/attribute.js";
import { blockable } from "../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../core/unit/capability/locomotion/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../core/unit/index.js";
import { create as createAttack, roundHit } from "../../common/actions/attack.js";
import { meleeOutput } from "../../common/actions/melee.js";
import { blockerStrike, type Host, type MeleeTiming } from "../common/attack.js";
import { periodicPassive } from "../common/periodic.js";

interface Parameters {
    readonly delayTicks: number;
    readonly intervalTicks: number;
    readonly speedBonus: number;
    readonly triggers: number;
}

type Moving = Unit & locomotion.Locomotion;

type Charge = effects.Definition<{ elapsed: number; stacks: number }, Moving>;

function moveSpeed(battle: BattleState, source: Moving) {
    return (
        attribute.resolve(
            source.definition.locomotion.speed,
            source.locomotion.speed,
            battle,
            source,
        ) * TICKS_PER_SECOND
    );
}

export function createCharge({
    delayTicks,
    intervalTicks,
    speedBonus,
    triggers,
}: Parameters): Charge {
    const id = "enemy/charge";

    return {
        id,
        group: null,
        initialize: () => ({ elapsed: 0, stacks: 0 }),
        onTick(battle, self) {
            const elapsed = self.state.elapsed + 1;
            if (elapsed > intervalTicks * triggers) {
                return battle;
            }

            const grow = elapsed > delayTicks && elapsed % intervalTicks === 0;
            const stacks = self.state.stacks + Number(grow);
            battle = effects.setState(battle, ref(self), { elapsed, stacks });

            return grow
                ? update(
                      battle,
                      self.ref.host,
                      locomotion.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: stacks * speedBonus })],
                      }),
                  )
                : battle;
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, locomotion.removeSpeedContribution(id)),
    };
}

export function charge(
    trigger: Charge,
    options: { readonly waitFirst: boolean; readonly resetOnFreezeAndLevitate: boolean },
) {
    function check(battle: BattleState, self: Unit) {
        if (!blockable.hasBlockable(self) || !locomotion.hasLocomotion(self)) {
            return battle;
        }

        const host = ref(self);
        const active = effects
            .forHost(battle, host)
            .find((e) => e.definition === trigger && e.lifecycle === "ACTIVE");
        if (
            isStunned(battle, host) ||
            isBound(battle, host) ||
            (options.resetOnFreezeAndLevitate &&
                (isFrozen(battle, host) || isLevitated(battle, host)))
        ) {
            return active === undefined ? battle : effects.remove(battle, ref(active));
        }

        if (active !== undefined || self.blockable.relation !== null) {
            return battle;
        }

        return effects.install(battle, host, trigger, {
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    const listener = periodicPassive("enemy/charge-listener", 3, check);

    return options.waitFirst
        ? listener
        : listener.set(entered, {
              id: "enemy/initial-charge",
              priority: 0,
              invoke: (state, self) => ({
                  state: check(state, ref(self).get(state)!),
                  value: undefined,
              }),
          });
}

interface SpeedDamage {
    readonly type: "PHYSICAL" | "ARTS";
    readonly scale: number;
    readonly hitRecovery: boolean;
}

export function dealSpeedDamage(
    battle: BattleState,
    source: Moving,
    target: damage.Request["target"],
    attackHit: damage.AttackHit | null,
    { type, scale, hitRecovery }: SpeedDamage,
) {
    const request = damage.createRequest({
        source: ref(source),
        target,
        attackHit,
        applyWay: "MELEE",
        hitRecovery,
        parameters: { type, attack: { power: moveSpeed(battle, source) * scale } },
    });
    // DamageViaAttr retains attribution without applying source formula modifiers.
    const formula = damage.formula(battle, request, request.source, {
        exclude: [[damage.sourceFormula, null]],
    });

    return damage.apply(damage.output(formula)).state;
}

export function firstStrike(trigger: Charge, bonus: SpeedDamage, timing: MeleeTiming) {
    const strike = meleeOutput(bonus.type);

    return createAttack<Host & locomotion.Locomotion>({
        ...blockerStrike("normal-attack", bonus.type, timing),
        output(battle, host, self, action, segment) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            battle = strike(battle, host, self, action, segment);
            const source = host.get(battle);
            const current = effects
                .forHost(battle, host)
                .find((e) => e.definition === trigger && e.lifecycle === "ACTIVE");
            if (source?.lifecycle !== "ACTIVE" || current === undefined) {
                return battle;
            }
            if (canReceiveHp(battle, target)) {
                battle = dealSpeedDamage(battle, source, target, roundHit(self.state.round), bonus);
            }

            return ref(current).get(battle)?.lifecycle === "ACTIVE"
                ? effects.remove(battle, ref(current))
                : battle;
        },
    });
}
