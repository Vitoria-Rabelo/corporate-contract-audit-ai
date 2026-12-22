/*
  Warnings:

  - A unique constraint covering the columns `[contractId,sourceKey]` on the table `audit_exceptions` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "audit_exceptions" ADD COLUMN     "sourceKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "audit_exceptions_contractId_sourceKey_key" ON "audit_exceptions"("contractId", "sourceKey");
