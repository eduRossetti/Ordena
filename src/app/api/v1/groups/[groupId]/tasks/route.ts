import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import task from '@/models/task';

type RouteCtx = ApiContext<{ groupId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.get(controller.authenticate, getHandler);
router.post(controller.authenticate, postHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  const status = new URL(request.url).searchParams.get('status') || undefined;
  return Response.json(
    await task.findAllByGroupId(controller.requireUser(ctx), groupId, { status }),
    { status: 200 },
  );
}

async function postHandler(request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  const created = await task.create(
    controller.requireUser(ctx),
    groupId,
    await controller.readJson(request),
  );
  return Response.json(created, { status: 201 });
}
