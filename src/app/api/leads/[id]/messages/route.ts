import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { sendMessage } from '@/server/activities';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return sendMessage(
      user,
      id,
      body.messageText,
      body.channel,
      body.senderType,
      body.aiGenerated,
      body.suggestedTone
    );
  });
}
