import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { setState, type Definition } from "../../../../../core/effect/index.js";
import { alliedGroup } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

export const rhine = alliedGroup("rhine");

function discountEffect(
    base: number,
    first: number,
): Definition<{ readonly spent: boolean }, null> {
    return {
        id: "muelsyse/rhine-discount",
        group: null,
        initialize: () => ({ spent: false }),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/discount`;
            const source = ref(self);

            function register(state: BattleState, card: cards.Card) {
                if (!rhine(card)) {
                    return state;
                }

                const spent = source.get(state)!.state.spent;
                state = deck.replace(
                    state,
                    cards.dp.setCostContribution(card, {
                        id,
                        group: null,
                        value: cards.dp.create({
                            baseAddition: base,
                            finalAddition: spent ? 0 : first,
                        }),
                    }),
                );

                if (spent) {
                    return cards.removeHook(state, cards.ref(card), cards.beforeDeploy, id);
                }

                return cards.setHook(state, cards.ref(card), cards.beforeDeploy, {
                    id,
                    priority: 0,
                    invoke(current, _request, input) {
                        current = setState(current, source, { spent: true });

                        return { state: refresh(current), value: input };
                    },
                });
            }

            function refresh(state: BattleState) {
                for (const card of cards.all(state)) {
                    state = register(state, card);
                }

                return state;
            }

            battle = deck.setHook(battle, deck.cardAdded, {
                id,
                priority: 0,
                invoke: (state, card) => ({
                    state: register(state, cards.ref(card).get(state)!),
                    value: undefined,
                }),
            });

            return refresh(battle);
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/discount`;
            battle = deck.removeHook(battle, deck.cardAdded, id);

            for (const card of cards.all(battle).filter(rhine)) {
                battle = deck.replace(battle, cards.dp.removeCostContribution(card, id));
                battle = cards.removeHook(battle, cards.ref(card), cards.beforeDeploy, id);
            }

            return battle;
        },
    };
}

export function createRosterEffects({ discount }: Parameters): readonly InitialEffect[] {
    if (!discount) {
        return [];
    }

    return [
        initialEffect({
            resistable: false,
            durable: false,
            enabled: true,
            expiration: { type: "INFINITE" },
            definition: discountEffect(discount.base, discount.first),
        }),
    ];
}
