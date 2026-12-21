-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'AUDITOR', 'READ_ONLY');

-- CreateEnum
CREATE TYPE "ContractEventType" AS ENUM ('ORIGINAL', 'PRICE_ADJUSTMENT', 'FINANCIAL_AMENDMENT', 'EXTENSION', 'SUSPENSION', 'RESUMPTION', 'EARLY_TERMINATION');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('INVOICE', 'REVERSAL');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('ORIGINAL_CONTRACT', 'AMENDMENT', 'SUSPENSION', 'TERMINATION', 'OTHER');

-- CreateEnum
CREATE TYPE "DecisionType" AS ENUM ('CONFIRM', 'REJECT');

-- CreateEnum
CREATE TYPE "FeedbackReason" AS ENUM ('FALSE_POSITIVE', 'CONTRACT_EXCEPTION', 'INCORRECT_SOURCE_DATA', 'DUPLICATE_ALERT', 'OTHER');

-- CreateEnum
CREATE TYPE "AuditExceptionType" AS ENUM ('UNIT_PRICE_DIVERGENCE', 'QUANTITY_DIVERGENCE', 'SLA_DIVERGENCE', 'OUTSIDE_VALIDITY', 'SUSPENDED_SERVICE', 'AFTER_TERMINATION', 'INSUFFICIENT_BALANCE', 'MISSING_MEASUREMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "regionals" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "regionals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'READ_ONLY',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "regionalId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "categoryCode" TEXT NOT NULL,
    "originalStartDate" DATE NOT NULL,
    "originalEndDate" DATE NOT NULL,
    "initialCeiling" DECIMAL(18,2) NOT NULL,
    "regionalId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_events" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "type" "ContractEventType" NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "newEndDate" DATE,
    "suspensionEndDate" DATE,
    "ceilingDelta" DECIMAL(18,2),
    "description" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_item_prices" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "itemCode" TEXT NOT NULL,
    "unitPrice" DECIMAL(18,4) NOT NULL,
    "validFrom" DATE NOT NULL,
    "validTo" DATE,
    "sourceSequenceId" TEXT,
    "amendmentNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_item_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "measurements" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "bulletinId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "serviceDate" DATE NOT NULL,
    "approvedAt" DATE,
    "quantity" DECIMAL(18,4) NOT NULL,
    "slaAchieved" DECIMAL(5,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_movements" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "documentNumber" TEXT NOT NULL,
    "bulletinRef" TEXT,
    "movementType" "MovementType" NOT NULL,
    "issueDate" DATE NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "unitPrice" DECIMAL(18,4) NOT NULL,
    "totalAmount" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "sourceId" TEXT NOT NULL,
    "type" "DocumentType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentText" TEXT NOT NULL,
    "contentHash" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_decisions" (
    "id" UUID NOT NULL,
    "auditExceptionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "decision" "DecisionType" NOT NULL,
    "reason" "FeedbackReason",
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_exceptions" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "documentId" UUID,
    "type" "AuditExceptionType" NOT NULL,
    "status" "AuditStatus" NOT NULL DEFAULT 'PENDING',
    "severity" "Severity" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "competenceDate" DATE,
    "expectedAmount" DECIMAL(18,2),
    "chargedAmount" DECIMAL(18,2),
    "differenceAmount" DECIMAL(18,2),
    "calculationDetails" JSONB,
    "clauseReference" TEXT,
    "clauseText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "regionals_code_key" ON "regionals"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_regionalId_idx" ON "users"("regionalId");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_regionalId_code_key" ON "contracts"("regionalId", "code");

-- CreateIndex
CREATE INDEX "contract_events_contractId_effectiveDate_idx" ON "contract_events"("contractId", "effectiveDate");

-- CreateIndex
CREATE INDEX "contract_item_prices_contractId_itemCode_validFrom_idx" ON "contract_item_prices"("contractId", "itemCode", "validFrom");

-- CreateIndex
CREATE INDEX "measurements_contractId_bulletinId_idx" ON "measurements"("contractId", "bulletinId");

-- CreateIndex
CREATE INDEX "measurements_contractId_serviceDate_idx" ON "measurements"("contractId", "serviceDate");

-- CreateIndex
CREATE INDEX "invoice_movements_contractId_documentNumber_idx" ON "invoice_movements"("contractId", "documentNumber");

-- CreateIndex
CREATE INDEX "invoice_movements_contractId_bulletinRef_idx" ON "invoice_movements"("contractId", "bulletinRef");

-- CreateIndex
CREATE UNIQUE INDEX "documents_contractId_sourceId_key" ON "documents"("contractId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_contractId_id_key" ON "documents"("contractId", "id");

-- CreateIndex
CREATE INDEX "audit_decisions_auditExceptionId_idx" ON "audit_decisions"("auditExceptionId");

-- CreateIndex
CREATE INDEX "audit_decisions_userId_idx" ON "audit_decisions"("userId");

-- CreateIndex
CREATE INDEX "audit_exceptions_contractId_status_idx" ON "audit_exceptions"("contractId", "status");

-- CreateIndex
CREATE INDEX "audit_exceptions_status_severity_idx" ON "audit_exceptions"("status", "severity");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_regionalId_fkey" FOREIGN KEY ("regionalId") REFERENCES "regionals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_regionalId_fkey" FOREIGN KEY ("regionalId") REFERENCES "regionals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_events" ADD CONSTRAINT "contract_events_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_item_prices" ADD CONSTRAINT "contract_item_prices_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_movements" ADD CONSTRAINT "invoice_movements_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_decisions" ADD CONSTRAINT "audit_decisions_auditExceptionId_fkey" FOREIGN KEY ("auditExceptionId") REFERENCES "audit_exceptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_decisions" ADD CONSTRAINT "audit_decisions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_exceptions" ADD CONSTRAINT "audit_exceptions_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_exceptions" ADD CONSTRAINT "audit_exceptions_contractId_documentId_fkey" FOREIGN KEY ("contractId", "documentId") REFERENCES "documents"("contractId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
