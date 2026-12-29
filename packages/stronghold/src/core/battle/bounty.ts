import { removeIncomeContribution, setIncomeContribution } from "../economy.js";
import {
    installPlayerEffect,
    removePlayerEffect,
    type PlayerEffectDefinition,
} from "../effects.js";
import type { MatchState } from "../match.js";
import { preparationStarted } from "../round/hook.js";
import type { BattleSettledContext } from "./contract.js";

const bountyIncome: PlayerEffectDefinition = {
    id: "battle/bounty",
    battle: null,
    onEnable(self, { id, amount }) {
        const source = `${bountyIncome.id}:${id}`;
        self = setIncomeContribution(self, { id: source, group: null, value: amount });
        const hooks = self.hooks.set(preparationStarted, {
            id: source,
            priority: 0,
            invoke: (match, { player }) => ({
                state: removePlayerEffect(match, player, id),
                value: undefined,
            }),
        });

        return { ...self, hooks };
    },
    onDisable(self, { id }) {
        const source = `${bountyIncome.id}:${id}`;
        self = removeIncomeContribution(self, source);

        return { ...self, hooks: self.hooks.remove(preparationStarted, source) };
    },
};

export function awardBounties(
    match: MatchState,
    contexts: readonly BattleSettledContext[],
): MatchState {
    for (const { player, bounties } of contexts) {
        const amount = bounties.reduce((sum, bounty) => sum + bounty.reward, 0);
        if (amount > 0 && player.get(match)!.eliminatedRound === null) {
            match = installPlayerEffect(match, player, {
                definition: bountyIncome,
                target: { type: "PLAYER" },
                source: null,
                lifetime: "MATCH",
                amount,
            });
        }
    }

    return match;
}
