import { prisma } from "@/lib/prisma";

export type ResourceType = "Bom" | "WorkOrder" | "Order";

interface ActionActor {
  id: string;
  name?: string;
  role: string;
}

export const AuditService = {
  async softDelete(
    resource: ResourceType,
    resourceId: string,
    actor: ActionActor,
    details?: any
  ) {
    return await prisma.$transaction(async (tx) => {
      const modelName = resource.charAt(0).toLowerCase() + resource.slice(1);
      
      const updatedRecord = await (tx as any)[modelName].update({
        where: { id: resourceId },
        data: {
          deletedAt: new Date(),
          deletedBy: actor.id,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actor.id,
          userName: actor.name || null,
          userRole: actor.role,
          action: "SOFT_DELETE",
          resource,
          resourceId,
          details: details ? JSON.parse(JSON.stringify(details)) : null,
        },
      });

      return updatedRecord;
    });
  },

  async restore(
    resource: ResourceType,
    resourceId: string,
    actor: ActionActor,
    details?: any
  ) {
    return await prisma.$transaction(async (tx) => {
      const modelName = resource.charAt(0).toLowerCase() + resource.slice(1);

      const restoredRecord = await (tx as any)[modelName].update({
        where: { id: resourceId },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actor.id,
          userName: actor.name || null,
          userRole: actor.role,
          action: "RESTORE",
          resource,
          resourceId,
          details: details ? JSON.parse(JSON.stringify(details)) : null,
        },
      });

      return restoredRecord;
    });
  },
};
