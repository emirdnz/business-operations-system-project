import { PrismaClient } from "@prisma/client";
import { ensureExpenseCategories } from "../src/lib/expense-categories";
import { ensureRoleConfigs } from "../src/lib/roles";

const prisma = new PrismaClient();

// Reference data only. The first administrator is created in the browser, on the first-run setup screen.
async function main() {
  await ensureRoleConfigs();
  await ensureExpenseCategories();
  console.log("Roles and expense categories are ready.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
