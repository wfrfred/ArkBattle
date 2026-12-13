import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { periodic, advance, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { groupTag } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface Charge {
    readonly stacks: number;
    readonly timer: PeriodicTimer;
}

type Host = Unit & offense.Offense & vitality.Vitality;

export function poweredSuit(suit: Parameters["suit"]) {
    if (suit === null) {
        return Hooks.empty();
    }

    const id = "saria/powered-suit";

    const updateSuit = (battle: BattleState, host: Ref<Host>, stacks: number) => {
        const bonus = (amount: number) => ({
            id,
            group: null,
            value: [modifier({ multiplier: stacks * amount })],
        });

        return update(
            battle,
            host,
            compose(
                offense.setAttackContribution(bonus(suit.attack)),
                vitality.setContribution("defense", bonus(suit.defense)),
            ),
        );
    };

    const definition: effects.Definition<Charge, Host> = {
        id,
        group: null,
        initialize: () => ({ stacks: 0, timer: periodic(suit.intervalTicks) }),
        onEnable: (battle, self) =>
            self.state.stacks === 0 ? battle : updateSuit(battle, self.ref.host, self.state.stacks),
        onTick(battle, self) {
            if (self.state.stacks >= suit.limit) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            const stacks = triggered ? self.state.stacks + 1 : self.state.stacks;
            battle = effects.setState(battle, ref(self), { stacks, timer });

            if (!triggered) {
                return battle;
            }

            return updateSuit(battle, self.ref.host, stacks);
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(id),
                    vitality.removeContribution("defense", id),
                ),
            ),
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (offense.hasOffense(self) && vitality.hasVitality(self)) {
                battle = effects.install(battle, ref(self), definition, {
                    source: ref(self),
                    scopes: [],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function restoreSp(recovery: Parameters["recovery"]) {
    if (recovery === null) {
        return Hooks.empty();
    }

    const rhine = groupTag("rhine");

    return Hooks.empty().set(sourceOutput, {
        id: "saria/sp-recovery",
        priority: 0,
        invoke(battle, { request }, amount) {
            const target = request.target.get(battle);
            if (target !== undefined && skills.hasSkill(target)) {
                const sp = rhine(target) ? recovery.rhine : recovery.amount;
                battle = skills.modify(battle, ref(target), sp, false).state;
            }

            return { state: battle, value: amount };
        },
    });
}
