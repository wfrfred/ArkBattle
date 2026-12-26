import { activeCovenants } from "../covenant/index.js";
import { activePlayerEffects } from "../effects.js";
import { collectGarrisons } from "../garrison.js";
import { dispatch, invokeAll } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PurchaseAdjustment, PurchaseContext } from "../shop/purchase.js";
import type { RefreshContext, ShopRefreshedContext } from "../shop/refresh.js";
import type { RefreshRequirement } from "../shop/stock.js";

export function purchaseAdjustments(
    match: MatchState,
    context: PurchaseContext,
): readonly PurchaseAdjustment[] {
    const { player, offer } = context;
    const self = match.players[player]!;
    const item = offer.product;
    const adjustments = [
        ...(self.strategy.definition.contributions?.purchase ?? []),
        ...activeCovenants(match, player).flatMap(
            (c) => c.definition.contributions?.purchase ?? [],
        ),
    ];
    if (item.type === "OPERATOR") {
        adjustments.push(...(item.definition.contributions?.purchase ?? []));
    }

    const values = adjustments.map((resolve) => resolve(match, context));

    for (const effect of activePlayerEffects(match, context.player)) {
        for (const resolve of effect.definition.contributions?.purchase ?? []) {
            values.push(resolve(match, { ...context, effect }));
        }
    }

    return values.filter((value) => value !== null);
}

export function refreshRequirements(
    match: MatchState,
    context: RefreshContext,
): readonly RefreshRequirement[] {
    const self = match.players[context.player]!;
    const contributions = [
        ...(self.strategy.definition.contributions?.refresh ?? []),
        ...activeCovenants(match, context.player).flatMap(
            (c) => c.definition.contributions?.refresh ?? [],
        ),
    ];
    const requirements = contributions.flatMap((resolve) => resolve(match, context));

    for (const effect of activePlayerEffects(match, context.player)) {
        for (const resolve of effect.definition.contributions?.refresh ?? []) {
            requirements.push(...resolve(match, { ...context, effect }));
        }
    }

    return requirements;
}

export function notifyRefresh(match: MatchState, context: ShopRefreshedContext): MatchState {
    const { player } = context;
    const strategy = match.players[player]!.strategy.definition;
    const covenants = activeCovenants(match, player).filter(
        (c) => c.definition.hooks?.shopRefreshed?.length,
    );
    const garrisons = collectGarrisons(
        match,
        context,
        (definition) => definition.hooks?.shopRefreshed,
    );
    match = dispatch(match, strategy.hooks?.shopRefreshed, context);

    for (const { definition } of covenants) {
        match = dispatch(match, definition.hooks?.shopRefreshed, context, (current) =>
            activeCovenants(current, player).some((c) => c.definition === definition),
        );
    }

    return invokeAll(match, garrisons);
}
