import { world, system, ItemStack } from "@minecraft/server";

// ==================== 1. ПРИВЕТСТВИЕ ====================
world.afterEvents.playerSpawn.subscribe((eventData) => {
    if (eventData.initialSpawn) {
        eventData.player.sendMessage("§a[Система] Мод «Призыв Босса» загружен!");
        eventData.player.sendMessage("§eЧтобы скрафтить, положи в инвентарь Алмаз, Золото и Голову Визера, затем поставь ЛЮБОЙ блок!");
    }
});

// ==================== 2. КРАФТ ПРИ ПОСТАНОВКЕ БЛОКА ====================
world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
    const player = eventData.player;
    const block = eventData.block;

    // Если игрок ставит саму магму — пропускаем (это будет спавн босса)
    if (block.typeId === "minecraft:magma") return;

    // Если игрок поставил любой другой блок, проверяем инвентарь
    const inv = player.getComponent("inventory").container;
    
    let hasDiamond = false;
    let hasGold = false;
    let hasHead = false;
    
    for (let i = 0; i < inv.size; i++) {
        const item = inv.getItem(i);
        if (!item) continue;
        if (item.typeId === "minecraft:diamond") hasDiamond = true;
        if (item.typeId === "minecraft:gold_ingot") hasGold = true;
        if (item.typeId === "minecraft:wither_skeleton_skull") hasHead = true;
    }

    if (hasDiamond && hasGold && hasHead) {
        // Забираем предметы
        removeItemById(inv, "minecraft:diamond", 1);
        removeItemById(inv, "minecraft:gold_ingot", 1);
        removeItemById(inv, "minecraft:wither_skeleton_skull", 1);

        // Создаем кастомную магму
        const magma = new ItemStack("minecraft:magma", 1);
        magma.nameTag = "§cПризыв Босса";
        magma.setLore(["§7Поставь на землю, чтобы призвать Визера!", "§0crafted_boss_item"]); 
        
        try {
            inv.addItem(magma);
            player.sendMessage("§a[Крафт] Успешно! Ты скрафтил «Призыв Босса».");
        } catch {
            player.dimension.spawnItem(magma, player.location);
            player.sendMessage("§cИнвентарь полон, блок выпал на землю.");
        }
    }
});

// Вспомогательная функция для удаления предметов
function removeItemById(inventory, typeId, amount) {
    for (let i = 0; i < inventory.size; i++) {
        const item = inventory.getItem(i);
        if (item && item.typeId === typeId) {
            if (item.amount > amount) {
                item.amount -= amount;
                inventory.setItem(i, item);
            } else {
                inventory.setItem(i, undefined);
            }
            return;
        }
    }
}

// ==================== 3. СПАВН БОССА ====================
world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
    const player = eventData.player;
    const block = eventData.block;
    const item = player.getComponent("inventory").container.getItem(player.selectedSlotIndex);

    if (block.typeId === "minecraft:magma" && item) {
        const lore = item.getLore();
        const isCrafted = lore && lore.includes("§0crafted_boss_item");

        if (isCrafted) {
            block.setType("minecraft:air");
            try {
                player.dimension.spawnEntity("minecraft:wither", block.location);
                world.sendMessage(`§c[Босс] §e${player.name} призвал Визера! Готовьтесь к битве!`);
            } catch (e) {
                player.sendMessage("§cНе удалось заспавнить Визера.");
            }
        } else {
            player.sendMessage("§c[Ошибка] Эта магма не обладает силой призыва! Её нужно скрафтить.");
        }
    }
});

// ==================== 4. НАГРАДА ====================
world.afterEvents.entityDie.subscribe((eventData) => {
    const entity = eventData.deadEntity;
    
    if (entity.typeId === "minecraft:wither") {
        const location = entity.location;
        const overworld = world.getDimension("overworld");

        const x = Math.floor(location.x);
        const y = Math.floor(location.y);
        const z = Math.floor(location.z);
        
        const chestBlock = overworld.getBlock({ x, y, z });
        if (chestBlock) {
            chestBlock.setType("minecraft:chest");
            
            system.run(() => {
                const container = chestBlock.getComponent("inventory")?.container;
                if (container) {
                    const loot = [
                        new ItemStack("minecraft:netherite_block", 2),
                        new ItemStack("minecraft:nether_star", 2),
                        new ItemStack("minecraft:enchanted_golden_apple", 8),
                        new ItemStack("minecraft:elytra", 1),
                        new ItemStack("minecraft:diamond_block", 10),
                        new ItemStack("minecraft:totem_of_undying", 2),
                        new ItemStack("minecraft:beacon", 1)
                    ];

                    for (let i = 0; i < loot.length; i++) {
                        const slot = Math.floor(Math.random() * 27);
                        container.setItem(slot, loot[i]);
                    }
                }
            });

            world.sendMessage(`§6[Босс] §eВизер убит! Появился Легендарный Сундук с лутом!`);
        } else {
            const lootItems = [
                new ItemStack("minecraft:netherite_block", 2),
                new ItemStack("minecraft:nether_star", 2),
                new ItemStack("minecraft:enchanted_golden_apple", 8),
                new ItemStack("minecraft:elytra", 1),
                new ItemStack("minecraft:diamond_block", 10)
            ];
            lootItems.forEach(item => overworld.spawnItem(item, location));
            world.sendMessage(`§6[Босс] §eВизер убит! Лут выпал на землю!`);
        }
    }
});
