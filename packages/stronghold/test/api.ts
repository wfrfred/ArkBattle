import type { State as BattleState } from "arkbattle/core/battle/state.js";
import * as room from "arkbattle-stronghold";
import * as rules from "arkbattle-stronghold/core";

const bonus = {
    id: "bonus",
    battle: "DEPLOYED",
    garrison: null,
    covenant: "YAN",
    inheritOnPromotion: false,
} satisfies rules.ChessEffectDefinition;

export const targetCommand = {
    id: "select-carrier",
    cost: 1,
    target: "CHESS",
    usage: { type: "ROUND", count: 1 },
    duringRecruitment: false,
    execute: (match, { player, target }) =>
        rules.installPlayerEffect(match, player, {
            target,
            definition: bonus,
            lifetime: "NEXT_BATTLE",
            amount: 1,
            source: null,
        }),
} satisfies rules.CommandDefinition;

function consumer(
    match: room.MatchState,
    battle: BattleState,
    player: room.Ref<room.PlayerState>,
    chess: room.ChessId,
    position: room.ShopPosition,
    item: room.ShopSlot<room.EquipmentInput>,
) {
    const self = player.get(match)!;
    // @ts-expect-error 玩家引用只能从对局状态读取。
    player.get(battle);
    const keepPage: rules.Hook<rules.shop.RefreshContext, rules.shop.Page> = {
        id: "keep-page",
        priority: 0,
        accepts: (_, { source }) => source !== "RULE",
        invoke: (state, _, value) => ({ state, value }),
    };
    self.hooks.set(rules.shop.beforeStock, keepPage);
    // @ts-expect-error 抽取前只能修改候选池，不能传入商品页。
    self.hooks.set(rules.shop.beforeDraw, keepPage);
    // @ts-expect-error 上架完成后的通知不携带可改写的页面。
    self.hooks.set(rules.shop.refreshed, keepPage);
    rules.shop.refresh(match, player);
    rules.shop.roundRefresh(match, player);
    rules.shop.manualRefresh(match, player);
    const sale: rules.Contribution<rules.shop.PriceInput> = {
        id: "sale",
        group: null,
        value: (_, { product }) =>
            rules.shop.isOperator(product) ? { override: null, discount: 1 } : null,
    };
    rules.shop.setPurchasePriceContribution(self, sale);
    const delivery: rules.Hook<rules.shop.PurchaseContext, rules.shop.Product> = {
        id: sale.id,
        priority: 0,
        invoke: (state, _, value) => ({ state, value }),
    };
    self.hooks.set(rules.shop.beforeDelivery, delivery);
    // @ts-expect-error 成交通知不能改写交付物。
    self.hooks.set(rules.shop.purchased, delivery);
    // @ts-expect-error 获得次数贡献必须返回数字。
    rules.setGainCountContribution(self, { id: "extra", group: null, value: () => true });

    const quote = room.quoteCommand(match, player, { type: "CHESS", chess });
    if (quote) {
        room.applyInput(match, player, { type: "USE_COMMAND", quote });
    }
    const purchase: room.PlayerInput = { type: "PURCHASE", position };
    room.applyInput(match, player, purchase);
    const operator: room.ShopPosition<"operators"> = { row: "operators", index: 0 };
    const unit = room.getSlot(self.shop.page, operator);
    const gear = room.getSlot(self.shop.page, { row: "equipment", index: 0 });
    rules.shop.setSlot(match, player, operator, unit);
    rules.shop.setSlot(match, player, { row: "equipment", index: 1 }, gear);
    rules.shop.setSlot(match, player, position, null);
    // @ts-expect-error 行未确定时只能清空栏位。
    rules.shop.setSlot(match, player, position, item);
    // @ts-expect-error 装备不能放进干员栏。
    rules.shop.setSlot(match, player, operator, item);
    // @ts-expect-error 干员不能放进装备栏。
    rules.shop.setSlot(match, player, { row: "equipment", index: 0 }, unit);
    // @ts-expect-error 席位和棋子编号不能互用。
    room.applyInput(match, chess, purchase);
    // @ts-expect-error 玩家目标没有棋子的晋升和驻守语义。
    rules.installPlayerEffect(match, player, {
        target: { type: "PLAYER" },
        definition: bonus,
        lifetime: "MATCH",
        amount: 1,
        source: null,
    });
    // @ts-expect-error 房间请求不能发放规则奖励。
    room.acquireChess;
}
