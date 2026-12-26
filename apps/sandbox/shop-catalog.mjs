// Stronghold's SHOP_EXCLUDED_ITEMS: effect rewards still marked visible in trapShopChessDatas.
const rewardOnly = new Set(["eff_acarm045", "eff_acarm043", "eff_acarm044", "eff_acarm042"]);

function plainText(text) {
    return text
        .replace(/<[@$/][^>]*>/g, "")
        .replace(/<([^>]+)>/g, "【$1】")
        .replace(/\\n/g, "\n")
        .trim();
}

function shopOperators(season, operatorModules) {
    const operators = [];
    for (const card of Object.values(season.charShopChessDatas)) {
        const { chessId: id, chessLevel: tier, tmplId, charId, isHidden } = card;
        const operatorId = tmplId ?? charId;
        if (isHidden || !operatorId || !operatorModules.has(operatorId)) continue;
        const { bondIds, desc } = season.charChessDataDict[id];
        const price = season.shopCharChessInfoData[tier].find((row) => !row.isGolden);
        operators.push({
            id,
            operatorId,
            skillIndex: card.defaultSkillIndex,
            moduleId: card.defaultUniEquipId,
            tier,
            price: price.purchasePrice,
            bonds: bondIds.map((id) => ({ id, name: season.bondInfoDict[id].name })),
            description: plainText(desc),
        });
    }
    return operators;
}

function shopItem(season, card) {
    const id = card.itemId;
    const item = season.trapChessDataDict[id];
    const effect = season.effectInfoDataDict[item.effectId];
    let description = plainText(effect.effectDesc);
    if (description.includes("{showtag_value_1}")) {
        const [buff] = season.effectBuffInfoDataDict[item.effectId];
        const initial = buff.blackboard.find((entry) => entry.key === "value").value;
        description = description.replace("{showtag_value_1}", `初始${initial}点`);
    }
    return {
        id,
        iconId: card.trapId,
        name: effect.effectName,
        tier: card.itemLevel,
        price: item.purchasePrice,
        description,
    };
}

export function shopCatalog(season, mode, operatorModules) {
    const { shopRefreshPrice, maxDeckChessCnt, maxDeckEquipmentChessCnt } = season.constData;
    const levels = Object.values(season.shopLevelDataDict[mode]).map((row, index, rows) => ({
        level: row.shopLevel,
        upgradePrice: index === rows.length - 1 ? null : row.initialUpgradePrice,
        operatorCount: row.charChessCount,
        itemCount: row.itemCount,
    }));
    const items = Object.values(season.trapShopChessDatas)
        .filter(
            (card) =>
                !card.hideInShop && !rewardOnly.has(season.trapChessDataDict[card.itemId].effectId),
        )
        .map((card) => shopItem(season, card));
    return {
        levels,
        refreshPrice: shopRefreshPrice,
        benchSize: maxDeckChessCnt,
        equipmentSlots: maxDeckEquipmentChessCnt,
        operators: shopOperators(season, operatorModules),
        items,
    };
}
