import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import group from '@/models/group';

type RouteCtx = ApiContext<{ groupId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.get(controller.authenticate, getHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: RouteCtx) {
  const { groupId } = await ctx.params;
  return Response.json(await group.findMembers(controller.requireUser(ctx), groupId), {
    status: 200,
  });
}
