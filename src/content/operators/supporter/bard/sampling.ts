import type { State } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import * as attributes from "../../../../core/effects/attribute.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { initial, recipient, type Bard, type Coverage } from "./trait.js";

interface Sample {
    readonly next: number;
    readonly amount: number | null;
    readonly child: Ref<effects.Effect> | null;
}

type Ally = Unit & vitality.Vitality;

function sampled<T extends Unit>(
    id: string,
    host: Ref<Bard>,
    delay: number,
    read: (battle: State, source: Bard, target: effects.HostRef<T>) => number,
    apply: (amount: number) => effects.Definition<object, T>,
): effects.Definition<Sample, T> {
    function refresh(battle: State, self: effects.Effect<Sample, T>) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || battle.tick < self.state.next) {
            return battle;
        }

        const amount = read(battle, source, self.ref.host);
        const next = battle.tick + TICKS_PER_SECOND;
        const child = self.state.child?.get(battle);
        if (amount === self.state.amount && child !== undefined && child.lifecycle !== "ENDING") {
            return effects.setState(battle, ref(self), { ...self.state, next });
        }
        if (self.state.child !== null) {
            battle = effects.remove(battle, self.state.child);
        }

        const current = ref(self).get(battle);
        if (current?.lifecycle !== "ACTIVE" || current.state !== self.state) {
            return battle;
        }

        const installed = effects.install(
            battle,
            self.ref.host,
            apply(amount),
            initial(host, [ref(self)]),
        );
        const latest = ref(self).get(installed.state);
        if (latest?.lifecycle !== "ACTIVE" || latest.state !== self.state) {
            return installed.value === null
                ? installed.state
                : effects.remove(installed.state, installed.value);
        }

        return effects.setState(installed.state, ref(self), {
            amount,
            next,
            child: installed.value,
        });
    }

    return {
        id,
        group: null,
        initialize: (battle) => ({ next: battle.tick + delay, amount: null, child: null }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            const child = self.state.child;
            battle = effects.setState(battle, ref(self), {
                amount: null,
                next: battle.tick + delay,
                child: null,
            });

            return child === null ? battle : effects.remove(battle, child);
        },
    };
}

function regeneration(amount: number): effects.Definition<object, Ally> {
    return {
        id: "bard/regeneration",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: amount })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            ),
    };
}

export function recovery(
    host: Ref<Bard>,
    coverage: Coverage,
    delay: number,
    rate: (battle: State, target: Ref<Ally>) => number,
) {
    return contactAura(
        "bard/recovery",
        sampled<Ally>(
            "bard/recovery-sample",
            host,
            delay,
            (battle, source, target) => resolveAttack(battle, source) * rate(battle, target),
            regeneration,
        ),
        coverage,
        recipient,
    );
}

function eligible(battle: State, source: Bard, target: Unit): target is Ally {
    return (
        ref(source) !== ref(target) &&
        recipient(battle, source, target) &&
        !attributes.isEncourageImmune(battle, ref(target))
    );
}

export function attack(host: Ref<Bard>, coverage: Coverage, ratio: number) {
    return contactAura(
        "bard/attack",
        sampled<Unit & Offense>(
            "bard/attack-sample",
            host,
            0,
            (battle, source) => resolveAttack(battle, source) * ratio,
            (sampledAmount) => attributes.encourageAttack({ ratio, sampledAmount }),
        ),
        coverage,
        (battle, source, target): target is Unit & Offense =>
            eligible(battle, source, target) && hasOffense(target),
    );
}

export function defense(host: Ref<Bard>, coverage: Coverage, ratio: number) {
    return contactAura(
        "bard/defense",
        sampled<Ally>(
            "bard/defense-sample",
            host,
            0,
            (battle, source) => vitality.resolveDefense(battle, source) * ratio,
            (sampledAmount) => attributes.encourageDefense({ ratio, sampledAmount }),
        ),
        coverage,
        eligible,
    );
}

export function maxHp(host: Ref<Bard>, coverage: Coverage, ratio: number) {
    return contactAura(
        "bard/max-hp",
        sampled<Ally>(
            "bard/max-hp-sample",
            host,
            0,
            (_battle, source) =>
                vitality.resolveMaxHp(source.definition.vitality, source.vitality) * ratio,
            (sampledAmount) => attributes.encourageMaxHp({ ratio, sampledAmount }),
        ),
        coverage,
        eligible,
    );
}
