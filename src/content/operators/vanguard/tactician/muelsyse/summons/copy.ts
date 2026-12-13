import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { forceDisarm } from "../../../../../../core/effects/abnormal/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../../core/unit/index.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import { isOperator } from "../../../../common/roster.js";
import { activeOwner, type Owner } from "../../../../common/summon-owner.js";
import { isLive } from "../../rally-point.js";
import type { Parameters } from "../parameters.js";
import { rhine } from "../talent.js";
import type { Main, Memory } from "./flow.js";
import { applyImprint, sample, imprintId } from "./imprint.js";

const transition: effects.Definition<object, Main> = {
    id: "muelsyse/change",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            skills.setRestriction("activationRestrictions", {
                id: `@effect/${self.id}/change`,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            skills.removeRestriction("activationRestrictions", `@effect/${self.id}/change`),
        ),
};

const change = effects.composeEffect(transition, [forceDisarm]);

const deny: cards.Deployment = { canDeploy: () => false, deploy: (battle) => battle };

interface Window {
    readonly cards: readonly Ref<cards.Card>[];
}

export function createCopy(
    owner: Owner,
    flow: Parameters["flow"],
    clear: (battle: BattleState, host: Ref<Main>) => BattleState,
): skills.Definition<Memory, Window, Main> {
    const resolveOwner = activeOwner(owner);
    const { id: skillId, sp, cost, durationTicks } = flow.window;

    function selection(host: Ref<Main>, active: skills.ActivationRef): cards.Deployment {
        return {
            canDeploy(state, { card, tilePosition, direction }) {
                const donor = card.get(state);

                return (
                    direction !== null &&
                    active.get(state)?.lifecycle === "ACTIVE" &&
                    isLive(state, host) &&
                    resolveOwner(state) !== undefined &&
                    at(state.battlefield, tilePosition)?.occupant === host &&
                    donor !== undefined &&
                    isOperator(donor) &&
                    cards.isInHand(state, donor)
                );
            },
            deploy(state, { card, direction }) {
                if (direction === null) {
                    return state;
                }

                const snapshot = cards.queryUnit(state, card, (dummy, unit) =>
                    sample(dummy, unit, direction, flow.scale),
                );
                if (!snapshot) {
                    return state;
                }

                const matching = rhine(card.get(state)!);
                state = resetAttack(state, host, "normal-attack");
                state = clear(state, host);

                if (active.get(state)?.lifecycle !== "ACTIVE") {
                    return state;
                }

                state = applyImprint(state, host, snapshot, matching ? card : null);

                if (active.get(state)?.lifecycle !== "ACTIVE" || !isLive(state, host)) {
                    return state;
                }

                state = effects.install(state, host, change, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "DEADLINE", tick: state.tick + 20 },
                }).state;
                state = skills.finish(state, active);
                const source = resolveOwner(state)?.get(state);
                if (matching && flow.copySp && source && skills.hasSkill(source)) {
                    state = skills.modify(state, ref(source), flow.copySp, false).state;
                }

                return state;
            },
        };
    }

    return {
        id: skillId,
        sp,
        initialize: (battle) => ({
            state: battle,
            value: { enteredAt: battle.tick, copy: null, donor: null, casts: 0 },
        }),
        onEnter(battle, host) {
            battle = update(
                battle,
                host,
                blocker.setCapacityContribution({
                    id: imprintId,
                    group: null,
                    value: [{ type: "ADD", value: flow.block }],
                }),
            );

            if (!flow.firstSp) {
                return battle;
            }

            const card = cardForUnit(battle, host);

            return card &&
                battle.deployment.history.find((entry) => entry.card === card)?.unit === host
                ? skills.modify(battle, host, flow.firstSp, false).state
                : battle;
        },
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            accepts(battle, host) {
                const source = resolveOwner(battle)?.get(battle);

                return (
                    source !== undefined &&
                    isLive(battle, host) &&
                    (!skills.hasSkill(source) || source.skill.activation === null)
                );
            },
            initialize: (battle) => ({
                state: { cards: cards.all(battle).map(cards.ref).toArray() },
                duration: { type: "TIME", durationTicks },
            }),
            onStart(battle, host, self) {
                const copy = selection(host, ref(self));

                for (const card of self.state.cards) {
                    battle = cards.setDeploymentContribution(
                        battle,
                        card,
                        `muelsyse/copy/${host.id}`,
                        10,
                        isOperator(card.get(battle)!) ? copy : deny,
                    );
                }

                return battle;
            },
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onEnd(battle, host, self) {
                for (const card of self.state.cards) {
                    if (card.get(battle)) {
                        battle = cards.removeDeploymentContribution(
                            battle,
                            card,
                            `muelsyse/copy/${host.id}`,
                        );
                    }
                }

                return battle;
            },
        },
    };
}
