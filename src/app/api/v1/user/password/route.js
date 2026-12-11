import { createEdgeRouter } from 'next-connect';
import controller from 'infra/controller';
import user from '@/models/user';

const router = createEdgeRouter();
router.patch(controller.authenticate, patchHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function patchHandler(request, ctx) {
  await user.changePassword(ctx.user.id, ctx.user.sessionId, await controller.readJson(request));
  return new Response(null, { status: 204 });
}
