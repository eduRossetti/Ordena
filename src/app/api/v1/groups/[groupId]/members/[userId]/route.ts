import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import group from '@/models/group';

type RouteCtx = ApiContext<{ groupId: string; userId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.patch(controller.authenticate, patchHandler);
router.delete(controller.authenticate, deleteHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function patchHandler(request: Request, ctx: RouteCtx) {
  const { groupId, userId } = await ctx.params;
  const updated = await group.updateMemberRole(
    controller.requireUser(ctx),
    groupId,
    userId,
    await controller.readJson(request),
  );
  return Response.json(updated, { status: 200 });
}

async function deleteHandler(_request: Request, ctx: RouteCtx) {
  const { groupId, userId } = await ctx.params;
  await group.removeMember(controller.requireUser(ctx), groupId, userId);
  return new Response(null, { status: 204 });
}
