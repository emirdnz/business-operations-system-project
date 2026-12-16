export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production") return;
  if (process.env.AUTO_BACKUP === "0") return;
  const { startBackupScheduler } = await import("./lib/backup");
  startBackupScheduler();
}
