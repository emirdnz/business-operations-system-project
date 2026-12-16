-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'YONETIM', 'MUHASEBE', 'URETIM_SEFI', 'OPERATOR', 'DEPO', 'SATIS', 'PORTAL', 'IZLEYICI');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('ALINDI', 'URETIMDE', 'KALITE', 'FATURA_BEKLIYOR', 'SEVK_BEKLIYOR', 'KISMI_TESLIM', 'TAMAMLANDI', 'TESLIM', 'IPTAL');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('TASLAK', 'GONDERILDI', 'REVIZE', 'KABUL', 'RED');

-- CreateEnum
CREATE TYPE "WorkOrderStatus" AS ENUM ('BEKLIYOR', 'URETIMDE', 'TAMAMLANDI', 'IPTAL');

-- CreateEnum
CREATE TYPE "ExternalOperationType" AS ENUM ('KAPLAMA', 'ISIL_ISLEM', 'TASLAMA', 'POLISAJ', 'FASON_FREZE', 'LAZER_KESIM', 'DIGER');

-- CreateEnum
CREATE TYPE "ExternalOperationStatus" AS ENUM ('BEKLIYOR', 'GONDERILDI', 'KISMI_GELDI', 'TAMAMLANDI');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'OPERATOR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleConfig" (
    "roleKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "permissions" JSONB NOT NULL DEFAULT '[]',
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoleConfig_pkey" PRIMARY KEY ("roleKey")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyType" TEXT,
    "sector" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "tax_number" TEXT,
    "tax_office" TEXT,
    "muhasebeKodu" TEXT,
    "account_code" TEXT,
    "address" TEXT,
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'POTANSIYEL',
    "segment" TEXT,
    "notes" TEXT,
    "searchIndex" TEXT,
    "lastOrderDate" TIMESTAMP(3),
    "paymentTermDays" INTEGER NOT NULL DEFAULT 30,
    "paymentTermType" TEXT NOT NULL DEFAULT 'STANDART',
    "paymentTermDayOfMonth" INTEGER,
    "paymentTermMonths" INTEGER,
    "paymentTermWeek" INTEGER,
    "paymentTermWeekday" INTEGER,
    "bankName" TEXT,
    "iban" TEXT,
    "is_export" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyType" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "tax_number" TEXT,
    "tax_office" TEXT,
    "muhasebeKodu" TEXT,
    "gider_hesap_kodu" TEXT,
    "account_code" TEXT,
    "address" TEXT,
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AKTIF',
    "segment" TEXT,
    "searchIndex" TEXT,
    "lastOrderDate" TIMESTAMP(3),
    "paymentTermDays" INTEGER NOT NULL DEFAULT 30,
    "paymentTermType" TEXT NOT NULL DEFAULT 'STANDART',
    "paymentTermDayOfMonth" INTEGER,
    "paymentTermMonths" INTEGER,
    "paymentTermWeek" INTEGER,
    "paymentTermWeekday" INTEGER,
    "bankName" TEXT,
    "iban" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerContact" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "name" TEXT NOT NULL,
    "title" TEXT,
    "phone" TEXT,
    "landline" TEXT,
    "extension" TEXT,
    "email" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerBankAccount" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "bankName" TEXT,
    "iban" TEXT,
    "branchName" TEXT,
    "branchCode" TEXT,
    "swiftCode" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerActivity" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "reminderDate" TIMESTAMP(3),
    "createdByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "party_product_code" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'HAMMADDE',
    "unit" TEXT NOT NULL DEFAULT 'kg',
    "currentStock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "criticalLevel" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "rawMaterial" TEXT,
    "barLengthMm" DOUBLE PRECISION,
    "netWeightGr" DOUBLE PRECISION,
    "createdByName" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_parts" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "materialId" TEXT NOT NULL,
    "customer_part_code" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "customer_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "lotNo" TEXT,
    "unitPrice" DECIMAL(65,30) DEFAULT 0,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "supplierId" TEXT,
    "orderId" TEXT,
    "customerId" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "lotId" TEXT,
    "deliveryNoteId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "lotNo" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(65,30),
    "supplierId" TEXT,
    "location" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapSale" (
    "id" TEXT NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "unitPrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "buyer" TEXT,
    "customerId" TEXT,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScrapSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNo" TEXT NOT NULL,
    "partyType" TEXT NOT NULL DEFAULT 'MUSTERI',
    "customerId" TEXT,
    "supplierId" TEXT,
    "status" "OrderStatus" NOT NULL DEFAULT 'ALINDI',
    "source" TEXT NOT NULL DEFAULT 'MANUEL',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "totalAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "dueDate" TIMESTAMP(3),
    "leadTimeDays" INTEGER DEFAULT 0,
    "deliveredDate" TIMESTAMP(3),
    "notes" TEXT,
    "noteTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "financialStatus" TEXT NOT NULL DEFAULT 'BEKLIYOR',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdByName" TEXT,
    "historyJson" JSONB DEFAULT '[]',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "quoteId" TEXT,
    "quoteNo" TEXT,
    "customerAgreementNo" TEXT,
    "shippingCompany" TEXT,
    "trackingNumber" TEXT,
    "deliveryNo" TEXT,
    "cancellationReason" TEXT,
    "freightCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "insuranceCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "customsCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "taxRate" INTEGER NOT NULL DEFAULT 20,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderAttachment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "line_no" DOUBLE PRECISION,
    "description" TEXT NOT NULL,
    "productCode" TEXT,
    "partyProductCode" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitPrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "partLength" DECIMAL(65,30),
    "cuttingAllowanceMm" DECIMAL(65,30),
    "processingTime" DECIMAL(65,30),
    "materialChart" DECIMAL(65,30),
    "materialId" TEXT,
    "materialType" TEXT,
    "status" TEXT NOT NULL DEFAULT 'BEKLIYOR',
    "qcApprovedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantityDelivered" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryNote" (
    "id" TEXT NOT NULL,
    "deliveryNo" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ONAYLANDI',
    "vehiclePlate" TEXT,
    "driverName" TEXT,
    "driverPhone" TEXT,
    "shippingCompany" TEXT,
    "trackingNumber" TEXT,
    "recipientName" TEXT,
    "deliveryAddress" TEXT,
    "customerAgreementNo" TEXT,
    "notes" TEXT,
    "freightCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "insuranceCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "customsCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "deliveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByName" TEXT,
    "invoiceId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryNoteItem" (
    "id" TEXT NOT NULL,
    "deliveryNoteId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "line_no" DOUBLE PRECISION,
    "qualityCheckId" TEXT,
    "productCode" TEXT,
    "description" TEXT NOT NULL,
    "quantityDelivered" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'adet',
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "DeliveryNoteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quote" (
    "id" TEXT NOT NULL,
    "quoteNo" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "partyType" TEXT NOT NULL DEFAULT 'MUSTERI',
    "customerId" TEXT,
    "supplierId" TEXT,
    "status" "QuoteStatus" NOT NULL DEFAULT 'TASLAK',
    "source" TEXT NOT NULL DEFAULT 'MANUEL',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "totalAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "taxRate" INTEGER NOT NULL DEFAULT 20,
    "paymentTermDays" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "exchangeRate" DECIMAL(65,30),
    "marginPct" DECIMAL(65,30),
    "validUntil" TIMESTAMP(3),
    "leadTimeDays" INTEGER NOT NULL DEFAULT 0,
    "lostReason" TEXT,
    "notes" TEXT,
    "noteTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sourceProofText" TEXT,
    "officialDocumentExpected" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdByName" TEXT,
    "historyJson" JSONB DEFAULT '[]',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "orderNo" TEXT,
    "freightCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "insuranceCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "customsCostTry" DECIMAL(65,30) NOT NULL DEFAULT 0,

    CONSTRAINT "Quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuoteItem" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "line_no" DOUBLE PRECISION,
    "description" TEXT NOT NULL,
    "productCode" TEXT,
    "partyProductCode" TEXT,
    "materialId" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL,
    "toleranceQty" INTEGER NOT NULL DEFAULT 0,
    "materialType" TEXT NOT NULL,
    "processingTime" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "partLength" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cuttingAllowanceMm" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "materialChart" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "materialKgPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "scrapKgPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netMachinedWeightGr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "platingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "technicalDrawing" TEXT,
    "netWeightCalc" JSONB,
    "unitCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "QuoteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealContact" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT,
    "orderId" TEXT,
    "customerContactId" TEXT,
    "freeTextName" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Machine" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CNC Otomat',
    "brand" TEXT NOT NULL DEFAULT 'Mitsubishi',
    "model" TEXT NOT NULL DEFAULT 'M70A',
    "serialNo" TEXT,
    "year" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "location" TEXT,
    "ownership" TEXT NOT NULL DEFAULT 'KENDI',
    "physicalCondition" TEXT NOT NULL DEFAULT 'IYI',
    "maintenancePeriod" TEXT NOT NULL DEFAULT 'YILLIK',
    "lastService" TIMESTAMP(3),
    "nextService" TIMESTAMP(3),
    "responsible" TEXT,
    "unitCost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "depreciationRate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "purchaseDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'AKTIF',
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "Machine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceRecord" (
    "id" TEXT NOT NULL,
    "machineId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PLANLI',
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "downtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "technician" TEXT,
    "partsReplaced" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MaintenanceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "title" TEXT,
    "startDate" TIMESTAMP(3),
    "phone" TEXT,
    "email" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdByName" TEXT,
    "updatedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "address" TEXT,
    "resumeUrl" TEXT,
    "tcNo" TEXT,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeDocument" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "label" TEXT,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "uploadedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeLeave" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ONAYLANDI',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeLeave_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalary" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ODENDI',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeSalary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeAdvance" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeOvertime" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "regularHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hours" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeOvertime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftAssignment" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "shiftTemplateId" TEXT NOT NULL,
    "employeeId" TEXT,
    "machineId" TEXT,
    "workOrderId" TEXT,
    "routingStepId" TEXT,
    "plannedNetMinutes" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PLANLI',
    "note" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactoryCalendar" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Istanbul',
    "saturdayWorking" BOOLEAN NOT NULL DEFAULT false,
    "sundayWorking" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FactoryCalendar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "crossesMidnight" BOOLEAN NOT NULL DEFAULT false,
    "grossMinutes" INTEGER NOT NULL,
    "netMinutes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftBreak" (
    "id" TEXT NOT NULL,
    "shiftTemplateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ShiftBreak_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftSchedule" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "shiftTemplateId" TEXT NOT NULL,
    "isWorkingDay" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ShiftSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalendarException" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "note" TEXT,
    "isWorking" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CalendarException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkOrder" (
    "id" TEXT NOT NULL,
    "workOrderNo" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderItemId" TEXT,
    "status" "WorkOrderStatus" NOT NULL DEFAULT 'BEKLIYOR',
    "plannedStart" TIMESTAMP(3),
    "plannedEnd" TIMESTAMP(3),
    "notes" TEXT,
    "delayReason" TEXT,
    "delayNote" TEXT,
    "delayUpdatedAt" TIMESTAMP(3),
    "producedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "scrapQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "bomId" TEXT,

    CONSTRAINT "WorkOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutingStep" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "machineId" TEXT,
    "employeeId" TEXT,
    "shiftTemplateId" TEXT,
    "estimatedMinutes" INTEGER,
    "actualMinutes" INTEGER,
    "plannedStart" TIMESTAMP(3),
    "plannedEnd" TIMESTAMP(3),
    "durationUnit" TEXT NOT NULL DEFAULT 'DAKIKA',
    "delayReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'BEKLIYOR',
    "isExternal" BOOLEAN NOT NULL DEFAULT false,
    "isRework" BOOLEAN NOT NULL DEFAULT false,
    "reworkCause" TEXT,
    "reworkNote" TEXT,
    "producedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "scrapQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "operatorNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoutingStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityCheck" (
    "id" TEXT NOT NULL,
    "qualityNo" TEXT,
    "orderId" TEXT,
    "orderItemId" TEXT,
    "workOrderId" TEXT,
    "result" TEXT NOT NULL DEFAULT 'GECTI',
    "approvedQty" DOUBLE PRECISION,
    "measurement" TEXT,
    "defectType" TEXT,
    "scrapCount" INTEGER NOT NULL DEFAULT 0,
    "inspector" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "QualityCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PDF',
    "version" INTEGER NOT NULL DEFAULT 1,
    "filePath" TEXT,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "customerId" TEXT,
    "orderId" TEXT,
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'UYGULAMA',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userName" TEXT,
    "userRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "details" JSONB,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialMovement" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'NAKIT',
    "category" TEXT,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "description" TEXT,
    "serialNo" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "settledDate" TIMESTAMP(3),
    "customerId" TEXT,
    "supplierId" TEXT,
    "orderId" TEXT,
    "bankAccountId" TEXT,
    "invoiceId" TEXT,
    "invoicePaymentId" TEXT,
    "ciroKaynakId" TEXT,
    "exchangeRate" DECIMAL(65,30),
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinancialMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bom" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "description" TEXT,
    "outputQty" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "outputMaterialId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "orderId" TEXT,

    CONSTRAINT "Bom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BomComponent" (
    "id" TEXT NOT NULL,
    "bomId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantityPer" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "BomComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "invoice_type" TEXT NOT NULL DEFAULT 'SATIS',
    "customerId" TEXT,
    "supplierId" TEXT,
    "orderId" TEXT,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(65,30) NOT NULL DEFAULT 20,
    "taxAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "exchange_rate" DECIMAL(65,30),
    "status" TEXT NOT NULL DEFAULT 'TASLAK',
    "payment_status" TEXT NOT NULL DEFAULT 'ODENMEDI',
    "lucaSynced" BOOLEAN NOT NULL DEFAULT false,
    "lucaSyncDate" TIMESTAMP(3),
    "attachment" TEXT,
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "is_imported" BOOLEAN NOT NULL DEFAULT false,
    "kdv_rate" DOUBLE PRECISION DEFAULT 20,
    "kdv_amount" DECIMAL(65,30) DEFAULT 0,
    "tevkifat_rate" TEXT,
    "tevkifat_amount" DECIMAL(65,30) DEFAULT 0,
    "net_total" DECIMAL(65,30) DEFAULT 0,
    "gib_invoice_no" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'adet',
    "unitPrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "expenseType" TEXT,
    "orderItemId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoicePayment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "method" TEXT NOT NULL DEFAULT 'NAKIT',
    "bankAccountId" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoicePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxRecord" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SGK',
    "description" TEXT NOT NULL,
    "amount" DECIMAL(65,30),
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackupLog" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'MANUEL',
    "status" TEXT NOT NULL DEFAULT 'BASARILI',
    "message" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackupLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExcelSyncLog" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "fileName" TEXT,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'BASARILI',
    "message" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "syncedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExcelSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fixture" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "serialNo" TEXT,
    "purchaseDate" TIMESTAMP(3) NOT NULL,
    "purchasePrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'AKTIF',
    "brandModel" TEXT,
    "manufactureYear" TEXT,
    "location" TEXT,
    "ownership" TEXT DEFAULT 'Kendi',
    "workingStatus" TEXT DEFAULT 'Aktif',
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "unit" TEXT DEFAULT 'adet',
    "depreciationRate" DOUBLE PRECISION,
    "maintenancePeriod" TEXT,
    "responsible" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fixture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanySettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "companyName" TEXT NOT NULL DEFAULT 'My Company',
    "contactName" TEXT DEFAULT '—',
    "phone" TEXT DEFAULT '—',
    "email" TEXT DEFAULT '—',
    "taxOffice" TEXT DEFAULT '—',
    "taxNumber" TEXT DEFAULT '—',
    "address" TEXT DEFAULT '—',
    "mersisNo" TEXT DEFAULT '—',
    "logo" TEXT,
    "logoScale" INTEGER NOT NULL DEFAULT 100,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "extension" TEXT DEFAULT '—',
    "landline" TEXT DEFAULT '—',

    CONSTRAINT "CompanySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyBankAccount" (
    "id" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "branchName" TEXT,
    "accountName" TEXT,
    "iban" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostCalculationSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "profitMarginPercent" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "profitMaxPercent" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "defaultTaxRate" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "taxRateOptionsJson" TEXT NOT NULL DEFAULT '[{"rate":0,"label":"%0 (İhracat / Muaf)"},{"rate":10,"label":"%10 KDV"},{"rate":20,"label":"%20 KDV (Standart)"}]',
    "brassScrapCoefficient" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "cuttingAllowanceMm" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "defaultBarLengthMm" DOUBLE PRECISION NOT NULL DEFAULT 3000,
    "barSafetyMarginMm" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "shiftCapacityMinutes" DOUBLE PRECISION NOT NULL DEFAULT 540,
    "dailyMachineCostStandard" DOUBLE PRECISION NOT NULL DEFAULT 8000,
    "dailyMachineCostStainless" DOUBLE PRECISION NOT NULL DEFAULT 10000,
    "vadeMarkupPercentPerMonth" DOUBLE PRECISION NOT NULL DEFAULT 6,
    "defaultScrapKgPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defaultPlatingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costVarianceTolerancePercent" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostCalculationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Complaint" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "orderId" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issue" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'İncelemede',
    "actionTaken" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseRequest" (
    "id" TEXT NOT NULL,
    "requestNo" TEXT,
    "materialId" TEXT,
    "itemName" TEXT,
    "qty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "department" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "priority" TEXT NOT NULL DEFAULT 'Normal',
    "status" TEXT NOT NULL DEFAULT 'Onay Bekliyor',
    "note" TEXT,
    "supplierId" TEXT,
    "customerId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "PurchaseRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxSchedule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'Ödenmedi',
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaxSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseCategory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "taxDeductible" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuickExpense" (
    "id" TEXT NOT NULL,
    "expenseNo" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "vendorName" TEXT NOT NULL,
    "vendorTaxNo" TEXT,
    "subTotal" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "taxRate" INTEGER NOT NULL DEFAULT 20,
    "taxAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "paymentMethod" TEXT NOT NULL DEFAULT 'NAKIT',
    "receiptType" TEXT NOT NULL DEFAULT 'FIS',
    "isOfficialDocument" BOOLEAN NOT NULL DEFAULT false,
    "receiptImagePath" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "paidByEmployeeId" TEXT,
    "isFromAdvance" BOOLEAN NOT NULL DEFAULT false,
    "reimbursementStatus" TEXT NOT NULL DEFAULT 'GEREKMEZ',
    "status" TEXT NOT NULL DEFAULT 'ONAY_BEKLIYOR',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "financialMovementId" TEXT,
    "reimbursementMovementId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuickExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalOperation" (
    "id" TEXT NOT NULL,
    "routingStepId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "operationType" "ExternalOperationType" NOT NULL DEFAULT 'DIGER',
    "sentQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defectQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lostQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitCost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "status" "ExternalOperationStatus" NOT NULL DEFAULT 'BEKLIYOR',
    "note" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ExternalOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HesapPlani" (
    "id" TEXT NOT NULL,
    "kodu" TEXT NOT NULL,
    "adi" TEXT NOT NULL,
    "anaHesapKodu" TEXT,
    "bakiyeKarakteri" TEXT NOT NULL,
    "calismaDurumu" TEXT NOT NULL DEFAULT 'AKTIF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HesapPlani_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FisBaslik" (
    "id" TEXT NOT NULL,
    "fisNo" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL,
    "fisTipi" TEXT NOT NULL,
    "kaynakModul" TEXT NOT NULL,
    "aciklama" TEXT,
    "customerId" TEXT,
    "supplierId" TEXT,
    "invoiceId" TEXT,
    "financialMovementId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FisBaslik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FisDetay" (
    "id" TEXT NOT NULL,
    "fisBaslikId" TEXT NOT NULL,
    "hesapKodu" TEXT NOT NULL,
    "borc" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "alacak" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "aciklama" TEXT,

    CONSTRAINT "FisDetay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dekont" (
    "id" TEXT NOT NULL,
    "dekontNo" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL,
    "tip" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "tutar" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "paraBirimi" TEXT NOT NULL DEFAULT 'TRY',
    "aciklama" TEXT,
    "karsiHesapKodu" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dekont_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_import_logs" (
    "id" TEXT NOT NULL,
    "import_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "imported_by" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "success_count" INTEGER NOT NULL,
    "error_count" INTEGER NOT NULL,
    "details" TEXT,

    CONSTRAINT "invoice_import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_code_key" ON "Customer"("code");

-- CreateIndex
CREATE INDEX "Customer_status_idx" ON "Customer"("status");

-- CreateIndex
CREATE INDEX "Customer_deletedAt_idx" ON "Customer"("deletedAt");

-- CreateIndex
CREATE INDEX "Customer_isDemo_deletedAt_idx" ON "Customer"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "Customer_tax_number_idx" ON "Customer"("tax_number");

-- CreateIndex
CREATE INDEX "Customer_account_code_idx" ON "Customer"("account_code");

-- CreateIndex
CREATE INDEX "Customer_muhasebeKodu_idx" ON "Customer"("muhasebeKodu");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_code_key" ON "Supplier"("code");

-- CreateIndex
CREATE INDEX "Supplier_status_idx" ON "Supplier"("status");

-- CreateIndex
CREATE INDEX "Supplier_deletedAt_idx" ON "Supplier"("deletedAt");

-- CreateIndex
CREATE INDEX "Supplier_isDemo_deletedAt_idx" ON "Supplier"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "Supplier_tax_number_idx" ON "Supplier"("tax_number");

-- CreateIndex
CREATE INDEX "Supplier_account_code_idx" ON "Supplier"("account_code");

-- CreateIndex
CREATE INDEX "Supplier_muhasebeKodu_idx" ON "Supplier"("muhasebeKodu");

-- CreateIndex
CREATE INDEX "CustomerBankAccount_customerId_idx" ON "CustomerBankAccount"("customerId");

-- CreateIndex
CREATE INDEX "CustomerBankAccount_supplierId_idx" ON "CustomerBankAccount"("supplierId");

-- CreateIndex
CREATE INDEX "CustomerActivity_customerId_idx" ON "CustomerActivity"("customerId");

-- CreateIndex
CREATE INDEX "CustomerActivity_supplierId_idx" ON "CustomerActivity"("supplierId");

-- CreateIndex
CREATE INDEX "CustomerActivity_createdAt_idx" ON "CustomerActivity"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Material_code_key" ON "Material"("code");

-- CreateIndex
CREATE INDEX "Material_category_idx" ON "Material"("category");

-- CreateIndex
CREATE INDEX "Material_deletedAt_idx" ON "Material"("deletedAt");

-- CreateIndex
CREATE INDEX "Material_isDemo_deletedAt_idx" ON "Material"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "customer_parts_customerId_customer_part_code_idx" ON "customer_parts"("customerId", "customer_part_code");

-- CreateIndex
CREATE INDEX "customer_parts_supplierId_customer_part_code_idx" ON "customer_parts"("supplierId", "customer_part_code");

-- CreateIndex
CREATE UNIQUE INDEX "customer_parts_customerId_materialId_key" ON "customer_parts"("customerId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_parts_supplierId_materialId_key" ON "customer_parts"("supplierId", "materialId");

-- CreateIndex
CREATE INDEX "StockMovement_materialId_idx" ON "StockMovement"("materialId");

-- CreateIndex
CREATE INDEX "StockMovement_lotId_idx" ON "StockMovement"("lotId");

-- CreateIndex
CREATE INDEX "StockMovement_date_idx" ON "StockMovement"("date");

-- CreateIndex
CREATE INDEX "StockMovement_type_idx" ON "StockMovement"("type");

-- CreateIndex
CREATE INDEX "StockMovement_supplierId_idx" ON "StockMovement"("supplierId");

-- CreateIndex
CREATE INDEX "StockMovement_orderId_idx" ON "StockMovement"("orderId");

-- CreateIndex
CREATE INDEX "StockMovement_deliveryNoteId_idx" ON "StockMovement"("deliveryNoteId");

-- CreateIndex
CREATE UNIQUE INDEX "StockLot_materialId_lotNo_key" ON "StockLot"("materialId", "lotNo");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNo_key" ON "Order"("orderNo");

-- CreateIndex
CREATE INDEX "Order_customerId_idx" ON "Order"("customerId");

-- CreateIndex
CREATE INDEX "Order_supplierId_idx" ON "Order"("supplierId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "Order_isDemo_deletedAt_idx" ON "Order"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "Order_financialStatus_idx" ON "Order"("financialStatus");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_line_no_idx" ON "OrderItem"("orderId", "line_no");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryNote_deliveryNo_key" ON "DeliveryNote"("deliveryNo");

-- CreateIndex
CREATE INDEX "DeliveryNote_orderId_idx" ON "DeliveryNote"("orderId");

-- CreateIndex
CREATE INDEX "DeliveryNote_status_idx" ON "DeliveryNote"("status");

-- CreateIndex
CREATE INDEX "DeliveryNote_deliveredAt_idx" ON "DeliveryNote"("deliveredAt");

-- CreateIndex
CREATE INDEX "DeliveryNote_invoiceId_idx" ON "DeliveryNote"("invoiceId");

-- CreateIndex
CREATE INDEX "DeliveryNote_isDemo_deletedAt_idx" ON "DeliveryNote"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "DeliveryNoteItem_deliveryNoteId_idx" ON "DeliveryNoteItem"("deliveryNoteId");

-- CreateIndex
CREATE INDEX "DeliveryNoteItem_orderItemId_idx" ON "DeliveryNoteItem"("orderItemId");

-- CreateIndex
CREATE INDEX "DeliveryNoteItem_deliveryNoteId_line_no_idx" ON "DeliveryNoteItem"("deliveryNoteId", "line_no");

-- CreateIndex
CREATE INDEX "Quote_partyType_idx" ON "Quote"("partyType");

-- CreateIndex
CREATE INDEX "Quote_supplierId_idx" ON "Quote"("supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "Quote_quoteNo_version_key" ON "Quote"("quoteNo", "version");

-- CreateIndex
CREATE INDEX "QuoteItem_quoteId_line_no_idx" ON "QuoteItem"("quoteId", "line_no");

-- CreateIndex
CREATE INDEX "QuoteItem_materialId_idx" ON "QuoteItem"("materialId");

-- CreateIndex
CREATE INDEX "DealContact_quoteId_idx" ON "DealContact"("quoteId");

-- CreateIndex
CREATE INDEX "DealContact_orderId_idx" ON "DealContact"("orderId");

-- CreateIndex
CREATE INDEX "DealContact_customerContactId_idx" ON "DealContact"("customerContactId");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_code_key" ON "Machine"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_code_key" ON "Employee"("code");

-- CreateIndex
CREATE INDEX "EmployeeDocument_employeeId_category_idx" ON "EmployeeDocument"("employeeId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeDocument_employeeId_category_slot_key" ON "EmployeeDocument"("employeeId", "category", "slot");

-- CreateIndex
CREATE INDEX "ShiftAssignment_machineId_date_idx" ON "ShiftAssignment"("machineId", "date");

-- CreateIndex
CREATE INDEX "ShiftAssignment_employeeId_date_idx" ON "ShiftAssignment"("employeeId", "date");

-- CreateIndex
CREATE INDEX "ShiftAssignment_workOrderId_idx" ON "ShiftAssignment"("workOrderId");

-- CreateIndex
CREATE INDEX "ShiftAssignment_routingStepId_idx" ON "ShiftAssignment"("routingStepId");

-- CreateIndex
CREATE INDEX "ShiftAssignment_shiftTemplateId_date_idx" ON "ShiftAssignment"("shiftTemplateId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftTemplate_code_key" ON "ShiftTemplate"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftSchedule_dayOfWeek_shiftTemplateId_key" ON "ShiftSchedule"("dayOfWeek", "shiftTemplateId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarException_date_key" ON "CalendarException"("date");

-- CreateIndex
CREATE UNIQUE INDEX "WorkOrder_workOrderNo_key" ON "WorkOrder"("workOrderNo");

-- CreateIndex
CREATE INDEX "WorkOrder_orderId_idx" ON "WorkOrder"("orderId");

-- CreateIndex
CREATE INDEX "WorkOrder_orderItemId_idx" ON "WorkOrder"("orderItemId");

-- CreateIndex
CREATE INDEX "WorkOrder_status_idx" ON "WorkOrder"("status");

-- CreateIndex
CREATE INDEX "AuditLog_resource_resourceId_idx" ON "AuditLog"("resource", "resourceId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialMovement_invoicePaymentId_key" ON "FinancialMovement"("invoicePaymentId");

-- CreateIndex
CREATE INDEX "FinancialMovement_customerId_idx" ON "FinancialMovement"("customerId");

-- CreateIndex
CREATE INDEX "FinancialMovement_supplierId_idx" ON "FinancialMovement"("supplierId");

-- CreateIndex
CREATE INDEX "FinancialMovement_date_idx" ON "FinancialMovement"("date");

-- CreateIndex
CREATE INDEX "FinancialMovement_direction_idx" ON "FinancialMovement"("direction");

-- CreateIndex
CREATE INDEX "FinancialMovement_settled_idx" ON "FinancialMovement"("settled");

-- CreateIndex
CREATE INDEX "FinancialMovement_isDemo_deletedAt_idx" ON "FinancialMovement"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "FinancialMovement_bankAccountId_idx" ON "FinancialMovement"("bankAccountId");

-- CreateIndex
CREATE INDEX "FinancialMovement_invoiceId_idx" ON "FinancialMovement"("invoiceId");

-- CreateIndex
CREATE INDEX "FinancialMovement_dueDate_idx" ON "FinancialMovement"("dueDate");

-- CreateIndex
CREATE INDEX "FinancialMovement_ciroKaynakId_idx" ON "FinancialMovement"("ciroKaynakId");

-- CreateIndex
CREATE UNIQUE INDEX "Bom_code_key" ON "Bom"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNo_key" ON "Invoice"("invoiceNo");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_gib_invoice_no_key" ON "Invoice"("gib_invoice_no");

-- CreateIndex
CREATE INDEX "Invoice_customerId_idx" ON "Invoice"("customerId");

-- CreateIndex
CREATE INDEX "Invoice_supplierId_idx" ON "Invoice"("supplierId");

-- CreateIndex
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

-- CreateIndex
CREATE INDEX "Invoice_payment_status_idx" ON "Invoice"("payment_status");

-- CreateIndex
CREATE INDEX "Invoice_issueDate_idx" ON "Invoice"("issueDate");

-- CreateIndex
CREATE INDEX "Invoice_dueDate_idx" ON "Invoice"("dueDate");

-- CreateIndex
CREATE INDEX "Invoice_invoice_type_idx" ON "Invoice"("invoice_type");

-- CreateIndex
CREATE INDEX "Invoice_isDemo_deletedAt_idx" ON "Invoice"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "Invoice_is_imported_idx" ON "Invoice"("is_imported");

-- CreateIndex
CREATE INDEX "InvoiceItem_invoiceId_expenseType_idx" ON "InvoiceItem"("invoiceId", "expenseType");

-- CreateIndex
CREATE INDEX "InvoicePayment_invoiceId_idx" ON "InvoicePayment"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoicePayment_bankAccountId_idx" ON "InvoicePayment"("bankAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Fixture_code_key" ON "Fixture"("code");

-- CreateIndex
CREATE INDEX "CompanyBankAccount_isActive_sortOrder_idx" ON "CompanyBankAccount"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Complaint_orderId_idx" ON "Complaint"("orderId");

-- CreateIndex
CREATE INDEX "Complaint_deletedAt_idx" ON "Complaint"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseRequest_requestNo_key" ON "PurchaseRequest"("requestNo");

-- CreateIndex
CREATE UNIQUE INDEX "ExpenseCategory_code_key" ON "ExpenseCategory"("code");

-- CreateIndex
CREATE INDEX "ExpenseCategory_isActive_sortOrder_idx" ON "ExpenseCategory"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "QuickExpense_expenseNo_key" ON "QuickExpense"("expenseNo");

-- CreateIndex
CREATE UNIQUE INDEX "QuickExpense_financialMovementId_key" ON "QuickExpense"("financialMovementId");

-- CreateIndex
CREATE UNIQUE INDEX "QuickExpense_reimbursementMovementId_key" ON "QuickExpense"("reimbursementMovementId");

-- CreateIndex
CREATE INDEX "QuickExpense_categoryId_idx" ON "QuickExpense"("categoryId");

-- CreateIndex
CREATE INDEX "QuickExpense_status_idx" ON "QuickExpense"("status");

-- CreateIndex
CREATE INDEX "QuickExpense_date_idx" ON "QuickExpense"("date");

-- CreateIndex
CREATE INDEX "QuickExpense_paidByEmployeeId_idx" ON "QuickExpense"("paidByEmployeeId");

-- CreateIndex
CREATE INDEX "QuickExpense_isDemo_idx" ON "QuickExpense"("isDemo");

-- CreateIndex
CREATE INDEX "ExternalOperation_routingStepId_idx" ON "ExternalOperation"("routingStepId");

-- CreateIndex
CREATE INDEX "ExternalOperation_supplierId_idx" ON "ExternalOperation"("supplierId");

-- CreateIndex
CREATE INDEX "ExternalOperation_status_idx" ON "ExternalOperation"("status");

-- CreateIndex
CREATE UNIQUE INDEX "HesapPlani_kodu_key" ON "HesapPlani"("kodu");

-- CreateIndex
CREATE UNIQUE INDEX "FisBaslik_fisNo_key" ON "FisBaslik"("fisNo");

-- CreateIndex
CREATE UNIQUE INDEX "FisBaslik_invoiceId_key" ON "FisBaslik"("invoiceId");

-- CreateIndex
CREATE INDEX "FisBaslik_tarih_idx" ON "FisBaslik"("tarih");

-- CreateIndex
CREATE INDEX "FisBaslik_financialMovementId_idx" ON "FisBaslik"("financialMovementId");

-- CreateIndex
CREATE INDEX "FisBaslik_fisTipi_idx" ON "FisBaslik"("fisTipi");

-- CreateIndex
CREATE INDEX "FisBaslik_isDemo_deletedAt_idx" ON "FisBaslik"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "FisBaslik_customerId_idx" ON "FisBaslik"("customerId");

-- CreateIndex
CREATE INDEX "FisBaslik_supplierId_idx" ON "FisBaslik"("supplierId");

-- CreateIndex
CREATE INDEX "FisDetay_fisBaslikId_idx" ON "FisDetay"("fisBaslikId");

-- CreateIndex
CREATE INDEX "FisDetay_hesapKodu_idx" ON "FisDetay"("hesapKodu");

-- CreateIndex
CREATE UNIQUE INDEX "Dekont_dekontNo_key" ON "Dekont"("dekontNo");

-- CreateIndex
CREATE INDEX "Dekont_tarih_idx" ON "Dekont"("tarih");

-- CreateIndex
CREATE INDEX "Dekont_isDemo_deletedAt_idx" ON "Dekont"("isDemo", "deletedAt");

-- CreateIndex
CREATE INDEX "Dekont_customerId_idx" ON "Dekont"("customerId");

-- CreateIndex
CREATE INDEX "Dekont_supplierId_idx" ON "Dekont"("supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_kind_name_key" ON "StoredFile"("kind", "name");

-- AddForeignKey
ALTER TABLE "CustomerContact" ADD CONSTRAINT "CustomerContact_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerContact" ADD CONSTRAINT "CustomerContact_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerBankAccount" ADD CONSTRAINT "CustomerBankAccount_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerBankAccount" ADD CONSTRAINT "CustomerBankAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerActivity" ADD CONSTRAINT "CustomerActivity_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerActivity" ADD CONSTRAINT "CustomerActivity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_parts" ADD CONSTRAINT "customer_parts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_parts" ADD CONSTRAINT "customer_parts_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_parts" ADD CONSTRAINT "customer_parts_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "StockLot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_deliveryNoteId_fkey" FOREIGN KEY ("deliveryNoteId") REFERENCES "DeliveryNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScrapSale" ADD CONSTRAINT "ScrapSale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAttachment" ADD CONSTRAINT "OrderAttachment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryNote" ADD CONSTRAINT "DeliveryNote_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryNote" ADD CONSTRAINT "DeliveryNote_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryNoteItem" ADD CONSTRAINT "DeliveryNoteItem_deliveryNoteId_fkey" FOREIGN KEY ("deliveryNoteId") REFERENCES "DeliveryNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryNoteItem" ADD CONSTRAINT "DeliveryNoteItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryNoteItem" ADD CONSTRAINT "DeliveryNoteItem_qualityCheckId_fkey" FOREIGN KEY ("qualityCheckId") REFERENCES "QualityCheck"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuoteItem" ADD CONSTRAINT "QuoteItem_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuoteItem" ADD CONSTRAINT "QuoteItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealContact" ADD CONSTRAINT "DealContact_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealContact" ADD CONSTRAINT "DealContact_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealContact" ADD CONSTRAINT "DealContact_customerContactId_fkey" FOREIGN KEY ("customerContactId") REFERENCES "CustomerContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceRecord" ADD CONSTRAINT "MaintenanceRecord_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeLeave" ADD CONSTRAINT "EmployeeLeave_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalary" ADD CONSTRAINT "EmployeeSalary_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAdvance" ADD CONSTRAINT "EmployeeAdvance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeOvertime" ADD CONSTRAINT "EmployeeOvertime_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_shiftTemplateId_fkey" FOREIGN KEY ("shiftTemplateId") REFERENCES "ShiftTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_routingStepId_fkey" FOREIGN KEY ("routingStepId") REFERENCES "RoutingStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftBreak" ADD CONSTRAINT "ShiftBreak_shiftTemplateId_fkey" FOREIGN KEY ("shiftTemplateId") REFERENCES "ShiftTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_shiftTemplateId_fkey" FOREIGN KEY ("shiftTemplateId") REFERENCES "ShiftTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "Bom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingStep" ADD CONSTRAINT "RoutingStep_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingStep" ADD CONSTRAINT "RoutingStep_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingStep" ADD CONSTRAINT "RoutingStep_shiftTemplateId_fkey" FOREIGN KEY ("shiftTemplateId") REFERENCES "ShiftTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingStep" ADD CONSTRAINT "RoutingStep_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityCheck" ADD CONSTRAINT "QualityCheck_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityCheck" ADD CONSTRAINT "QualityCheck_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityCheck" ADD CONSTRAINT "QualityCheck_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "CompanyBankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_invoicePaymentId_fkey" FOREIGN KEY ("invoicePaymentId") REFERENCES "InvoicePayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialMovement" ADD CONSTRAINT "FinancialMovement_ciroKaynakId_fkey" FOREIGN KEY ("ciroKaynakId") REFERENCES "FinancialMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bom" ADD CONSTRAINT "Bom_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bom" ADD CONSTRAINT "Bom_outputMaterialId_fkey" FOREIGN KEY ("outputMaterialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BomComponent" ADD CONSTRAINT "BomComponent_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BomComponent" ADD CONSTRAINT "BomComponent_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "Bom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "CompanyBankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseRequest" ADD CONSTRAINT "PurchaseRequest_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseRequest" ADD CONSTRAINT "PurchaseRequest_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseRequest" ADD CONSTRAINT "PurchaseRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickExpense" ADD CONSTRAINT "QuickExpense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickExpense" ADD CONSTRAINT "QuickExpense_paidByEmployeeId_fkey" FOREIGN KEY ("paidByEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickExpense" ADD CONSTRAINT "QuickExpense_financialMovementId_fkey" FOREIGN KEY ("financialMovementId") REFERENCES "FinancialMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickExpense" ADD CONSTRAINT "QuickExpense_reimbursementMovementId_fkey" FOREIGN KEY ("reimbursementMovementId") REFERENCES "FinancialMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOperation" ADD CONSTRAINT "ExternalOperation_routingStepId_fkey" FOREIGN KEY ("routingStepId") REFERENCES "RoutingStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOperation" ADD CONSTRAINT "ExternalOperation_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisBaslik" ADD CONSTRAINT "FisBaslik_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisBaslik" ADD CONSTRAINT "FisBaslik_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisBaslik" ADD CONSTRAINT "FisBaslik_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisBaslik" ADD CONSTRAINT "FisBaslik_financialMovementId_fkey" FOREIGN KEY ("financialMovementId") REFERENCES "FinancialMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisDetay" ADD CONSTRAINT "FisDetay_fisBaslikId_fkey" FOREIGN KEY ("fisBaslikId") REFERENCES "FisBaslik"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FisDetay" ADD CONSTRAINT "FisDetay_hesapKodu_fkey" FOREIGN KEY ("hesapKodu") REFERENCES "HesapPlani"("kodu") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dekont" ADD CONSTRAINT "Dekont_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dekont" ADD CONSTRAINT "Dekont_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

