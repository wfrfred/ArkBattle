import {
    initialDeploymentEffect,
    type InitialDeploymentEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import type { Deployment } from "../../../../../core/battle/deployment/index.js";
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
): Definition<{ readonly spent: boolean }, Deployment> {
    return {
        id: "muelsyse/rhine-discount",
        group: null,
        initialize: () => ({ spent: false }),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/discount`;
            const source = ref(self);

            function register(battle: BattleState, card: cards.Card) {
                if (!rhine(card)) {
                    return battle;
                }

                const spent = source.get(battle)!.state.spent;
                battle = deck.replace(
                    battle,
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
                    return cards.removeHook(battle, cards.ref(card), cards.beforeDeploy, id);
                }

                return cards.setHook(battle, cards.ref(card), cards.beforeDeploy, {
                    id,
                    priority: 0,
                    invoke(current, _request, input) {
                        current = setState(current, source, { spent: true });

                        return { state: refresh(current), value: input };
                    },
                });
            }

            function refresh(battle: BattleState) {
                for (const card of cards.all(battle, self.ref.host)) {
                    battle = register(battle, card);
                }

                return battle;
            }

            battle = deck.setHook(battle, self.ref.host, deck.cardAdded, {
                id,
                priority: 0,
                invoke: (battle, card) => ({
                    state: register(battle, cards.ref(card).get(battle)!),
                    value: undefined,
                }),
            });

            return refresh(battle);
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/discount`;
            battle = deck.removeHook(battle, self.ref.host, deck.cardAdded, id);

            for (const card of cards.all(battle, self.ref.host).filter(rhine)) {
                battle = deck.replace(battle, cards.dp.removeCostContribution(card, id));
                battle = cards.removeHook(battle, cards.ref(card), cards.beforeDeploy, id);
            }

            return battle;
        },
    };
}

export function createRosterEffects({ discount }: Parameters): readonly InitialDeploymentEffect[] {
    if (!discount) {
        return [];
    }

    return [
        initialDeploymentEffect({
            resistable: false,
            durable: false,
            enabled: true,
            expiration: { type: "INFINITE" },
            definition: discountEffect(discount.base, discount.first),
        }),
    ];
}
