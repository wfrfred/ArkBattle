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
    player: room.PlayerIndex,
    chess: room.ChessId,
    offer: room.OfferId,
) {
    const quote = room.quoteCommand(match, player, { type: "CHESS", chess });
    if (quote) {
        room.useCommand(match, player, quote);
    }
    room.quotePurchase(match, player, offer);
    // @ts-expect-error 席位和棋子编号不能互用。
    room.quotePurchase(match, chess, offer);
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
    // @ts-expect-error 内容规则不能绕过领域操作重写玩家。
    rules.replacePlayer;
}
