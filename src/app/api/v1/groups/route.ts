import { createEdgeRouter } from 'next-connect';
import controller, { type ApiContext } from 'infra/controller';
import group from '@/models/group';

const router = createEdgeRouter<Request, ApiContext>();
router.post(controller.authenticate, postHandler);

const handler = router.handler(controller.errorHandlers);
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

async function postHandler(request: Request, ctx: ApiContext) {
  const created = await group.create(
    controller.requireUser(ctx),
    await controller.readJson(request),
  );
  return Response.json(created, { status: 201 });
}
