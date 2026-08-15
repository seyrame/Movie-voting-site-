-- CreateTable
CREATE TABLE `EventMemories` (
    `id` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `kind` ENUM('IMAGE', 'VIDEO') NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `caption` VARCHAR(300) NULL,
    `name` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EventMemories_eventId_idx`(`eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `EventMemories` ADD CONSTRAINT `EventMemories_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `MovieEvents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
