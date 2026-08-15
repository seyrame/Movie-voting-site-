-- AlterTable
ALTER TABLE `MovieEvents` MODIFY `title` VARCHAR(200) NOT NULL,
    MODIFY `description` TEXT NULL;

-- AlterTable
ALTER TABLE `Movies` MODIFY `overview` TEXT NULL;

-- AlterTable
ALTER TABLE `Recommendation` MODIFY `reason` TEXT NULL;
