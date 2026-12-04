import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import group from '@/models/group';

type RouteCtx = ApiContext<{ groupId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.put(controller.authenticate, putHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function putHandler(request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  const newOwner = await group.transferOwnership(
    controller.requireUser(ctx),
    groupId,
    await controller.readJson(request),
  );
  return Response.json(newOwner, { status: 200 });
}
