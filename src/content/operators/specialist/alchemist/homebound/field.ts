import type { Result, State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { nextPeriodicTick, secondsToTicks } from "../../../../../core/tick.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { optional, update, type Unit } from "../../../../../core/unit/index.js";
import { launch, type AlchemyUnit } from "../alchemy-unit.js";
import { createDot } from "../dot.js";
import type { Parameters } from "./parameters.js";
import { hitRate, isHeavy } from "./talent.js";

type Recipient = Unit & Vitality;

function dot(id: string, power: number, interval: number, slow: number) {
    const definition = createDot(id, power, interval);
    if (slow === 0) {
        return definition;
    }

    return {
        ...definition,
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/speed`,
                        group: null,
                        value: [modifier({ finalScaler: 1 + slow })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
            ),
    } satisfies typeof definition;
}

interface HeavyState {
    readonly next: number;
    readonly child: Ref<Effect> | null;
}

const checkInterval = secondsToTicks(0.1);

function heavyDamage(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    attack: number,
): Definition<HeavyState, Recipient> {
    const heavy = dot(
        "homebound/heavy-dot",
        attack * skill.heavyDamageScale,
        skill.intervalTicks,
        skill.moveSpeed,
    );

    function refresh(battle: BattleState, self: Effect<HeavyState, Recipient>, next: number) {
        const unit = self.ref.host.get(battle)!;
        let { child } = self.state;

        if (isHeavy(battle, unit, skill.massThreshold)) {
            if (child === null) {
                const installed = install(battle, self.ref.host, heavy, {
                    source: self.source,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                battle = installed.state;
                child = installed.value;
            }
        } else if (child !== null) {
            battle = remove(battle, child, "CONDITION_ENDED");
            child = null;
        }

        return setState(battle, ref(self), { next, child });
    }

    return {
        id: "homebound/heavy-contact",
        group: null,
        initialize: (battle) => ({ next: battle.tick, child: null }),
        onEnable: (battle, self) => refresh(battle, self, battle.tick + checkInterval),
        onTick: (battle, self) =>
            battle.tick < self.state.next
                ? battle
                : refresh(
                      battle,
                      self,
                      nextPeriodicTick(self.state.next, battle.tick, checkInterval),
                  ),
        onDisable(battle, self) {
            const { child } = self.state;
            if (child !== null) {
                battle = remove(battle, child, "CONDITION_ENDED");
            }

            return setState(battle, ref(self), { ...self.state, child: null });
        },
    };
}

export function createField(skill: Parameters["skill"], talent: Parameters["talent"]) {
    function attach(
        battle: BattleState,
        field: AlchemyUnit,
        target: Ref<Recipient & Sided>,
    ): Result<readonly Ref<Effect>[]> {
        const initial = {
            source: field.state.source,
            scopes: [ref(field)],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" as const },
            enabled: true,
        };
        const base = install(
            battle,
            target,
            dot(
                "homebound/dot",
                field.state.attack * skill.damageScale,
                skill.intervalTicks,
                skill.type === "S1" ? skill.moveSpeed : 0,
            ),
            initial,
        );
        battle = base.state;
        const effects: Ref<Effect>[] = base.value === null ? [] : [base.value];

        if (skill.type === "S2") {
            const installed = install(
                battle,
                target,
                heavyDamage(skill, field.state.attack),
                initial,
            );
            battle = installed.state;

            if (installed.value !== null) {
                effects.push(installed.value);
            }
        }

        const unit = target.get(battle);
        if (talent !== null && unit?.lifecycle === "ACTIVE" && hasOffense(unit)) {
            const installed = install(battle, ref(unit), hitRate(talent), initial);
            battle = installed.state;

            if (installed.value !== null) {
                effects.push(installed.value);
            }
        }

        return { state: battle, value: effects };
    }

    return launch(
        {
            id: skill.type === "S1" ? "projectile_chr_hbound_s1" : "projectile_chr_hbound_s2",
            speed: 10,
            radius: skill.radius,
            durationTicks: skill.durationTicks,
            affectsAllies: false,
        },
        attach,
    );
}
