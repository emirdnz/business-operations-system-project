export function calcExpenseTax(
  subTotal: number,
  taxRate: number,
  isOfficialDocument: boolean,
): { taxAmount: number; totalAmount: number } {
  const taxAmount = isOfficialDocument
    ? parseFloat((subTotal * (taxRate / 100)).toFixed(2))
    : 0;
  const totalAmount = parseFloat((subTotal + taxAmount).toFixed(2));
  return { taxAmount, totalAmount };
}
