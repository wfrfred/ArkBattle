import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Blockable & Sided & actions.ActionCapability & offense.Offense;

interface State {
    readonly idleTicks: number;
}

export function momentum({ attackBonus, speedBonus, limit, delayTicks, rangeRadius }: Parameters) {
    function apply(battle: BattleState, self: effects.StackEffect<State, Host>) {
        const key = `@effect/${self.id}/momentum`;

        return update(
            battle,
            self.ref.host,
            compose(
                offense.setAttackContribution({
                    id: key,
                    group: null,
                    value: [modifier({ multiplier: self.stackCount * attackBonus })],
                }),
                actions.setSpeedContribution({
                    id: key,
                    group: null,
                    value: [modifier({ addition: self.stackCount * speedBonus })],
                }),
            ),
        );
    }

    const id = "forsaken/momentum";
    const stacks: effects.StackDefinition<State, Host> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: limit,
            maxEffectiveCount: null,
            expirationPolicy: "END",
            refreshAtMax: false,
        },
        initialize: () => ({ idleTicks: 0 }),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onTick(battle, self) {
            const host = self.ref.host.get(battle)!;
            const engaged =
                host.blockable.relation !== null ||
                actions.hasExecution(battle, self.ref.host, null) ||
                selectRangedTarget(battle, host, rangeRadius, ["GROUND"]).length > 0;
            const idleTicks = engaged ? 0 : self.state.idleTicks + 1;
            if (idleTicks === self.state.idleTicks) {
                return battle;
            }

            return idleTicks >= delayTicks
                ? effects.remove(battle, effects.ref(self))
                : effects.setState(battle, effects.ref(self), { idleTicks });
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/momentum`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(key),
                    actions.removeSpeedContribution(key),
                ),
            );
        },
    };

    return Hooks.empty().set(sourceApplied, {
        id,
        priority: 0,
        invoke(battle, { request }) {
            const source = request.source?.get(battle);
            if (
                source !== undefined &&
                living(source) &&
                blockable.hasBlockable(source) &&
                hasSide(source) &&
                actions.hasAction(source) &&
                offense.hasOffense(source)
            ) {
                const host = ref(source);
                battle = effects.install(battle, host, stacks, {
                    stackCount: 1,
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
