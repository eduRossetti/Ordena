import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import invite from '@/models/invite';

const router = createEdgeRouter<Request, ApiContext>();
router.get(controller.authenticate, getHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: ApiContext) {
  return Response.json(await invite.findPendingForUser(controller.requireUser(ctx)), {
    status: 200,
  });
}
