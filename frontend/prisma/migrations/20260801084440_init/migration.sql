-- CreateTable
CREATE TABLE `MovieEvents` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `votingStart` DATETIME(3) NULL,
    `votingEnd` DATETIME(3) NULL,
    `watchDate` DATETIME(3) NULL,
    `status` ENUM('UPCOMING', 'ACTIVE', 'CLOSED', 'COMPLETED') NOT NULL DEFAULT 'UPCOMING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Movies` (
    `id` VARCHAR(191) NOT NULL,
    `tmdbId` INTEGER NULL,
    `title` VARCHAR(191) NOT NULL,
    `posterUrl` VARCHAR(191) NULL,
    `backdropUrl` VARCHAR(191) NULL,
    `overview` VARCHAR(191) NULL,
    `releaseDate` DATETIME(3) NULL,
    `runtime` INTEGER NULL,
    `rating` DOUBLE NULL,
    `genre` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Movies_tmdbId_key`(`tmdbId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Recommendation` (
    `id` VARCHAR(191) NOT NULL,
    `movieId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Recommendation_movieId_idx`(`movieId`),
    INDEX `Recommendation_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EventMovies` (
    `id` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `movieId` VARCHAR(191) NOT NULL,

    INDEX `EventMovies_eventId_idx`(`eventId`),
    INDEX `EventMovies_movieId_idx`(`movieId`),
    UNIQUE INDEX `EventMovies_eventId_movieId_key`(`eventId`, `movieId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Vote` (
    `id` VARCHAR(191) NOT NULL,
    `eventMovieId` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `deviceIdentifier` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Vote_eventMovieId_idx`(`eventMovieId`),
    INDEX `Vote_eventId_idx`(`eventId`),
    UNIQUE INDEX `Vote_eventId_deviceIdentifier_key`(`eventId`, `deviceIdentifier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PreviousWinners` (
    `id` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `movieId` VARCHAR(191) NOT NULL,
    `votes` INTEGER NOT NULL,
    `completedDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PreviousWinners_eventId_key`(`eventId`),
    INDEX `PreviousWinners_movieId_idx`(`movieId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Recommendation` ADD CONSTRAINT `Recommendation_movieId_fkey` FOREIGN KEY (`movieId`) REFERENCES `Movies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventMovies` ADD CONSTRAINT `EventMovies_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `MovieEvents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventMovies` ADD CONSTRAINT `EventMovies_movieId_fkey` FOREIGN KEY (`movieId`) REFERENCES `Movies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Vote` ADD CONSTRAINT `Vote_eventMovieId_fkey` FOREIGN KEY (`eventMovieId`) REFERENCES `EventMovies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Vote` ADD CONSTRAINT `Vote_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `MovieEvents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PreviousWinners` ADD CONSTRAINT `PreviousWinners_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `MovieEvents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PreviousWinners` ADD CONSTRAINT `PreviousWinners_movieId_fkey` FOREIGN KEY (`movieId`) REFERENCES `Movies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
