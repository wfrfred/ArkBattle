import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import * as effects from "../../../../core/effect/index.js";
import { palsying } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    fromVector,
    hasFacing,
    turn,
    type Facing,
} from "../../../../core/unit/capability/facing/index.js";
import {
    hasLocomotion,
    type Locomotion,
} from "../../../../core/unit/capability/locomotion/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { all, entered, ref, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";

type Host = Unit & Sided & Facing & Locomotion & action.ActionCapability;

export const show: action.Definition = {
    id: "show",
    normalAttack: false,
    applyWay: "NONE",
    period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
    initialize: (state) => ({ state, value: {} }),
    prepare: (state) => ({ state, value: {} }),
    onStart: (battle, _host, self) => reportAction(battle, self),
    onTick: (battle, _host, self) =>
        battle.tick - self.startedAtTick >= 115 ? action.finish(battle, ref(self)) : battle,
};

function crowdDirection(battle: BattleState, owner: Host) {
    const candidates = all(battle)
        .filter(targeting.damage(owner, () => true)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
    let balance = 0;

    for (const target of candidates) {
        balance += Math.sign(target.position[0] - owner.position[0]);
    }
    if (balance === 0) {
        return owner.facing.direction;
    }

    return balance > 0 ? "RIGHT" : "LEFT";
}

interface Watch {
    readonly checkAt: number;
    readonly showAt: number | null;
}

export function directionListener(intervalTicks: number) {
    const listener: effects.Definition<Watch, Host> = {
        id: "yuan-zai/direction",
        group: null,
        initialize: (battle) => ({ checkAt: battle.tick + 9, showAt: null }),
        onTick(battle, self) {
            const owner = self.ref.host.get(battle)!;
            let { checkAt, showAt } = self.state;
            if (!isPresent(owner)) {
                return battle;
            }
            if (battle.tick >= checkAt) {
                checkAt = battle.tick + 9;
                const direction = crowdDirection(battle, owner);
                battle = turn(battle, self.ref.host, direction, "FORCED");
                const moving = fromVector(owner.locomotion.velocity);
                if (moving !== null) {
                    showAt = moving === direction ? null : (showAt ?? battle.tick + intervalTicks);
                }
                if (showAt === null && self.state.showAt !== null) {
                    battle = action.cancelForUnit(battle, self.ref.host, "MODE_CHANGE");
                }
            }

            const due = showAt !== null && battle.tick >= showAt;
            if (due) {
                showAt = battle.tick + intervalTicks;
            }
            if (checkAt !== self.state.checkAt || showAt !== self.state.showAt) {
                battle = effects.setState(battle, ref(self), { checkAt, showAt });
            }

            if (!due) {
                return battle;
            }

            battle = effects.removeMatching(
                battle,
                self.ref.host,
                (effect) => effect.definition === palsying,
                "SHOW",
            );
            const ability = self.ref.host.get(battle)?.action.actions.get(show);
            if (ability === undefined) {
                return battle;
            }

            const started = action.start(battle, ref(ability));

            return started.value === null
                ? started.state
                : action.advance(started.state, started.value);
        },
    };

    const hooks = Hooks.empty().set(entered, {
        id: listener.id,
        priority: 0,
        invoke(battle, self) {
            if (hasActionHost(self)) {
                const host = ref(self);
                battle = effects.install(battle, host, listener, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    function walkingBackwards(battle: BattleState, self: Unit) {
        return effects.forHost(battle, ref(self)).some((effect) => {
            const watch = effects.get(battle, ref(effect), listener);

            return watch !== undefined && watch.state.showAt !== null;
        });
    }

    return { hooks, walkingBackwards };
}

function hasActionHost(self: Unit): self is Host {
    return hasSide(self) && hasFacing(self) && hasLocomotion(self) && action.hasAction(self);
}
