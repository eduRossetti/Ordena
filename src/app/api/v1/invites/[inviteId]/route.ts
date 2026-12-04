import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import invite from '@/models/invite';

type RouteCtx = ApiContext<{ inviteId: string }>;

const router = createEdgeRouter<Request, RouteCtx>();
router.patch(controller.authenticate, patchHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function patchHandler(request: Request, ctx: RouteCtx) {
  const { inviteId } = await ctx.params;
  const updated = await invite.respond(
    controller.requireUser(ctx),
    inviteId,
    await controller.readJson(request),
  );
  return Response.json(updated, { status: 200 });
}
