/*
  Warnings:

  - You are about to drop the column `amountRequest` on the `LoanApplication` table. All the data in the column will be lost.
  - Added the required column `amountRequested` to the `LoanApplication` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "LoanApplication" DROP COLUMN "amountRequest",
ADD COLUMN     "amountRequested" DECIMAL(65,30) NOT NULL;
