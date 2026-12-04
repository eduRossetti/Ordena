import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import invite from '@/models/invite';

type RouteCtx = ApiContext<{ groupId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.get(controller.authenticate, getHandler);
router.post(controller.authenticate, postHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  return Response.json(await invite.findPendingByGroupId(controller.requireUser(ctx), groupId), {
    status: 200,
  });
}

async function postHandler(request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  const created = await invite.create(
    controller.requireUser(ctx),
    groupId,
    await controller.readJson(request),
  );
  return Response.json(created, { status: 201 });
}
