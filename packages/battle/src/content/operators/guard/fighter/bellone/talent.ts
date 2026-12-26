import type { State } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { entered, update, type Unit } from "../../../../../core/unit/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & vitality.Vitality;

type Tactics = NonNullable<Parameters["tactics"]>;

const infinite = {
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
} as const;
const stackId = "bellone/family-tactics";

export const extended: effects.Definition<object, Unit> = {
    id: "bellone/extended-limit",
    group: null,
    initialize: () => ({}),
};

function defense(amount: number): effects.Definition<object, Target> {
    const id = "bellone/defense";

    return {
        id,
        group: { type: "DEFAULT", id, priority: -amount },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + amount })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
}

function compress(battle: State, effect: effects.StackEffect, limit: number) {
    if (effect.stackCount <= limit) {
        return battle;
    }

    const active =
        effect.source !== null &&
        effects
            .forHost(battle, effect.source)
            .some((e) => e.definition === extended && e.lifecycle === "ACTIVE");

    return active ? battle : effects.decreaseStack(battle, ref(effect), effect.stackCount - limit);
}

interface Layers {
    readonly children: readonly Ref<effects.Effect>[];
    readonly started: number;
}

type Stack = effects.StackEffect<Layers, Target>;

function createLayers(talent: Tactics): effects.StackDefinition<Layers, Target> {
    function clear(battle: State, self: Stack) {
        battle = effects.setState(battle, ref(self), { ...self.state, children: [] });

        for (const child of self.state.children) {
            battle = effects.remove(battle, child);
        }

        return battle;
    }

    function refresh(battle: State, self: Stack) {
        if (self.lifecycle !== "ACTIVE") {
            return battle;
        }

        const reference = ref(self);
        battle = compress(battle, self, talent.limit);

        if (reference.get(battle) !== self) {
            return battle;
        }

        battle = clear(battle, self);
        const derived = [defense(talent.defense * self.stackCount)];
        if (self.stackCount === talent.extended) {
            derived.push(sluggish);
        }
        for (const definition of derived) {
            const current = reference.get(battle);
            if (current?.lifecycle !== "ACTIVE" || current.stackCount !== self.stackCount) {
                break;
            }

            const result = effects.install(battle, self.ref.host, definition, {
                ...infinite,
                source: self.source,
                scopes: [reference],
            });
            battle = result.state;

            if (result.value === null) {
                continue;
            }

            const latest = reference.get(battle);
            if (latest !== current) {
                battle = effects.remove(battle, result.value);
                break;
            }

            battle = effects.setState(battle, reference, {
                ...latest.state,
                children: [...latest.state.children, result.value],
            });
        }

        return battle;
    }

    return {
        id: stackId,
        group: {
            id: stackId,
            type: "STACK",
            merge: (current) => current + 1,
            partition: (_battle, source) => source,
            maxCount: talent.extended,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "END",
        },
        initialize: (battle) => ({ children: [], started: battle.tick }),
        onEnable: refresh,
        onDisable: clear,
        onStackChange: refresh,
        onTick: (battle, self) =>
            (battle.tick - self.state.started) % secondsToTicks(0.1) === 0
                ? compress(battle, self, talent.limit)
                : battle,
    };
}

export function createTactics(talent: Parameters["tactics"]) {
    if (talent === null) {
        return (battle: State) => battle;
    }

    const layers = createLayers(talent);

    return (battle: State, source: Ref<Unit>, target: Ref<Target>) => {
        for (const item of effects.forHost(battle, target)) {
            if (item.definition.group?.id === stackId && effects.hasStack(item)) {
                battle = compress(battle, item, talent.limit);
            }
        }

        return effects.install(battle, target, layers, {
            stackCount: 1,
            ...infinite,
            source,
            scopes: [],
            expiration: effects.duration(talent.durationTicks),
        }).state;
    };
}

interface Evasion {
    readonly start: number;
    readonly step: number;
    readonly child: Ref<effects.Effect> | null;
}

function instinct(
    talent: NonNullable<Parameters["instinct"]>,
): effects.Definition<Evasion, Target> {
    function refresh(battle: State, self: effects.Effect<Evasion, Target>) {
        const step = Math.min(
            talent.steps,
            Math.floor((battle.tick - self.state.start) / secondsToTicks(1)),
        );
        if (self.state.step === step) {
            return battle;
        }

        const reference = ref(self);
        if (self.state.child) {
            battle = effects.remove(battle, self.state.child);
        }
        if (reference.get(battle) !== self) {
            return battle;
        }

        const installed = effects.install(
            battle,
            self.ref.host,
            dodge(talent.initial - step * talent.step, ["PHYSICAL", "ARTS"]),
            { ...infinite, source: self.source, scopes: [reference], durable: true },
        );
        if (reference.get(installed.state) !== self) {
            return installed.value
                ? effects.remove(installed.state, installed.value)
                : installed.state;
        }

        return effects.setState(installed.state, reference, {
            ...self.state,
            step,
            child: installed.value,
        });
    }

    return {
        id: "bellone/street-instinct",
        group: null,
        initialize: (battle) => ({ start: battle.tick, step: -1, child: null }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { ...self.state, step: -1, child: null });

            return self.state.child ? effects.remove(battle, self.state.child) : battle;
        },
    };
}

export function hooks({ tactics, instinct: evade }: Parameters) {
    let hooks = Hooks.empty();
    if (tactics !== null) {
        hooks = hooks.set(sourceOutput, {
            id: "bellone/family-tactics",
            priority: 0,
            invoke(battle, { request }, amount) {
                const ratio = vitality.hpRatio(request.target.get(battle)!);
                const progress = Math.max(
                    0,
                    Math.min(1, (1 - ratio) / (1 - tactics.fullBonusRatio)),
                );

                return { state: battle, value: amount * (1 + tactics.maxBonus * progress) };
            },
        });
    }

    if (evade === null) {
        return hooks;
    }

    const evasion = instinct(evade);

    return hooks.set(entered, {
        id: evasion.id,
        priority: 0,
        invoke(battle, unit) {
            if (vitality.hasVitality(unit)) {
                const host = ref(unit);
                battle = effects.install(battle, host, evasion, {
                    ...infinite,
                    source: host,
                    scopes: [],
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
