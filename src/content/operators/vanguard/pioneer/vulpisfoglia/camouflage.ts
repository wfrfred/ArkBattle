import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as timer from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { camouflage } from "../../../../../core/effects/visibility.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { activationStarted } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { entered, ref, type Unit } from "../../../../../core/unit/index.js";

type Host = Unit & Blocker & Targetable;

interface State {
    readonly installedAt: number;
    readonly check: timer.PeriodicTimer;
    readonly child: Ref<effects.Effect> | null;
}

const checkInterval = secondsToTicks(0.5);

function conditional(id: string): effects.Definition<State, Host> {
    return {
        id,
        group: { id, type: "UNIQUE" },
        initialize: (battle) => ({
            installedAt: battle.tick,
            check: timer.periodic(checkInterval),
            child: null,
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const reference = ref(self);
            const next = timer.advance(self.state.check, 1);
            battle = effects.setState(battle, reference, { ...self.state, check: next.timer });

            if (!next.triggered) {
                return battle;
            }

            const host = self.ref.host;
            let child = self.state.child;
            if (host.get(battle)!.blocker.relations.length > 0) {
                if (child !== null) {
                    battle = effects.remove(battle, child, "BLOCKING");
                    child = null;
                }
            } else if (child?.get(battle) === undefined) {
                const installed = effects.install(battle, host, camouflage, {
                    source: host,
                    scopes: [reference],
                    expiration: { type: "INFINITE" },
                    resistable: false,
                    durable: false,
                    enabled: true,
                });
                battle = installed.state;
                child = installed.value;
            }

            const current = reference.get(battle);

            return current?.lifecycle === "ACTIVE" && current.state.child !== child
                ? effects.setState(battle, reference, { ...current.state, child })
                : battle;
        },
    };
}

const first = conditional("vulpisfoglia/first-camouflage");
const skill = conditional("vulpisfoglia/s3-camouflage");

function install(
    battle: BattleState,
    host: Ref<Host>,
    definition: effects.Definition<State, Host>,
) {
    return effects.install(battle, host, definition, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

export function clearSkillCamouflage(battle: BattleState, host: Ref<Unit>): BattleState {
    return effects.removeMatching(
        battle,
        host,
        (effect) => effect.definition === skill,
        "SKILL_STARTED",
    );
}

export function grantSkillCamouflage(battle: BattleState, host: Ref<Host>): BattleState {
    return install(battle, host, skill);
}

export function firstCamouflageHooks(): Hooks {
    return Hooks.empty()
        .set(entered, {
            id: first.id,
            priority: 0,
            invoke(battle, self) {
                const card = cardForUnit(battle, ref(self));
                if (
                    card === null ||
                    battle.deployment.history.filter((entry) => entry.card === card).length !== 1 ||
                    !blocker.hasBlocker(self) ||
                    !hasTargetable(self)
                ) {
                    return { state: battle, value: undefined };
                }

                return { state: install(battle, ref(self), first), value: undefined };
            },
        })
        .set(activationStarted, {
            id: first.id,
            priority: 0,
            invoke(battle, { host }) {
                return {
                    state: effects.removeMatching(
                        battle,
                        host,
                        (effect) => effect.definition === first,
                        "SKILL_STARTED",
                    ),
                    value: undefined,
                };
            },
        });
}
