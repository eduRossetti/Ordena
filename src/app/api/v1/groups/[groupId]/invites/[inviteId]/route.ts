import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import invite from '@/models/invite';

type RouteCtx = ApiContext<{ groupId: string; inviteId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.delete(controller.authenticate, deleteHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function deleteHandler(_request: Request, ctx: RouteCtx) {
  const { groupId, inviteId } = await ctx.params;
  await invite.cancel(controller.requireUser(ctx), groupId, inviteId);
  return new Response(null, { status: 204 });
}
