import type { Result, State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    setState,
    type Definition,
    type Effect,
    type HostRef,
} from "../../../../../core/effect/index.js";
import { nextPeriodicTick, secondsToTicks } from "../../../../../core/tick.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { launch, type AlchemyUnit } from "../alchemy-unit.js";
import type { Parameters } from "./parameters.js";
import { damageTaken } from "./talent.js";

type Recipient = Unit & vitality.Vitality;

function dot(power: number): Definition<{ readonly next: number }, Recipient> {
    return {
        id: "tin-man/dot",
        group: null,
        initialize: (battle) => ({ next: battle.tick + secondsToTicks(0.9) }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = setState(battle, ref(self), {
                next: nextPeriodicTick(self.state.next, battle.tick, secondsToTicks(1)),
            });

            const request = damage.createRequest({
                source: null,
                killer: self.source,
                target: self.ref.host,
                applyWay: "NONE",
                attackType: "BUFF",
                parameters: { type: "ARTS", attack: { power } },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    };
}

function weaken(ratio: number): Definition<object, Recipient & offense.Offense> {
    return {
        id: "tin-man/weaken",
        group: { id: "attr-down/attack", type: "DEFAULT", priority: -ratio },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`effect/${self.id}/attack`),
            ),
    };
}

function regeneration(amount: number): Definition<object, Recipient> {
    return {
        id: "tin-man/regeneration",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: amount })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `effect/${self.id}/recovery`),
            ),
    };
}

export function createField(skill: Parameters["skill"], talent: Parameters["talent"]) {
    function attach(
        battle: BattleState,
        field: AlchemyUnit,
        target: Ref<Recipient & Sided>,
    ): Result<readonly Ref<Effect>[]> {
        const unit = target.get(battle)!;
        const initial = {
            source: field.state.source,
            scopes: [ref(field)],
            resistable: false,
            expiration: { type: "INFINITE" as const },
            enabled: true,
        };
        const effects: Ref<Effect>[] = [];

        const add = <S extends object, H extends Unit>(
            host: HostRef<H>,
            definition: Definition<S, H>,
        ) => {
            const installed = install(battle, host, definition, initial);
            battle = installed.state;

            if (installed.value !== null) {
                effects.push(installed.value);
            }
        };

        if (unit.side.value === field.side) {
            if (skill.type === "S2") {
                add(target, regeneration(field.state.attack * skill.recoveryRatio));
            }
        } else {
            add(target, dot(field.state.attack * skill.damageScale));

            if (skill.type === "S1" && offense.hasOffense(unit)) {
                add(ref(unit), weaken(skill.weaken));
            }
            if (talent !== null) {
                add(target, damageTaken(talent));
            }
        }

        return { state: battle, value: effects };
    }

    return launch(
        {
            id: skill.type === "S1" ? "projectile_chr_tinman_s1" : "projectile_chr_tinman_s2",
            speed: 3,
            radius: skill.radius,
            durationTicks: skill.durationTicks,
            affectsAllies: skill.type === "S2",
        },
        attach,
    );
}
