-- AlterTable
-- Old-round recommendations are archived (not deleted) when a new voting
-- round opens, so the "Upcoming Recommendations" list starts fresh while
-- recommender attribution is preserved for current nominees and past winners.
ALTER TABLE `Recommendation` MODIFY `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED') NOT NULL DEFAULT 'PENDING';
