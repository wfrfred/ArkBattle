import { create as modifier } from "../../../../../core/common/modifier.js";
import * as timer from "../../../../../core/common/timer.js";
import {
    install,
    resolveRate,
    setState,
    type Definition,
} from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface State {
    readonly stacks: number;
    readonly timer: timer.PeriodicTimer;
}

const id = "astesia/astrolabe";

function astrolabe({ interval, maxStacks, speed, defense }: NonNullable<Parameters["talent"]>) {
    function bonus(stacks: number) {
        return compose(
            actions.setSpeedContribution({
                id,
                group: null,
                value: [modifier({ addition: speed * stacks })],
            }),
            vitality.setContribution("defense", {
                id,
                group: null,
                value: [modifier({ multiplier: defense * stacks })],
            }),
        );
    }

    return {
        id,
        group: null,
        initialize: () => ({ stacks: 0, timer: timer.periodic(interval) }),
        onEnable: (battle, self) =>
            self.state.stacks === 0
                ? battle
                : update(battle, self.ref.host, bonus(self.state.stacks)),
        onTick(battle, self) {
            const { stacks } = self.state;
            if (stacks === maxStacks) {
                return battle;
            }

            const next = timer.advance(self.state.timer, resolveRate(battle, self));
            const nextStacks = next.triggered ? stacks + 1 : stacks;
            battle = setState(battle, ref(self), { stacks: nextStacks, timer: next.timer });

            return next.triggered ? update(battle, self.ref.host, bonus(nextStacks)) : battle;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    actions.removeSpeedContribution(id),
                    vitality.removeContribution("defense", id),
                ),
            ),
    } satisfies Definition<State, Unit & actions.ActionCapability & vitality.Vitality>;
}

export function createHooks(talent: Parameters["talent"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const definition = astrolabe(talent);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (!actions.hasAction(unit) || !vitality.hasVitality(unit)) {
                return { state: battle, value: undefined };
            }

            return {
                state: install(battle, ref(unit), definition, {
                    source: ref(unit),
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
