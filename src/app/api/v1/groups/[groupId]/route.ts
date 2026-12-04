import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import group from '@/models/group';

type RouteCtx = ApiContext<{ groupId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.get(controller.authenticate, getHandler);
router.patch(controller.authenticate, patchHandler);
router.delete(controller.authenticate, deleteHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  return Response.json(await group.findOneById(controller.requireUser(ctx), groupId), {
    status: 200,
  });
}

async function patchHandler(request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  const updated = await group.update(
    controller.requireUser(ctx),
    groupId,
    await controller.readJson(request),
  );
  return Response.json(updated, { status: 200 });
}

async function deleteHandler(_request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  await group.remove(controller.requireUser(ctx), groupId);
  return new Response(null, { status: 204 });
}
