import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import task from '@/models/task';

type RouteCtx = ApiContext<{ groupId: string; taskId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.get(controller.authenticate, getHandler);
router.patch(controller.authenticate, patchHandler);
router.delete(controller.authenticate, deleteHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: RouteCtx) {
  const { groupId, taskId } = await ctx.params;
  return Response.json(await task.findOneById(controller.requireUser(ctx), groupId, taskId), {
    status: 200,
  });
}

async function patchHandler(request: Request, ctx: RouteCtx) {
  const { groupId, taskId } = await ctx.params;
  const updated = await task.update(
    controller.requireUser(ctx),
    groupId,
    taskId,
    await controller.readJson(request),
  );
  return Response.json(updated, { status: 200 });
}

async function deleteHandler(_request: Request, ctx: RouteCtx) {
  const { groupId, taskId } = await ctx.params;
  await task.remove(controller.requireUser(ctx), groupId, taskId);
  return new Response(null, { status: 204 });
}
