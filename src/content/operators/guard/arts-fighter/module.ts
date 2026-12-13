import type { State } from "../../../../core/battle/index.js";
import * as modifier from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../core/effect/index.js";
import { fragile } from "../../../../core/effects/damage.js";
import { Hooks } from "../../../../core/hook.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";

export function freeAttackSpeed(amount: number) {
    if (amount === 0) {
        return Hooks.empty();
    }

    const id = "arts-fighter/module-unblocked";
    const bonus = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier.create({ addition: amount })],
    });

    function reconcile(state: State, unit: Unit | undefined) {
        if (!unit || !actions.hasAction(unit) || !blocker.hasBlocker(unit)) {
            return state;
        }

        return update(
            state,
            ref(unit),
            unit.blocker.relations.length === 0 ? bonus : actions.removeSpeedContribution(id),
        );
    }

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (state, self) => ({ state: reconcile(state, self), value: undefined }),
        })
        .set(blocker.acquired, {
            id,
            priority: 0,
            invoke: (state, { host }) => ({
                state: reconcile(state, host.get(state)),
                value: undefined,
            }),
        })
        .set(blocker.released, {
            id,
            priority: 0,
            invoke: (state, { host }) => ({
                state: reconcile(state, host.get(state)),
                value: undefined,
            }),
        });
}

type FragileHost = Unit & blocker.Blocker;

interface FragileState {
    readonly recipients: readonly Ref<Effect>[];
}

export function blockedFragile(type: "GENERAL" | "ARTS", ratio: number) {
    if (ratio === 0) {
        return Hooks.empty();
    }

    const id = "arts-fighter/module-blocked-fragile";
    const fragileDefinition = fragile(type, ratio);

    function clear(state: State, self: Effect<FragileState, FragileHost>): State {
        state = setState(state, ref(self), { recipients: [] });

        for (const recipient of self.state.recipients) {
            state = remove(state, recipient, "BLOCKING_CHANGED");
        }

        return state;
    }

    function retained(state: State, self: Effect<FragileState, FragileHost>) {
        return self.state.recipients.filter((recipient) => {
            const current = recipient.get(state);

            return current !== undefined && current.lifecycle !== "ENDING";
        });
    }

    function rebuild(state: State, parent: Ref<Effect<FragileState, FragileHost>>): State {
        const initial = parent.get(state);
        if (initial?.lifecycle !== "ACTIVE") {
            return state;
        }

        state = clear(state, initial);
        const host = initial.ref.host;
        const owner = host.get(state);
        if (owner?.lifecycle !== "ACTIVE") {
            return state;
        }

        for (const relation of owner.blocker.relations) {
            const current = parent.get(state);
            if (current?.lifecycle !== "ACTIVE" || host.get(state)?.lifecycle !== "ACTIVE") {
                break;
            }

            const target = relation.blocked.get(state);
            if (
                target?.lifecycle !== "ACTIVE" ||
                target.blockable.relation !== relation ||
                !hasVitality(target) ||
                retained(state, current).some((recipient) => recipient.host === relation.blocked)
            ) {
                continue;
            }

            const installed = install(state, ref(target), fragileDefinition, {
                source: host,
                scopes: [parent],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            state = installed.state;
            const recipient = installed.value;
            const attached = recipient?.get(state);
            if (recipient === null || attached === undefined || attached.lifecycle === "ENDING") {
                continue;
            }

            const latest = parent.get(state);
            if (
                latest?.lifecycle !== "ACTIVE" ||
                host.get(state)?.lifecycle !== "ACTIVE" ||
                relation.blocked.get(state)?.blockable.relation !== relation
            ) {
                state = remove(state, recipient, "BLOCKING_CHANGED");
                continue;
            }

            const recipients = retained(state, latest);
            if (recipients.some((previous) => previous.host === relation.blocked)) {
                state = remove(state, recipient, "BLOCKING_CHANGED");
                continue;
            }

            state = setState(state, parent, {
                recipients: [...recipients, recipient],
            });
        }

        return state;
    }

    const controller = {
        id,
        group: null,
        initialize: () => ({ recipients: [] }),
        onEnable(state, self) {
            const parent = ref(self);
            const refresh = {
                id: `@effect/${self.id}/refresh`,
                priority: 0,
                invoke: (battle: State) => ({ state: rebuild(battle, parent), value: undefined }),
            };
            state = update(
                state,
                self.ref.host,
                compose(setHook(blocker.acquired, refresh), setHook(blocker.released, refresh)),
            );

            return rebuild(state, parent);
        },
        onDisable(state, self) {
            state = update(
                state,
                self.ref.host,
                compose(
                    removeHook(blocker.acquired, `@effect/${self.id}/refresh`),
                    removeHook(blocker.released, `@effect/${self.id}/refresh`),
                ),
            );

            return clear(state, self);
        },
    } satisfies Definition<FragileState, FragileHost>;

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(state, unit) {
            if (!blocker.hasBlocker(unit)) {
                return { state, value: undefined };
            }

            return {
                state: install(state, ref(unit), controller, {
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
