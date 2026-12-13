import { world, system, ItemStack } from "@minecraft/server";

// ==================== 1. ПРИВЕТСТВИЕ ====================
world.afterEvents.playerSpawn.subscribe((eventData) => {
    if (eventData.initialSpawn) {
        eventData.player.sendMessage("§a[Система] Мод «Призыв Босса» загружен!");
        eventData.player.sendMessage("§eЧтобы скрафтить блок, напиши в чат: §fкрафт босс");
        eventData.player.sendMessage("§7(Нужно: 1 Алмаз, 1 Золото, 1 Голова Визера)");
    }
});

// ==================== 2. КРАФТ В ЧАТЕ ====================
world.beforeEvents.chatSend.subscribe((eventData) => {
    const player = eventData.sender;
    const msg = eventData.message.trim().toLowerCase();

    if (msg === "крафт босс") {
        eventData.cancel = true;
        const inv = player.getComponent("inventory").container;
        
        let hasDiamond = false;
        let hasGold = false;
        let hasHead = false;
        
        // Ищем предметы в инвентаре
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

            // Создаем кастомную магму (только крафченную)
            const magma = new ItemStack("minecraft:magma", 1);
            magma.nameTag = "§cПризыв Босса";
            // Секретное свойство: добавляем в лор текст-ключ
            magma.setLore(["§7Поставь на землю, чтобы призвать Визера!", "§0crafted_boss_item"]); 
            
            try {
                inv.addItem(magma);
                player.sendMessage("§a[Крафт] Успешно! Ты скрафтил «Призыв Босса».");
            } catch {
                player.dimension.spawnItem(magma, player.location);
                player.sendMessage("§cИнвентарь полон, блок выпал на землю.");
            }
        } else {
            player.sendMessage("§c[Крафт] Нужно: 1 Алмаз, 1 Золотой слиток, 1 Голова Визера.");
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

// ==================== 3. СПАВН БОССА (ТОЛЬКО ИЗ КРАФЧЕННОЙ МАГМЫ) ====================
world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
    const player = eventData.player;
    const block = eventData.block;
    const item = player.getComponent("inventory").container.getItem(player.selectedSlotIndex);

    // Если поставлена магма
    if (block.typeId === "minecraft:magma" && item) {
        // Проверяем, есть ли у неё секретное свойство (текст в лоре)
        const lore = item.getLore();
        const isCrafted = lore && lore.includes("§0crafted_boss_item");

        if (isCrafted) {
            // Убираем блок
            block.setType("minecraft:air");
            
            // Спавним Визера
            try {
                player.dimension.spawnEntity("minecraft:wither", block.location);
                world.sendMessage(`§c[Босс] §e${player.name} призвал Визера! Готовьтесь к битве!`);
            } catch (e) {
                player.sendMessage("§cНе удалось заспавнить Визера. Возможно, здесь нет места.");
            }
        } else {
            // Если это обычная магма (не крафченная)
            player.sendMessage("§c[Ошибка] Эта магма не обладает силой призыва! Её нужно скрафтить (напиши «крафт босс»).");
            // Блок НЕ удаляем, пусть стоит.
        }
    }
});

// ==================== 4. НАГРАДА ЗА УБИЙСТВО ====================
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

            world.sendMessage(`§6[Босс] §eВизер убит! На месте его смерти появился Легендарный Сундук с лутом!`);
        } else {
            // Если блок нельзя поставить (например, в воздухе)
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
