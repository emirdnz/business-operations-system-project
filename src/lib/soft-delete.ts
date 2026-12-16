export const activeOnly = { deletedAt: null } as const;

export function softDeleteData() {
  return { deletedAt: new Date() };
}

export const SOFT_DELETE_MODELS = [
  "Customer",
  "Supplier",
  "Order",
  "Quote",
  "Material",
  "Employee",
  "Invoice",
  "DeliveryNote",
  "WorkOrder",
  "FinancialMovement",
  "Fixture",
  "StockMovement",
  "Bom",
  "Complaint",
  "MaintenanceRecord",
  "FisBaslik",
  "Dekont",
  "OrderItem",
  "QualityCheck",
  "DeliveryNoteItem",
  "InvoiceItem",
  "CustomerPart",
  "PurchaseRequest",
  "Machine",
  "InvoicePayment",
  "User",
] as const;
