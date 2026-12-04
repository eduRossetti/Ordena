import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import user from '@/models/user';

const router = createEdgeRouter<Request, ApiContext>();
router.get(controller.authenticate, getHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function getHandler(_request: Request, ctx: ApiContext) {
  const authUser = controller.requireUser(ctx);
  return Response.json(await user.findAuthenticated(authUser.id), { status: 200 });
}
